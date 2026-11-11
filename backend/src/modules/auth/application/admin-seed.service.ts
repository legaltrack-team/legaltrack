// path: backend/src/modules/auth/application/admin-seed.service.ts
import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import * as argon2 from 'argon2';

@Injectable()
export class AdminSeedService implements OnModuleInit {
  private readonly logger = new Logger(AdminSeedService.name);

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    const email = process.env.ADMIN_SEED_EMAIL;
    const password = process.env.ADMIN_SEED_PASSWORD;

    // В продакшене сидирование не должно работать, если переменные не заданы
    if (!email || !password) {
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
    }
  }
}
