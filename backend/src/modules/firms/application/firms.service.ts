// path: backend/src/modules/firms/application/firms.service.ts
import 'multer';
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../database/prisma.service';
import { TransactionContext } from '../../../database/transaction.context';
import { AuditService } from '../../audit/audit.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { StorageService } from '../../../common/storage/storage.service';
import { CreateFirmMemberDto } from '../dto/create-firm-member.dto';
import { UpdateFirmMemberDto } from '../dto/update-firm-member.dto';
import type { MemberFiles } from './member-files.type';

@Injectable()
export class FirmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly txContext: TransactionContext,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    private readonly storage: StorageService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  private async getOwnedFirmOrThrow(ownerUserId: string) {
    const firm = await this.prisma.firm.findUnique({
      where: { ownerUserId },
    });
    if (!firm) {
      throw new NotFoundException('Контора не найдена');
    }
    return firm;
  }

  private async validatePracticeAreas(practiceAreaIds?: string[]) {
    if (!practiceAreaIds?.length) return;
    const found = await this.prisma.practiceArea.findMany({
      where: { id: { in: practiceAreaIds }, isActive: true },
      select: { id: true },
    });
    if (found.length !== practiceAreaIds.length) {
      throw new BadRequestException('Одна или несколько сфер права не найдены или неактивны');
    }
  }

  private validateMemberCredentialType(type: string) {
    if (!['ATTESTATION_CERTIFICATE', 'ADVOCATE_LICENSE'].includes(type)) {
      throw new BadRequestException(
        'Для работника конторы допустимы только ATTESTATION_CERTIFICATE или ADVOCATE_LICENSE',
      );
    }
  }

  async createMember(
    ownerUserId: string,
    dto: CreateFirmMemberDto,
    files?: MemberFiles,
  ) {
    this.validateMemberCredentialType(dto.credentialType);

    const credentialScanFile = files?.credentialScan?.[0];
    if (!credentialScanFile) {
      throw new BadRequestException('Необходимо прикрепить скан документа о квалификации (credentialScan)');
    }

    const photoFile = files?.photo?.[0];
    const normalizedEmail = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingUser) {
      throw new ConflictException('Пользователь с таким email уже существует');
    }

    const firm = await this.getOwnedFirmOrThrow(ownerUserId);
    await this.validatePracticeAreas(dto.practiceAreaIds);

    // Загружаем скан документа (PDF / JPG / PNG, до 10 МБ) и фото (опц., картинка до 5 МБ)
    const scanKey = await this.storage.uploadFile(credentialScanFile, {
      folder: `credentials/firm-${firm.id}`,
      allowedExtensions: ['.pdf', '.jpg', '.jpeg', '.png'],
      allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
      maxSizeBytes: 10 * 1024 * 1024,
    });

    const photoKey = photoFile
      ? await this.storage.uploadImage(photoFile, `firms/${firm.id}/members`, 5)
      : null;

    const created = await this.txContext.run(this.prisma, async () => {
      const member = await this.prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash: null,
          role: 'FIRM_LAWYER',
          fullName: dto.fullName.trim(),
          phone: dto.phone ?? null,
          photoKey,
          firmId: firm.id,
          status: 'ACTIVE',
          lawyerProfile: {
            create: {
              verificationStatus: 'PENDING',
              ...(dto.practiceAreaIds?.length
                ? {
                    practiceAreas: {
                      create: dto.practiceAreaIds.map((practiceAreaId) => ({
                        practiceAreaId,
                      })),
                    },
                  }
                : {}),
            },
          },
        },
        include: {
          lawyerProfile: {
            include: {
              practiceAreas: {
                include: { practiceArea: true },
              },
            },
          },
        },
      });

      const credential = await this.prisma.credential.create({
        data: {
          ownerType: 'USER',
          ownerId: member.id,
          type: dto.credentialType,
          number: dto.credentialNumber.trim(),
          registryNumber: dto.registryNumber ?? null,
          issuedBy: dto.issuedBy.trim(),
          issuedAt: new Date(dto.issuedAt),
          scanKey,
          status: 'PENDING',
        },
      });

      await this.audit.record({
        action: 'FIRM_MEMBER_CREATED',
        entityType: 'USER',
        entityId: member.id,
        after: {
          firmId: firm.id,
          role: member.role,
          credentialId: credential.id,
          credentialType: credential.type,
        },
      });

      return { member, credential };
    });

    // Генерируем токен для установки пароля (совместим с AuthService.setPassword)
    const resetBaseSecret =
      this.config.get<string>('JWT_RESET_SECRET') || 'super-secret-reset-key';
    const tokenSecret = `${resetBaseSecret}-${created.member.createdAt.getTime()}`;
    const setPasswordToken = this.jwtService.sign(
      { sub: created.member.id, purpose: 'set-password' },
      { secret: tokenSecret, expiresIn: '72h' },
    );

    await this.notifications.sendPasswordSetup(created.member.email, setPasswordToken, created.member.id);

    return {
      ...this.formatMember(created.member),
      credentialId: created.credential.id,
      verificationStatus: created.credential.status,
    };
  }

  async listMembers(ownerUserId: string) {
    const firm = await this.getOwnedFirmOrThrow(ownerUserId);

    const members = await this.prisma.user.findMany({
      where: {
        firmId: firm.id,
        role: 'FIRM_LAWYER',
        status: { not: 'ANONYMIZED' },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        lawyerProfile: {
          include: {
            practiceAreas: {
              include: {
                practiceArea: {
                  select: { id: true, code: true, title: true },
                },
              },
            },
          },
        },
      },
    });

    return members.map((m) => this.formatMember(m));
  }

  async getMemberById(ownerUserId: string, memberId: string) {
    const firm = await this.getOwnedFirmOrThrow(ownerUserId);

    const member = await this.prisma.user.findUnique({
      where: { id: memberId },
      include: {
        lawyerProfile: {
          include: {
            practiceAreas: {
              include: {
                practiceArea: {
                  select: { id: true, code: true, title: true },
                },
              },
            },
          },
        },
      },
    });

    // Чужой работник или работник другой конторы -> 404 (не раскрываем существование)
    if (!member || member.role !== 'FIRM_LAWYER' || member.firmId !== firm.id) {
      throw new NotFoundException('Работник конторы не найден');
    }

    return this.formatMember(member);
  }

  async updateMember(
    ownerUserId: string,
    memberId: string,
    dto: UpdateFirmMemberDto,
    rawBody: Record<string, unknown>,
    photoFile?: Express.Multer.File,
  ) {
    // По критерию приёмки и FR-93 редактируется всё, кроме пароля
    if (rawBody && 'password' in rawBody) {
      throw new ForbiddenException('Пароль работника нельзя изменить через PATCH /firm/members/:id');
    }

    const firm = await this.getOwnedFirmOrThrow(ownerUserId);

    const member = await this.prisma.user.findUnique({
      where: { id: memberId },
      include: { lawyerProfile: true },
    });

    if (!member || member.role !== 'FIRM_LAWYER' || member.firmId !== firm.id) {
      throw new NotFoundException('Работник конторы не найден');
    }

    await this.validatePracticeAreas(dto.practiceAreaIds);

    const newPhotoKey = photoFile
      ? await this.storage.uploadImage(photoFile, `firms/${firm.id}/members`, 5)
      : undefined;

    const updated = await this.txContext.run(this.prisma, async () => {
      const userData: any = {};
      if (dto.fullName !== undefined) userData.fullName = dto.fullName.trim();
      if (dto.phone !== undefined) userData.phone = dto.phone;
      if (newPhotoKey) userData.photoKey = newPhotoKey;

      if (Object.keys(userData).length > 0) {
        await this.prisma.user.update({
          where: { id: member.id },
          data: userData,
        });
      }

      if (dto.legalConsultationName !== undefined && member.lawyerProfile) {
        await this.prisma.lawyerProfile.update({
          where: { userId: member.id },
          data: { legalConsultationName: dto.legalConsultationName },
        });
      }

      if (dto.practiceAreaIds !== undefined) {
        await this.prisma.lawyerPracticeArea.deleteMany({
          where: { lawyerId: member.id },
        });
        if (dto.practiceAreaIds.length > 0) {
          await this.prisma.lawyerPracticeArea.createMany({
            data: dto.practiceAreaIds.map((practiceAreaId) => ({
              lawyerId: member.id,
              practiceAreaId,
            })),
            skipDuplicates: true,
          });
        }
      }

      await this.audit.record({
        action: 'FIRM_MEMBER_UPDATED',
        entityType: 'USER',
        entityId: member.id,
        after: {
          firmId: firm.id,
          updatedFields: [
            ...Object.keys(dto),
            ...(newPhotoKey ? ['photo'] : []),
          ],
        },
      });

      return this.prisma.user.findUnique({
        where: { id: member.id },
        include: {
          lawyerProfile: {
            include: {
              practiceAreas: {
                include: {
                  practiceArea: {
                    select: { id: true, code: true, title: true },
                  },
                },
              },
            },
          },
        },
      });
    });

    return this.formatMember(updated);
  }

  private formatMember(member: any) {
    return {
      id: member.id,
      email: member.email,
      fullName: member.fullName,
      phone: member.phone,
      photoKey: member.photoKey,
      firmId: member.firmId,
      status: member.status,
      verificationStatus: member.lawyerProfile?.verificationStatus ?? 'PENDING',
      legalConsultationName: member.lawyerProfile?.legalConsultationName ?? null,
      practiceAreas:
        member.lawyerProfile?.practiceAreas?.map((pa: any) => pa.practiceArea) ?? [],
      createdAt: member.createdAt,
    };
  }
}
