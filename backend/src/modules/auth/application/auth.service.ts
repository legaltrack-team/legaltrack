// path: backend/src/modules/auth/application/auth.service.ts
import { Injectable, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { RequestContext } from '../../../common/context/request.context';
import { TransactionContext } from '../../../database/transaction.context';
import { generateClientCode } from '../../../common/utils/client-code.util';
import * as argon2 from 'argon2';
import { RegisterClientDto, RegisterLawyerDto, RegisterFirmDto } from '../dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private txContext: TransactionContext,
    private reqContext: RequestContext
  ) {}

  async registerClient(dto: RegisterClientDto) {
    return this.txContext.run(this.prisma, async () => {
      await this.checkUserExists(dto.email);

      const passwordHash = await argon2.hash(dto.password);
      const clientCode = generateClientCode();

      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          passwordHash,
          fullName: `${dto.firstName} ${dto.lastName}`.trim(),
          phone: dto.phone,
          role: 'CLIENT',
          status: 'ACTIVE',
          clientCode,
        },
      });

      await this.saveConsent(user.id);

      await this.audit.record({
        action: 'REGISTER_CLIENT',
        entityType: 'USER',
        entityId: user.id,
        after: { email: user.email, role: user.role, clientCode },
      });

      return { id: user.id, email: user.email, clientCode };
    });
  }

  async registerLawyer(dto: RegisterLawyerDto) {
    return this.txContext.run(this.prisma, async () => {
      await this.checkUserExists(dto.email);

      const passwordHash = await argon2.hash(dto.password);

      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          passwordHash,
          fullName: dto.fullName,
          role: 'PRIVATE_LAWYER',
          status: 'ACTIVE',
          lawyerProfile: {
            create: {} // verificationStatus по умолчанию PENDING
          }
        },
        include: { lawyerProfile: true }
      });

      await this.saveConsent(user.id);

      await this.audit.record({
        action: 'REGISTER_LAWYER',
        entityType: 'USER',
        entityId: user.id,
        after: { email: user.email, role: user.role, verificationStatus: user.lawyerProfile?.verificationStatus },
      });

      return { id: user.id, email: user.email, status: user.lawyerProfile?.verificationStatus };
    });
  }

  async registerFirm(dto: RegisterFirmDto) {
    return this.txContext.run(this.prisma, async () => {
      await this.checkUserExists(dto.email);

      const passwordHash = await argon2.hash(dto.password);

      const user = await this.prisma.user.create({
        data: {
          email: dto.email,
          passwordHash,
          fullName: dto.companyName,
          role: 'FIRM',
          status: 'ACTIVE',
          ownedFirm: {
            create: {
              name: dto.companyName,
              unp: dto.unp,
            }
          }
        },
        include: { ownedFirm: true }
      });

      await this.saveConsent(user.id);

      await this.audit.record({
        action: 'REGISTER_FIRM',
        entityType: 'USER',
        entityId: user.id,
        after: { email: user.email, role: user.role, verificationStatus: user.ownedFirm?.verificationStatus },
      });

      return { id: user.id, email: user.email, status: user.ownedFirm?.verificationStatus };
    });
  }

  async verifyEmail(email: string, code: string) {
    return this.txContext.run(this.prisma, async () => {
      const user = await this.prisma.user.findUnique({ where: { email } });

      if (!user) throw new BadRequestException('Пользователь не найден');
      if (user.emailVerifiedAt) throw new ConflictException('Email уже подтвержден');

      if (code !== '0000') {
        // throw new BadRequestException('Неверный код подтверждения');
      }

      const updated = await this.prisma.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() }
      });

      await this.audit.record({
        action: 'VERIFY_EMAIL',
        entityType: 'USER',
        entityId: user.id,
        after: { emailVerifiedAt: updated.emailVerifiedAt },
      });

      return { success: true, verifiedAt: updated.emailVerifiedAt };
    });
  }

  private async checkUserExists(email: string) {
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throw new ConflictException('Пользователь с таким email уже существует');
  }

  private async saveConsent(userId: string) {
    const meta = this.reqContext.current;

    await this.prisma.userConsent.create({
      data: {
        userId,
        type: 'REGISTRATION',
        textVersion: '1.0',
        ip: meta?.ip ?? 'unknown',
        userAgent: meta?.userAgent ?? 'unknown',
      },
    });
  }
}
