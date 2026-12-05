// path: backend/src/modules/verification/application/verification.service.ts
import 'multer';
import { Injectable, BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { StorageService } from '../../../common/storage/storage.service';
import { ConfigService } from '@nestjs/config';
import { AuditService } from '../../audit/audit.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { TransactionContext } from '../../../database/transaction.context';
import { v4 as uuidv4 } from 'uuid';
import { UploadCredentialDto, ReviewCredentialDto, CredentialType } from '../dto/credential.dto';
import * as path from 'path';

@Injectable()
export class VerificationService {

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private audit: AuditService,
    private txContext: TransactionContext,
    private notifications: NotificationsService,
    private storage: StorageService,
  ) {}

  async uploadCredential(userId: string, role: string, file: Express.Multer.File, dto: UploadCredentialDto) {
    this.validateDocumentTypeByRole(role, dto.type);

    const key = await this.storage.uploadFile(file, {
      folder: `credentials/${userId}`,
      allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp', '.pdf'],
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
      maxSizeBytes: 10 * 1024 * 1024, // 10 MB
    });

    return this.txContext.run(this.prisma, async () => {
      // Инвалидируем старые заявки при повторной загрузке
      await this.prisma.credential.updateMany({
        where: { ownerId: userId, ownerType: 'USER', status: 'REJECTED' },
        data: { status: 'PENDING' } // Либо soft-delete/замещение, зависит от схемы БД
      });

      const credential = await this.prisma.credential.create({
        data: {
          ownerType: role === 'FIRM' ? 'FIRM' : 'USER',
          ownerId: userId,
          type: dto.type,
          number: dto.number,
          registryNumber: dto.registryNumber,
          issuedBy: dto.issuedBy,
          issuedAt: new Date(dto.issuedAt),
          scanKey: key,
          status: 'PENDING',
        },
      });

      await this.audit.record({
        action: 'CREDENTIAL_UPLOADED',
        entityType: 'CREDENTIAL',
        entityId: credential.id,
        after: { type: dto.type, registryNumber: dto.registryNumber },
      });
      const admins = await this.prisma.user.findMany({
        where: { role: 'ADMIN', status: 'ACTIVE' },
        select: { id: true },
      });
      await Promise.all(admins.map(({ id }) =>
        this.notifications.enqueue({ template: 'VERIFICATION_SUBMITTED', userId: id }),
      ));

      return credential;
    });
  }

  async reviewCredential(id: string, adminId: string, dto: ReviewCredentialDto) {
    const cred = await this.prisma.credential.findUnique({ where: { id } });
    if (!cred) throw new NotFoundException('Документ не найден');

    // State Machine Transitions
    if (dto.action === 'APPROVED' || dto.action === 'REJECTED') {
      if (cred.status !== 'PENDING' && cred.status !== 'SUSPENDED') {
        throw new ConflictException({ message: 'INVALID_STATUS_TRANSITION', detail: `Cannot transition from ${cred.status} to ${dto.action}` });
      }
    }

    if (dto.action === 'SUSPENDED') {
      if (cred.status !== 'APPROVED') {
        throw new ConflictException({ message: 'INVALID_STATUS_TRANSITION', detail: 'Only APPROVED credentials can be suspended' });
      }
    }

    if ((dto.action === 'REJECTED' || dto.action === 'SUSPENDED') && !dto.reason) {
      throw new BadRequestException('Причина обязательна для статусов REJECTED и SUSPENDED');
    }

    return this.txContext.run(this.prisma, async () => {
      const updated = await this.prisma.credential.update({
        where: { id },
        data: {
          status: dto.action,
          reviewedBy: { connect: { id: adminId } },
          reviewedAt: new Date(),
          rejectReason: dto.reason || null,
        },
      });

      // Обновляем статус профиля (LawyerProfile / Firm)
      if (cred.ownerType === 'USER') {
        await this.prisma.lawyerProfile.update({
          where: { userId: cred.ownerId },
          data: { verificationStatus: dto.action },
        });
      } else if (cred.ownerType === 'FIRM') {
        await this.prisma.firm.update({
          where: { ownerUserId: cred.ownerId },
          data: { verificationStatus: dto.action },
        });
      }

      const user = await this.prisma.user.findUnique({ where: { id: cred.ownerId } });

      await this.audit.record({
        action: `CREDENTIAL_${dto.action}`,
        entityType: 'CREDENTIAL',
        entityId: id,
        after: { status: dto.action, reason: dto.reason },
      });

      if (user && dto.action === 'SUSPENDED') {
        await this.notifications.enqueue({
          template: 'VERIFICATION_DECIDED', userId: user.id,
          data: { detail: 'Верификация вашего профиля приостановлена.' },
        });
      } else if (user) {
        await this.notifications.sendVerificationDecision(
          user.email,
          dto.action === 'APPROVED',
          dto.reason,
          user.id,
        );
      }
      if (user?.firmId) {
        const firm = await this.prisma.firm.findUnique({ where: { id: user.firmId }, select: { ownerUserId: true } });
        if (firm) await this.notifications.enqueue({
          template: dto.action === 'SUSPENDED' ? 'VERIFICATION_SUSPENDED' : 'VERIFICATION_DECIDED',
          userId: firm.ownerUserId,
          data: { detail: `Результат проверки работника: ${dto.action === 'APPROVED' ? 'одобрено' : dto.action === 'REJECTED' ? 'отклонено' : 'приостановлено'}.` },
        });
      }

      return updated;
    });
  }

  async getAdminVerifications(status?: string, type?: string) {
    const where: any = {};
    if (status) where.status = status;
    if (type) where.ownerType = type;

    return this.prisma.credential.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        // Подтягиваем данные владельца для удобства админа
      }
    });
  }

  private validateDocumentTypeByRole(role: string, type: string) {
    if (role === 'PRIVATE_LAWYER') {
      if (!['ADVOCATE_LICENSE', 'LEGAL_SERVICES_LICENSE'].includes(type)) {
        throw new BadRequestException('Частный юрист должен предоставить лицензию адвоката или лицензию на юридические услуги');
      }
    }
    if (role === 'FIRM') {
      if (!['LEGAL_SERVICES_LICENSE', 'ADVOCATE_LICENSE'].includes(type)) {
        throw new BadRequestException('Контора должна предоставить лицензию на услуги или адвокатскую лицензию (для консультаций)');
      }
    }
    if (role === 'FIRM_LAWYER') {
      if (!['ATTESTATION_CERTIFICATE', 'ADVOCATE_LICENSE'].includes(type)) {
        throw new BadRequestException('Работник конторы должен предоставить свидетельство об аттестации или лицензию адвоката');
      }
    }
  }
}
