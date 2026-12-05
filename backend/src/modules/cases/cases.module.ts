import { Module } from '@nestjs/common';
import { CasesController } from './presentation/cases.controller';
import { CasesService } from './application/cases.service';
import { DatabaseModule } from '../../database/database.module';
import { AuditModule } from '../audit/audit.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ClientLinkRequestService } from './application/client-link-request.service';
import { ClientLinkRequestsController } from './presentation/client-link-requests.controller';

@Module({
  imports: [DatabaseModule, AuditModule, NotificationsModule],
  controllers: [CasesController, ClientLinkRequestsController],
  providers: [CasesService, ClientLinkRequestService],
  exports: [CasesService, ClientLinkRequestService],
})
export class CasesModule {}
