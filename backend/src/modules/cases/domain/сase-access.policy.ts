// path: backend/src/modules/cases/domain/сase-access.policy.ts
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../../database/prisma.service';

export class CaseAccessPolicy {
  constructor(private readonly prisma: PrismaService) {}

  // Проверка верификации: создавать дела и привязывать клиентов могут только APPROVED PRIVATE_LAWYER / FIRM
  async assertVerifiedCreator(userId: string, role: UserRole): Promise<{
    lawyerId: string | null;
    firmId: string | null;
  }> {
    if (role === 'PRIVATE_LAWYER') {
      const profile = await this.prisma.lawyerProfile.findUnique({ where: { userId } });
      if (!profile || profile.verificationStatus !== 'APPROVED') {
        throw new ForbiddenException('Создавать дела могут только верифицированные юристы');
      }
      return { lawyerId: userId, firmId: null };
    }

    if (role === 'FIRM') {
      const firm = await this.prisma.firm.findUnique({ where: { ownerUserId: userId } });
      if (!firm || firm.verificationStatus !== 'APPROVED') {
        throw new ForbiddenException('Создавать дела могут только верифицированные конторы');
      }
      return { lawyerId: null, firmId: firm.id };
    }

    throw new ForbiddenException('Недостаточно прав для выполнения действия');
  }

  // Проверка владения делом: чужое дело → 404
  async findOwnedCaseOrThrow(caseId: string, userId: string, role: UserRole) {
    const firm =
      role === 'FIRM'
        ? await this.prisma.firm.findUnique({ where: { ownerUserId: userId } })
        : null;

    const found = await this.prisma.case.findFirst({
      where: {
        id: caseId,
        deletedAt: null,
        ...(role === 'FIRM' ? { firmId: firm?.id } : { lawyerId: userId }),
      },
    });

    if (!found) {
      throw new NotFoundException('Дело не найдено');
    }

    return found;
  }
}
