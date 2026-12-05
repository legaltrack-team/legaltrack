import { Module } from '@nestjs/common';
import { ContextModule } from '../../common/context/context.module';
import { StorageModule } from '../../common/storage/storage.module';
import { DatabaseModule } from '../../database/database.module';
import { AuditModule } from '../audit/audit.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { DocumentAccessService } from './application/document-access.service';
import { DocumentsService } from './application/documents.service';
import { SpecialDataConsentService } from './application/special-data-consent.service';
import { ClamavService } from './infrastructure/clamav.service';
import { DocumentJobs } from './infrastructure/document-jobs.service';
import { DocumentProcessingService } from './infrastructure/document-processing.service';
import { DocumentUploadGuard } from './presentation/document-upload.guard';
import { DocumentsController } from './presentation/documents.controller';
import { SpecialDataConsentController } from './presentation/special-data-consent.controller';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    StorageModule,
    ContextModule,
    NotificationsModule,
  ],
  controllers: [DocumentsController, SpecialDataConsentController],
  providers: [
    DocumentAccessService,
    DocumentsService,
    SpecialDataConsentService,
    ClamavService,
    DocumentJobs,
    DocumentProcessingService,
    DocumentUploadGuard,
  ],
})
export class DocumentsModule {}
