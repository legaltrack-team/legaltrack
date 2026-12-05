// path: backend/src/modules/auth/application/auth.service.ts
import { Injectable, ConflictException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { RequestContext } from '../../../common/context/request.context';
import { TransactionContext } from '../../../database/transaction.context';
import { generateClientCode } from '../../../common/utils/client-code.util';
import * as argon2 from 'argon2';
import { RegisterClientDto, RegisterLawyerDto, RegisterFirmDto } from '../dto/register.dto';
import { JwtService } from '@nestjs/jwt';
import { UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { v7 as uuidv7 } from 'uuid';
import * as crypto from 'crypto';
import { LoginDto, RefreshDto } from '../dto/login.dto';
import { ForgotPasswordDto, ResetPasswordDto } from "../dto/password.dto";
import * as speakeasy from 'speakeasy';
import * as qrcode from 'qrcode';
import { NotificationsService } from '../../notifications/notifications.service';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
    private txContext: TransactionContext,
    private reqContext: RequestContext,
    private jwtService: JwtService,
    private notificationsService: NotificationsService,
  ) {}

    /**
   * СЛОЙ БИЗНЕС-ЛОГИКИ РЕГИСТРАЦИИ
   */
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

      // Временно отправляем код '0000', пока не реализуем генерацию кодов в БД
      await this.notificationsService.sendEmailConfirmation(user.email, '0000', user.id);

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
            create: {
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
        include: { lawyerProfile: true }
      });

      await this.saveConsent(user.id);

      await this.audit.record({
        action: 'REGISTER_LAWYER',
        entityType: 'USER',
        entityId: user.id,
        after: { email: user.email, role: user.role, verificationStatus: user.lawyerProfile?.verificationStatus },
      });

      // Временно отправляем код '0000', пока не реализуем генерацию кодов в БД
      await this.notificationsService.sendEmailConfirmation(user.email, '0000', user.id);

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
        include: { ownedFirm: true }
      });

      await this.saveConsent(user.id);

      await this.audit.record({
        action: 'REGISTER_FIRM',
        entityType: 'USER',
        entityId: user.id,
        after: { email: user.email, role: user.role, verificationStatus: user.ownedFirm?.verificationStatus },
      });

      // Временно отправляем код '0000', пока не реализуем генерацию кодов в БД
      await this.notificationsService.sendEmailConfirmation(user.email, '0000', user.id);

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

  /**
   * СЛОЙ БИЗНЕС-ЛОГИКИ АВТОРИЗАЦИИ
   */
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    const meta = this.reqContext.current || { ip: 'unknown', userAgent: 'unknown' };

    if (!user) {
      await this.txContext.run(this.prisma, async () => {
        await this.audit.record({
          action: 'LOGIN_FAILED',
          entityType: 'USER',
          after: { reason: 'User not found', email: dto.email },
        });
      });
      throw new UnauthorizedException('Неверные учетные данные');
    }

    if (user.status === 'BLOCKED' || user.status === 'ANONYMIZED') {
      await this.txContext.run(this.prisma, async () => {
        await this.audit.record({
          action: 'LOGIN_FAILED',
          entityType: 'USER',
          entityId: user.id,
          after: { reason: 'Status is ' + user.status },
        });
      });
      throw new ForbiddenException('Доступ запрещен');
    }

    const isPasswordValid = user.passwordHash ? await argon2.verify(user.passwordHash, dto.password) : false;

    if (!isPasswordValid) {
      await this.txContext.run(this.prisma, async () => {
        await this.audit.record({
          action: 'LOGIN_FAILED',
          entityType: 'USER',
          entityId: user.id,
          after: { reason: 'Invalid password' },
        });
      });
      throw new UnauthorizedException('Неверные учетные данные');
    }

    // Если это АДМИН — блокируем выдачу боевых токенов и требуем 2FA
    if (user.role === 'ADMIN') {
      const tempToken = this.jwtService.sign(
        { sub: user.id, role: user.role, type: '2fa-temp' },
        { expiresIn: '5m' } // Даем 5 минут на ввод кода
      );

      await this.txContext.run(this.prisma, async () => {
        await this.audit.record({
          action: 'LOGIN_2FA_REQUIRED',
          entityType: 'USER',
          entityId: user.id,
          after: { ip: meta.ip },
        });
      });

      return { requires2FA: true, tempToken };
    }

    // Для остальных ролей (CLIENT, LAWYER, FIRM) оставляем стандартный вход
    return this.txContext.run(this.prisma, async () => {
      const tokens = await this.generateTokens(user.id, user.role);

      await this.audit.record({
        action: 'LOGIN_SUCCESS',
        entityType: 'USER',
        entityId: user.id,
        after: { ip: meta.ip, userAgent: meta.userAgent },
      });

      return tokens;
    });
  }

  async refresh(dto: RefreshDto) {
    const tokenHash = this.hashToken(dto.refreshToken);

    const storedToken = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!storedToken) {
      throw new UnauthorizedException('Недействительный токен');
    }

    if (storedToken.revokedAt) {
      // REUSE DETECTION: Токен уже был отозван. Сжигаем всё семейство в транзакции.
      await this.txContext.run(this.prisma, async () => {
        await this.prisma.refreshToken.updateMany({
          where: { familyId: storedToken.familyId },
          data: { revokedAt: new Date() },
        });

        await this.audit.record({
          action: 'SECURITY_ALERT_TOKEN_REUSE',
          entityType: 'USER',
          entityId: storedToken.userId,
          after: { familyId: storedToken.familyId },
        });
      });
      throw new UnauthorizedException('Обнаружено повторное использование токена. Требуется повторная авторизация.');
    }

    if (new Date() > storedToken.expiresAt) {
      throw new UnauthorizedException('Срок действия токена истек');
    }

    if (storedToken.user.status === 'BLOCKED' || storedToken.user.status === 'ANONYMIZED') {
      throw new ForbiddenException('Пользователь заблокирован');
    }

    // Ротация: отзываем старый токен и выдаем новый в одной транзакции
    return this.txContext.run(this.prisma, async () => {
      await this.prisma.refreshToken.update({
        where: { id: storedToken.id },
        data: { revokedAt: new Date() },
      });

      return this.generateTokens(storedToken.userId, storedToken.user.role, storedToken.familyId);
    });
  }

  async logout(refreshToken: string) {
    const tokenHash = this.hashToken(refreshToken);

    return this.txContext.run(this.prisma, async () => {
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return { success: true };
    });
  }

  // --- Вспомогательные методы для токенов ---

  private async generateTokens(userId: string, role: string, familyId?: string) {
    // Access JWT
    const accessToken = this.jwtService.sign({ sub: userId, role });

    // Refresh Token (Обычная криптографическая строка, НЕ JWT)
    const refreshToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(refreshToken);

    const actualFamilyId = familyId || uuidv7();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30); // Refresh живет 30 дней

    await this.prisma.refreshToken.create({
      data: {
        userId,
        familyId: actualFamilyId,
        tokenHash,
        expiresAt,
      },
    });

    return { accessToken, refreshToken };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  /**
   * СЛОЙ БИЗНЕС-ЛОГИКИ СБРОСА ПАРОЛЯ
   */
  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    // В целях безопасности не выдаем ошибку, если email не найден (чтобы не раскрывать базу)
    if (!user) return { success: true };

    // Генерируем одноразовый JWT для сброса
    const secret = this.getResetSecret(user);
    const token = this.jwtService.sign(
      { sub: user.id, purpose: 'reset' },
      { secret, expiresIn: '1h' } // Ссылка живет 1 час
    );

    await this.txContext.run(this.prisma, async () => {
      await this.audit.record({
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'USER',
        entityId: user.id,
        after: { email: user.email },
      });
    });

    // Отправляем реальное письмо
    await this.notificationsService.sendPasswordReset(user.email, token, user.id);

    // Оставляем возврат токена для Postman на время разработки, но письмо уже ушло
    return { success: true, resetTokenForTesting: token };
  }

  async resetPassword(dto: ResetPasswordDto) {
    // 1. Декодируем токен без проверки подписи, чтобы достать ID пользователя
    const decoded = this.jwtService.decode(dto.token) as any;
    if (!decoded || !decoded.sub || decoded.purpose !== 'reset') {
      throw new BadRequestException('Недействительный токен');
    }

    const user = await this.prisma.user.findUnique({ where: { id: decoded.sub } });
    if (!user) throw new BadRequestException('Пользователь не найден');

    // 2. Проверяем подпись с использованием УНИКАЛЬНОГО секрета (базовый секрет + старый хэш)
    try {
      this.jwtService.verify(dto.token, { secret: this.getResetSecret(user) });
    } catch (e) {
      throw new BadRequestException('Токен недействителен или уже был использован');
    }

    const passwordHash = await argon2.hash(dto.newPassword);

    return this.txContext.run(this.prisma, async () => {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });

      await this.audit.record({
        action: 'PASSWORD_RESET_SUCCESS',
        entityType: 'USER',
        entityId: user.id,
      });

      return { success: true };
    });
  }

  async setPassword(dto: ResetPasswordDto) {
    // Логика установки пароля (например, при приглашении админом) идентична сбросу,
    // но мы пишем другой экшен в аудит
    const decoded = this.jwtService.decode(dto.token) as any;
    if (!decoded || !decoded.sub) throw new BadRequestException('Недействительный токен');

    const user = await this.prisma.user.findUnique({ where: { id: decoded.sub } });
    if (!user) throw new BadRequestException('Пользователь не найден');

    try {
      this.jwtService.verify(dto.token, { secret: this.getResetSecret(user) });
    } catch (e) {
      throw new BadRequestException('Токен недействителен или уже был использован');
    }

    const passwordHash = await argon2.hash(dto.newPassword);

    return this.txContext.run(this.prisma, async () => {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });

      await this.audit.record({
        action: 'PASSWORD_SET_SUCCESS',
        entityType: 'USER',
        entityId: user.id,
      });

      return { success: true };
    });
  }

  private getResetSecret(user: any): string {
    // Базовый секрет + текущий хэш пароля (или дата создания, если пароля еще нет)
    const baseSecret = process.env.JWT_RESET_SECRET || 'super-secret-reset-key';
    return `${baseSecret}-${user.passwordHash || user.createdAt.getTime()}`;
  }

    /**
   * МЕТОДЫ ДЛЯ АВТОРИЗАЦИИ АДМИНА
   */
  async setup2FA(tempToken: string) {
    const decoded = this.jwtService.decode(tempToken) as any;
    if (!decoded || decoded.type !== '2fa-temp') {
      throw new UnauthorizedException('Недействительный временный токен');
    }

    const user = await this.prisma.user.findUnique({ where: { id: decoded.sub } });
    if (!user) throw new BadRequestException('Пользователь не найден');

    if (user.totpSecret) {
      throw new ConflictException('2FA уже настроена для данного аккаунта');
    }

    // Генерируем секрет через speakeasy
    const secretData = speakeasy.generateSecret({ name: `LegalTrack (${user.email})` });
    const secret = secretData.base32;
    const otpauthUrl = secretData.otpauth_url;

    await this.prisma.user.update({
      where: { id: user.id },
      data: { totpSecret: secret },
    });

    const qrCodeDataUrl = await qrcode.toDataURL(otpauthUrl || '');

    return { secret, qrCodeDataUrl };
  }

  async verify2FA(tempToken: string, code: string) {
    const decoded = this.jwtService.decode(tempToken) as any;
    if (!decoded || decoded.type !== '2fa-temp') {
      throw new UnauthorizedException('Недействительный временный токен');
    }

    try {
      this.jwtService.verify(tempToken); // Проверяем подпись и срок действия (5 минут)
    } catch (e) {
      throw new UnauthorizedException('Время действия токена истекло');
    }

    const user = await this.prisma.user.findUnique({ where: { id: decoded.sub } });
    if (!user || !user.totpSecret) {
      throw new BadRequestException('2FA не настроена');
    }

    // Проверяем 6-значный код через speakeasy
    const isValid = speakeasy.totp.verify({
      secret: user.totpSecret,
      encoding: 'base32',
      token: code,
    });

    if (!isValid) {
      await this.txContext.run(this.prisma, async () => {
        await this.audit.record({
          action: 'LOGIN_2FA_FAILED',
          entityType: 'USER',
          entityId: user.id,
        });
      });
      throw new UnauthorizedException('Неверный код 2FA');
    }

    const meta = this.reqContext.current || { ip: 'unknown', userAgent: 'unknown' };

    // Код верный — выдаем боевые токены
    return this.txContext.run(this.prisma, async () => {
      const tokens = await this.generateTokens(user.id, user.role);

      await this.audit.record({
        action: 'LOGIN_SUCCESS',
        entityType: 'USER',
        entityId: user.id,
        after: { ip: meta.ip, userAgent: meta.userAgent, method: '2FA' },
      });

      return tokens;
    });
  }
}
