// path: backend/src/modules/auth/application/admin-seed.service.ts
import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';

@Injectable()
export class AdminSeedService implements OnModuleInit {
  private readonly logger = new Logger(AdminSeedService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService
  ) {}

  async onModuleInit() {
    // Используем ConfigService вместо process.env
    const email = this.configService.get<string>('ADMIN_SEED_EMAIL');
    const password = this.configService.get<string>('ADMIN_SEED_PASSWORD');

    if (!email || !password) {
      this.logger.warn('Переменные ADMIN_SEED_EMAIL или ADMIN_SEED_PASSWORD не заданы. Сидирование пропущено.');
      return;
    }

    const existingAdmin = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!existingAdmin) {
      const passwordHash = await argon2.hash(password);
      await this.prisma.user.create({
        data: {
          email,
          passwordHash,
          fullName: 'System Administrator',
          role: 'ADMIN',
          status: 'ACTIVE',
        },
      });
      this.logger.log(`Default admin seeded with email: ${email}`);
    } else {
      // Добавили лог, чтобы видеть, если админ уже существует
      this.logger.log(`Admin with email ${email} already exists. Skipping seed.`);
    }
  }
}
