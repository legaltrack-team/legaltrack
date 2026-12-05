import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  PayloadTooLargeException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { createHash, randomUUID } from 'node:crypto';
import { posix } from 'node:path';
import { PrismaService } from '../../../database/prisma.service';
import { StorageService } from '../../../common/storage/storage.service';
import { NotificationsService } from '../../notifications/notifications.service';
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
  DOCUMENT_REVIEWER_ROLES,
  type DocumentActor,
} from './document-access.service';

const DOWNLOAD_TTL_SECONDS = 300;
const documentMetadata = {
  id: true,
  caseId: true,
  name: true,
  mime: true,
  size: true,
  status: true,
  createdAt: true,
  uploadedBy: true,
  uploaderRole: true,
  uploaderNameSnapshot: true,
  reviewComment: true,
  reviewedBy: true,
  replacesDocumentId: true,
} satisfies Prisma.DocumentSelect;

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly access: DocumentAccessService,
    private readonly storage: StorageService,
    private readonly jobs: DocumentJobs,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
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
    replacesDocumentId?: string,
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
      await this.assertReplacement(tx, caseId, actor, replacesDocumentId);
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
          replacesDocumentId,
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
      await this.assertReplacement(tx, caseId, actor, replacesDocumentId);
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
        after: { status: 'SCANNING', replacesDocumentId },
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
      where: { ...this.visibleDocuments(caseId, actor), id },
      select: documentMetadata,
    });
    if (!document) throw new NotFoundException('Документ не найден');
    return document;
  }

  async list(caseId: string, actor: DocumentActor) {
    await this.access.requireActiveActor(this.prisma, actor);
    await this.requireCase(this.prisma, caseId, actor);
    return this.prisma.document.findMany({
      where: this.visibleDocuments(caseId, actor),
      select: documentMetadata,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });
  }

  async review(
    caseId: string,
    id: string,
    actor: DocumentActor,
    status: 'ACCEPTED' | 'REJECTED',
    comment?: string,
  ) {
    if (!DOCUMENT_REVIEWER_ROLES.some((role) => role === actor.role)) {
      throw new ForbiddenException(
        'Решение может принять только юрист или контора',
      );
    }
    const reviewComment = comment?.trim() || null;
    if (status === 'REJECTED' && !reviewComment) {
      throw new BadRequestException('Укажите причину отклонения');
    }
    return this.prisma.$transaction(async (tx) => {
      const document = await this.lockVisibleDocument(tx, caseId, id, actor);
      if (
        document.uploaderRole !== 'CLIENT' ||
        document.status !== 'PENDING_REVIEW'
      ) {
        throw new ConflictException('Документ не находится на рассмотрении');
      }
      const reviewed = await tx.document.update({
        where: { id },
        data: { status, reviewComment, reviewedBy: actor.sub },
        select: documentMetadata,
      });
      await this.access.auditAction(tx, actor, {
        action:
          status === 'ACCEPTED' ? 'DOCUMENT_ACCEPTED' : 'DOCUMENT_REJECTED',
        entityType: 'DOCUMENT',
        entityId: id,
        caseId,
        before: { status: document.status },
        after: { status },
      });
      await this.notifications.enqueue({
        template: status === 'ACCEPTED' ? 'DOCUMENT_ACCEPTED' : 'DOCUMENT_REJECTED',
        userId: document.uploadedBy, clientCaseId: caseId,
      }, tx);
      return reviewed;
    });
  }

  async download(caseId: string, id: string, actor: DocumentActor) {
    return this.prisma.$transaction(async (tx) => {
      const document = await this.lockVisibleDocument(tx, caseId, id, actor);
      if (
        document.status === 'SCANNING' ||
        document.status === 'INFECTED' ||
        document.objectRemovedAt
      ) {
        throw new ConflictException('Файл недоступен для скачивания');
      }
      const url = await this.storage.presignDownload(
        this.config.get<string>('S3_BUCKET_DOCUMENTS') || 'documents',
        document.storageKey,
        DOWNLOAD_TTL_SECONDS,
      );
      await this.access.auditAction(tx, actor, {
        action: 'DOCUMENT_DOWNLOADED',
        entityType: 'DOCUMENT',
        entityId: id,
        caseId,
      });
      return { url, expiresIn: DOWNLOAD_TTL_SECONDS };
    });
  }

  async remove(caseId: string, id: string, actor: DocumentActor) {
    await this.prisma.$transaction(async (tx) => {
      const document = await this.lockVisibleDocument(tx, caseId, id, actor);
      if (
        actor.role === 'ADMIN' ||
        document.uploadedBy !== actor.sub ||
        (actor.role === 'CLIENT' && document.status !== 'PENDING_REVIEW')
      ) {
        throw new ForbiddenException(
          'Недостаточно прав для удаления документа',
        );
      }
      await tx.document.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      await this.access.auditAction(tx, actor, {
        action: 'DOCUMENT_DELETED',
        entityType: 'DOCUMENT',
        entityId: id,
        caseId,
      });
    });
    void this.jobs.enqueueCleanup(id).catch(() => {
      this.logger.warn(`Cleanup enqueue deferred for document ${id}`);
    });
  }

  private visibleDocuments(
    caseId: string,
    actor: DocumentActor,
  ): Prisma.DocumentWhereInput {
    return {
      case: this.access.caseScope(caseId, actor),
      uploadConfirmedAt: { not: null },
      deletedAt: null,
      AND: [{ OR: [{ consentId: null }, { consent: { revokedAt: null } }] }],
      OR:
        actor.role === 'CLIENT'
          ? undefined
          : [
              { uploadedBy: actor.sub },
              { status: { notIn: ['SCANNING', 'INFECTED'] } },
            ],
    };
  }

  private async requireCase(
    tx: Prisma.TransactionClient,
    caseId: string,
    actor: DocumentActor,
  ) {
    const record = await tx.case.findFirst({
      where: this.access.caseScope(caseId, actor),
      select: { id: true },
    });
    if (!record) throw new NotFoundException('Дело не найдено');
  }

  private async lockVisibleDocument(
    tx: Prisma.TransactionClient,
    caseId: string,
    id: string,
    actor: DocumentActor,
  ) {
    await this.access.requireActiveActor(tx, actor);
    await this.requireCase(tx, caseId, actor);
    await tx.$queryRaw`SELECT id FROM cases WHERE id = ${caseId}::uuid FOR UPDATE`;
    const document = await tx.document.findFirst({
      where: { ...this.visibleDocuments(caseId, actor), id },
    });
    if (!document) throw new NotFoundException('Документ не найден');
    if (document.consentId) {
      const consent = await tx.$queryRaw<{ id: string }[]>`
        SELECT id FROM user_consents WHERE id = ${document.consentId}::uuid AND revoked_at IS NULL FOR SHARE
      `;
      if (!consent.length) throw new NotFoundException('Документ не найден');
    }
    return document;
  }

  private async assertReplacement(
    tx: Prisma.TransactionClient,
    caseId: string,
    actor: DocumentActor,
    id?: string,
  ) {
    if (!id) return;
    if (actor.role !== 'CLIENT')
      throw new ForbiddenException('Загрузить замену может только клиент');
    const original = await tx.document.findFirst({
      where: {
        ...this.visibleDocuments(caseId, actor),
        id,
        uploadedBy: actor.sub,
        uploaderRole: 'CLIENT',
      },
      select: { status: true },
    });
    if (!original) throw new NotFoundException('Заменяемый документ не найден');
    if (original.status !== 'REJECTED') {
      throw new ConflictException('Заменить можно только отклонённый документ');
    }
  }
}
