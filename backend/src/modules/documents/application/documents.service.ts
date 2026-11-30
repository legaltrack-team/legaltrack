import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { posix } from 'node:path';
import { PrismaService } from '../../../database/prisma.service';
import { StorageService } from '../../../common/storage/storage.service';
import {
  detectDocumentMime,
  MAX_DOCUMENT_BYTES,
} from '../domain/document-format';
import {
  DOCUMENT_ABANDONED_MS,
  DOCUMENT_UPLOAD_TIMEOUT_MS,
} from '../domain/document-lifecycle';
import { DocumentJobs } from '../infrastructure/document-jobs.service';
import {
  DocumentAccessService,
  type DocumentActor,
} from './document-access.service';

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: DocumentAccessService,
    private readonly storage: StorageService,
    private readonly jobs: DocumentJobs,
    private readonly config: ConfigService,
  ) {}

  async preflight(caseId: string, actor: DocumentActor) {
    await this.access.requireActiveActor(this.prisma, actor);
    await this.access.assertWritableCase(this.prisma, caseId, actor);
    await this.access.requireConsent(this.prisma, actor);
  }

  async upload(
    caseId: string,
    actor: DocumentActor,
    file: Express.Multer.File | undefined,
  ) {
    if (!file?.buffer?.length)
      throw new BadRequestException('Файл не передан или пуст');
    const size = file.buffer.length;
    if (size > MAX_DOCUMENT_BYTES)
      throw new PayloadTooLargeException('Размер файла превышает 20 МБ');
    const name = posix.basename(file.originalname.replaceAll('\\', '/'));
    if (
      !name ||
      Array.from(name).some(
        (character) => character.charCodeAt(0) < 32 || character === '\x7f',
      ) ||
      Buffer.byteLength(name) > 255
    ) {
      throw new BadRequestException('Недопустимое имя файла');
    }
    const mime = detectDocumentMime(name, file.buffer);
    const declaredMime = file.mimetype.toLowerCase();
    if (
      !mime ||
      (declaredMime !== mime && declaredMime !== 'application/octet-stream')
    ) {
      throw new BadRequestException(
        'Формат файла не соответствует его содержимому',
      );
    }

    const id = randomUUID();
    const storageKey = `cases/${caseId}/${id}`;
    const checksum = createHash('sha256').update(file.buffer).digest('hex');
    const reservation = await this.prisma.$transaction(async (tx) => {
      const user = await this.access.lockActor(tx, actor);
      await this.access.assertWritableCase(tx, caseId, actor);
      const consent = await this.access.requireConsent(tx, actor);
      return tx.document.create({
        data: {
          id,
          caseId,
          name,
          mime,
          size,
          storageKey,
          checksum,
          uploadedBy: actor.sub,
          uploaderNameSnapshot: user.fullName,
          uploaderRole: actor.role,
          consentId: consent?.id,
        },
        select: { createdAt: true, consentId: true },
      });
    });

    const remaining =
      DOCUMENT_UPLOAD_TIMEOUT_MS -
      (Date.now() - reservation.createdAt.getTime());
    if (remaining <= 0)
      throw new ServiceUnavailableException('Не удалось сохранить документ');
    try {
      await this.storage.putObject(
        this.config.get<string>('S3_BUCKET_DOCUMENTS') || 'documents',
        storageKey,
        file.buffer,
        mime,
        AbortSignal.timeout(remaining),
      );
    } catch {
      this.logger.warn(`Storage write failed for document ${id}`);
      throw new ServiceUnavailableException('Не удалось сохранить документ');
    }

    await this.prisma.$transaction(async (tx) => {
      await this.access.lockActor(tx, actor);
      const consent = await this.access.requireConsent(tx, actor);
      if ((consent?.id ?? null) !== reservation.consentId) {
        throw new ForbiddenException(
          'Согласие на обработку специальных персональных данных отозвано',
        );
      }
      await tx.$queryRaw`SELECT id FROM cases WHERE id = ${caseId}::uuid FOR UPDATE`;
      const record = await this.access.assertWritableCase(tx, caseId, actor);
      const now = new Date();
      const confirmed = await tx.document.updateMany({
        where: {
          id,
          uploadConfirmedAt: null,
          cleanupStartedAt: null,
          createdAt: { gt: new Date(now.getTime() - DOCUMENT_ABANDONED_MS) },
        },
        data: { uploadConfirmedAt: now },
      });
      if (!confirmed.count)
        throw new ServiceUnavailableException(
          'Время загрузки документа истекло',
        );
      await tx.case.update({
        where: { id: caseId },
        data: {
          lastUpdatedAt: new Date(
            Math.max(now.getTime(), record.lastUpdatedAt.getTime() + 1),
          ),
        },
      });
      await this.access.auditAction(tx, actor, {
        action: 'DOCUMENT_UPLOADED',
        entityType: 'DOCUMENT',
        entityId: id,
        caseId,
        after: { status: 'SCANNING' },
      });
    });

    void this.jobs.enqueueScan(id).catch(() => {
      this.logger.warn(`Scan enqueue deferred for document ${id}`);
    });
    return { id, status: 'SCANNING' as const };
  }

  async findOne(caseId: string, id: string, actor: DocumentActor) {
    await this.access.requireActiveActor(this.prisma, actor);
    const document = await this.prisma.document.findFirst({
      where: {
        id,
        case: this.access.caseScope(caseId, actor),
        uploadConfirmedAt: { not: null },
        AND: [
          { OR: [{ consentId: null }, { consent: { revokedAt: null } }] },
          {
            OR: [
              { uploadedBy: actor.sub },
              { status: { notIn: ['SCANNING', 'INFECTED'] } },
            ],
          },
        ],
      },
      select: {
        id: true,
        caseId: true,
        name: true,
        mime: true,
        size: true,
        status: true,
        createdAt: true,
      },
    });
    if (!document) throw new NotFoundException('Документ не найден');
    return document;
  }
}
