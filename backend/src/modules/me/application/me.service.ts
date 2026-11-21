// path: backend/src/modules/me/application/me.service.ts
import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { TransactionContext } from '../../../database/transaction.context';
import { AuditService } from '../../audit/audit.service';
import { UserRole } from '@prisma/client';
import { UpdateMeDto } from '../dto/update-me.dto';

@Injectable()
export class MeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly txContext: TransactionContext,
    private readonly audit: AuditService,
  ) {}

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        fullName: true,
        phone: true,
        photoKey: true,
        clientCode: true,
        firmId: true,
        emailVerifiedAt: true,
        createdAt: true,
        lawyerProfile: {
          include: {
            practiceAreas: {
              include: {
                practiceArea: { select: { id: true, code: true, title: true } },
              },
            },
          },
        },
        ownedFirm: {
          include: {
            practiceAreas: {
              include: {
                practiceArea: { select: { id: true, code: true, title: true } },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('Пользователь не найден');
    }

    return {
      ...user,
      practiceAreas:
        user.role === 'PRIVATE_LAWYER'
          ? (user.lawyerProfile?.practiceAreas.map((pa) => pa.practiceArea) ?? [])
          : user.role === 'FIRM'
            ? (user.ownedFirm?.practiceAreas.map((pa) => pa.practiceArea) ?? [])
            : undefined,
    };
  }

  async updateMe(userId: string, role: UserRole, dto: UpdateMeDto) {
    if (role === 'FIRM_LAWYER') {
      throw new ForbiddenException(
        'Работник конторы не может редактировать свой профиль напрямую',
      );
    }

    return this.txContext.run(this.prisma, async () => {
      const userData: any = {};
      if (dto.fullName !== undefined) userData.fullName = dto.fullName;
      if (dto.phone !== undefined) userData.phone = dto.phone;
      if (dto.photoKey !== undefined) userData.photoKey = dto.photoKey;

      if (Object.keys(userData).length > 0) {
        await this.prisma.user.update({
          where: { id: userId },
          data: userData,
        });
      }

      if (role === 'PRIVATE_LAWYER') {
        const profileData: any = {};
        if (dto.description !== undefined) profileData.description = dto.description;
        if (dto.contacts !== undefined) profileData.contacts = dto.contacts;
        if (dto.legalConsultationName !== undefined) {
          profileData.legalConsultationName = dto.legalConsultationName;
        }
        if (dto.practiceSince !== undefined) profileData.practiceSince = dto.practiceSince;

        if (Object.keys(profileData).length > 0) {
          await this.prisma.lawyerProfile.update({
            where: { userId },
            data: profileData,
          });
        }

        if (dto.practiceAreaIds !== undefined) {
          await this.prisma.lawyerPracticeArea.deleteMany({ where: { lawyerId: userId } });
          if (dto.practiceAreaIds.length > 0) {
            await this.prisma.lawyerPracticeArea.createMany({
              data: dto.practiceAreaIds.map((practiceAreaId) => ({
                lawyerId: userId,
                practiceAreaId,
              })),
              skipDuplicates: true,
            });
          }
        }
      }

      if (role === 'FIRM') {
        const firm = await this.prisma.firm.findUnique({ where: { ownerUserId: userId } });
        if (!firm) {
          throw new NotFoundException('Контора не найдена');
        }

        const firmData: any = {};
        if (dto.firmName !== undefined) firmData.name = dto.firmName;
        if (dto.description !== undefined) firmData.description = dto.description;
        if (dto.logoKey !== undefined) firmData.logoKey = dto.logoKey;
        if (dto.contacts !== undefined) firmData.contacts = dto.contacts;

        if (Object.keys(firmData).length > 0) {
          await this.prisma.firm.update({
            where: { id: firm.id },
            data: firmData,
          });
        }

        if (dto.practiceAreaIds !== undefined) {
          await this.prisma.firmPracticeArea.deleteMany({ where: { firmId: firm.id } });
          if (dto.practiceAreaIds.length > 0) {
            await this.prisma.firmPracticeArea.createMany({
              data: dto.practiceAreaIds.map((practiceAreaId) => ({
                firmId: firm.id,
                practiceAreaId,
              })),
              skipDuplicates: true,
            });
          }
        }
      }

      await this.audit.record({
        action: 'PROFILE_UPDATED',
        entityType: 'USER',
        entityId: userId,
        after: { updatedFields: Object.keys(dto) },
      });

      return this.getMe(userId);
    });
  }
}
