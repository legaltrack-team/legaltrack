// path: backend/src/modules/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './presentation/auth.controller';
import { AuthService } from './application/auth.service';
import { AdminSeedService } from './application/admin-seed.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_ACCESS_SECRET || 'super-secret-access-key',
      signOptions: { expiresIn: '15m' }, // Access JWT живет 15 минут по ТЗ
    }),
    NotificationsModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, AdminSeedService],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
