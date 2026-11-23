import { Module } from '@nestjs/common';
import { StagesController } from './presentation/stages.controller';
import { StagesService } from './application/stages.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [StagesController],
  providers: [StagesService],
  exports: [StagesService],
})
export class StagesModule {}
