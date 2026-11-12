import { Module } from '@nestjs/common';
import { VerificationService } from './application/verification.service';
import { VerificationController } from './presentation/verification.controller';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [NotificationsModule, AuthModule], // Нужно для отправки писем о решении
  controllers: [VerificationController],
  providers: [VerificationService],
  exports: [VerificationService],
})
export class VerificationModule {}
