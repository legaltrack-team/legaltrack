import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { FirmsController } from './presentation/firms.controller';
import { FirmsService } from './application/firms.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [JwtModule.register({}), NotificationsModule],
  controllers: [FirmsController],
  providers: [FirmsService],
  exports: [FirmsService],
})
export class FirmsModule {}
