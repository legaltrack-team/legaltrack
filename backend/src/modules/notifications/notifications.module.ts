import { Module } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { EmailDeliveryService } from './email-delivery.service';
import { EmailQueueService } from './email-queue.service';
import { NotificationEvents } from './notification-events.service';
import { NotificationPreferencesController } from './notification-preferences.controller';
import { WeeklyCaseDigestService } from './weekly-case-digest.service';

@Module({
  controllers: [NotificationPreferencesController],
  providers: [
    NotificationsService,
    EmailDeliveryService,
    EmailQueueService,
    NotificationEvents,
    WeeklyCaseDigestService,
  ],
  exports: [NotificationsService],
})
export class NotificationsModule {}
