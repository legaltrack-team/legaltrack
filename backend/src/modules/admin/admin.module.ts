import { Module } from '@nestjs/common';
import { AdminVerificationController } from './presentation/admin.controller';
import { VerificationModule } from '../verification/verification.module';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [VerificationModule, AuthModule],
  controllers: [AdminVerificationController],
})
export class AdminModule {}
