import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { StorageService } from '../../../common/storage/storage.service';
import { PrismaService } from '../../../database/prisma.service';
import { AuditService } from '../../audit/audit.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { DocumentAccessService } from '../application/document-access.service';
import { DOCUMENT_ABANDONED_MS } from '../domain/document-lifecycle';
import { ClamavService } from './clamav.service';

@Injectable()
export class DocumentProcessingService {
  private readonly bucket: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly clamav: ClamavService,
    private readonly access: DocumentAccessService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
    config: ConfigService,
  ) {
    this.bucket = config.get<string>('S3_BUCKET_DOCUMENTS') || 'documents';
  }

  async scan(id: string) {
    const document = await this.prisma.document.findFirst({
      where: {
        id,
        status: 'SCANNING',
        deletedAt: null,
        uploadConfirmedAt: { not: null },
        OR: [{ consentId: null }, { consent: { revokedAt: null } }],
      },
      select: {
        storageKey: true,
        size: true,
        checksum: true,
        uploadedBy: true,
        uploaderRole: true,
        caseId: true,
      },
    });
    if (!document) return;

    const signal = AbortSignal.timeout(90_000);
    const stream = await this.storage
      .getObject(this.bucket, document.storageKey, signal)
      .catch(() => {
        throw new Error('Could not read the document from storage');
      });
    const verdict = await this.clamav.scan(
      stream,
      document.size,
      document.checksum,
      signal,
    );
    const status =
      verdict === 'INFECTED'
        ? 'INFECTED'
        : document.uploaderRole === 'CLIENT'
          ? 'PENDING_REVIEW'
          : 'ACCEPTED';

    await this.prisma.$transaction(async (tx) => {
      if (document.uploaderRole === 'CLIENT')
        await this.access.lockUser(tx, document.uploadedBy);
      const updated = await tx.document.updateMany({
        where: {
          id,
          status: 'SCANNING',
          deletedAt: null,
          OR: [{ consentId: null }, { consent: { revokedAt: null } }],
        },
        data: { status, scanFailedAt: null },
      });
      if (!updated.count) return;
      await this.audit.record(
        {
          action: 'DOCUMENT_SCAN_COMPLETED',
          entityType: 'DOCUMENT',
          entityId: id,
          caseId: document.caseId,
          before: { status: 'SCANNING' },
          after: { status },
        },
        tx,
      );
      if (status === 'INFECTED') return;
      const relatedCase = await tx.case.findUnique({
        where: { id: document.caseId },
        select: {
          clientId: true, clientLinkStatus: true,
          lawyer: { select: { id: true, email: true } },
          firm: { select: { owner: { select: { id: true, email: true } } } },
        },
      });
      if (status === 'PENDING_REVIEW') {
        const reviewer = relatedCase?.lawyer ?? relatedCase?.firm?.owner;
        if (reviewer) await this.notifications.sendDocumentPendingReview(reviewer.email, tx, reviewer.id);
      } else if (relatedCase?.clientId && relatedCase.clientLinkStatus === 'CONFIRMED') {
        await this.notifications.enqueue({
          template: 'DOCUMENT_FROM_LAWYER', userId: relatedCase.clientId, clientCaseId: document.caseId,
        }, tx);
      }
    });
  }

  async cleanup(id: string) {
    const document = await this.prisma.document.findUnique({
      where: { id },
      select: {
        storageKey: true,
        caseId: true,
        status: true,
        consent: { select: { revokedAt: true } },
        uploadConfirmedAt: true,
        cleanupStartedAt: true,
        objectRemovedAt: true,
        deletedAt: true,
      },
    });
    if (!document) return;

    const abandoned = document.uploadConfirmedAt === null;
    const revoked = !!document.consent?.revokedAt;
    if (abandoned && !document.cleanupStartedAt) {
      const claimed = await this.prisma.document.updateMany({
        where: {
          id,
          uploadConfirmedAt: null,
          createdAt: { lte: new Date(Date.now() - DOCUMENT_ABANDONED_MS) },
        },
        data: { cleanupStartedAt: new Date() },
      });
      if (!claimed.count) return;
    } else if (
      !abandoned &&
      !revoked &&
      ((!document.deletedAt && document.status !== 'INFECTED') ||
        document.objectRemovedAt)
    ) {
      return;
    }

    if (!document.objectRemovedAt) {
      await this.storage
        .deleteObject(
          this.bucket,
          document.storageKey,
          AbortSignal.timeout(30_000),
        )
        .catch(() => {
          throw new Error('Could not delete the document from storage');
        });
    }

    await this.prisma.$transaction(async (tx) => {
      if (abandoned || revoked) {
        const deleted = await tx.document.deleteMany({ where: { id } });
        if (!deleted.count || abandoned) return;
      } else {
        const removed = await tx.document.updateMany({
          where: { id, objectRemovedAt: null },
          data: { objectRemovedAt: new Date() },
        });
        if (!removed.count) return;
        if (document.deletedAt) return;
      }
      await this.audit.record(
        {
          action: revoked
            ? 'DOCUMENT_PURGED_AFTER_CONSENT_REVOCATION'
            : 'INFECTED_DOCUMENT_OBJECT_REMOVED',
          entityType: 'DOCUMENT',
          entityId: id,
          caseId: document.caseId,
        },
        tx,
      );
    });
  }
}
