import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { Queue, Worker } from 'bullmq';
import Redis from 'ioredis';
import { PrismaService } from '../../../database/prisma.service';
import {
  DOCUMENT_ABANDONED_MS,
  DOCUMENT_PURGE_DEADLINE_MS,
} from '../domain/document-lifecycle';
import { DocumentProcessingService } from './document-processing.service';

const SCAN_QUEUE = 'case-document-scan';
const CLEANUP_QUEUE = 'case-document-cleanup';
const SCAN_ATTEMPTS = 5;
const DAY_MS = 24 * 60 * 60_000;
const cleanupOptions = {
  attempts: 5,
  backoff: { type: 'exponential', delay: 60_000 },
  removeOnComplete: true,
  removeOnFail: true,
};
type DocumentJob = { id: string };

@Injectable()
export class DocumentJobs implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(DocumentJobs.name);
  private readonly redisUrl: string;
  private producer?: Redis;
  private consumer?: Redis;
  private scanQueue?: Queue<DocumentJob>;
  private cleanupQueue?: Queue<DocumentJob>;
  private workers: Worker<DocumentJob>[] = [];
  private closing = false;
  private reconciling = false;
  private lastQueueWarning = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly processing: DocumentProcessingService,
    config: ConfigService,
  ) {
    this.redisUrl = config.get<string>('REDIS_URL') || 'redis://127.0.0.1:6379';
  }

  onApplicationBootstrap() {
    this.producer = new Redis(this.redisUrl, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 5_000,
    });
    this.consumer = new Redis(this.redisUrl, {
      maxRetriesPerRequest: null,
      connectTimeout: 5_000,
    });
    this.producer.on('error', () => this.warnQueueUnavailable());
    this.consumer.on('error', () => this.warnQueueUnavailable());
    this.scanQueue = new Queue<DocumentJob>(SCAN_QUEUE, {
      connection: this.producer,
    });
    this.cleanupQueue = new Queue<DocumentJob>(CLEANUP_QUEUE, {
      connection: this.producer,
    });
    this.scanQueue.on('error', () => this.warnQueueUnavailable());
    this.cleanupQueue.on('error', () => this.warnQueueUnavailable());

    const scanWorker = new Worker<DocumentJob>(
      SCAN_QUEUE,
      async (job) => {
        await this.processing.scan(job.data.id);
      },
      { connection: this.consumer, concurrency: 2 },
    );
    const cleanupWorker = new Worker<DocumentJob>(
      CLEANUP_QUEUE,
      async (job) => {
        await this.processing.cleanup(job.data.id);
      },
      { connection: this.consumer, concurrency: 2 },
    );

    scanWorker.on('failed', (job) => {
      if (!job || job.attemptsMade < SCAN_ATTEMPTS) return;
      this.logger.error(`Scan attempts exhausted for document ${job.data.id}`);
      void this.prisma.document
        .updateMany({
          where: { id: job.data.id, status: 'SCANNING' },
          data: { scanFailedAt: new Date() },
        })
        .catch(() =>
          this.logger.error(
            `Could not record exhausted scan for document ${job.data.id}`,
          ),
        );
    });
    cleanupWorker.on('failed', (job) => {
      if (job && job.attemptsMade === job.opts.attempts) {
        this.logger.error(
          `Cleanup will be requeued for document ${job.data.id}`,
        );
      }
    });
    this.workers = [scanWorker, cleanupWorker];
    for (const worker of this.workers)
      worker.on('error', () => this.warnQueueUnavailable());
    this.producer.once('ready', () => void this.reconcile());
  }

  async onModuleDestroy() {
    this.closing = true;
    await Promise.allSettled(this.workers.map((worker) => worker.close()));
    await Promise.allSettled([
      this.scanQueue?.close(),
      this.cleanupQueue?.close(),
    ]);
    this.producer?.disconnect();
    this.consumer?.disconnect();
  }

  async enqueueScan(id: string) {
    if (!this.scanQueue || this.closing) return;
    await this.scanQueue.add(
      'scan',
      { id },
      {
        jobId: id,
        attempts: SCAN_ATTEMPTS,
        backoff: { type: 'exponential', delay: 15_000 },
        removeOnComplete: true,
        removeOnFail: false,
      },
    );
  }

  async enqueueCleanup(id: string) {
    if (!this.cleanupQueue || this.closing) return;
    await this.cleanupQueue.add(
      'cleanup',
      { id },
      { ...cleanupOptions, jobId: id },
    );
  }

  @Interval(30_000)
  async reconcile() {
    if (
      this.reconciling ||
      this.closing ||
      !this.cleanupQueue ||
      !this.scanQueue
    )
      return;
    this.reconciling = true;
    try {
      await this.reconcilePending(this.cleanupQueue);
    } catch {
      this.warnQueueUnavailable();
    } finally {
      this.reconciling = false;
    }
  }

  private async reconcilePending(cleanupQueue: Queue<DocumentJob>) {
    const abandonedBefore = new Date(Date.now() - DOCUMENT_ABANDONED_MS);
    const warnBefore = Date.now() - (DOCUMENT_PURGE_DEADLINE_MS - DAY_MS);
    let after: string | undefined;

    while (!this.closing) {
      const documents = await this.prisma.document.findMany({
        where: {
          id: after ? { gt: after } : undefined,
          OR: [
            { uploadConfirmedAt: null, createdAt: { lte: abandonedBefore } },
            {
              uploadConfirmedAt: { not: null },
              consent: { revokedAt: { not: null } },
            },
            { status: 'INFECTED', objectRemovedAt: null },
            { deletedAt: { not: null }, objectRemovedAt: null },
            {
              status: 'SCANNING',
              uploadConfirmedAt: { not: null },
              scanFailedAt: null,
              deletedAt: null,
            },
          ],
        },
        select: {
          id: true,
          status: true,
          uploadConfirmedAt: true,
          deletedAt: true,
          consent: { select: { revokedAt: true } },
        },
        orderBy: { id: 'asc' },
        take: 100,
      });
      if (!documents.length) return;

      for (const document of documents) {
        const revokedAt = document.consent?.revokedAt;
        if (revokedAt && revokedAt.getTime() <= warnBefore) {
          this.logger.error(
            `Consent revocation purge deadline requires attention for document ${document.id}`,
          );
        }
      }
      if (this.producer?.status === 'ready') {
        const cleanup = documents.filter(
          ({ status, uploadConfirmedAt, consent, deletedAt }) =>
            !uploadConfirmedAt ||
            consent?.revokedAt ||
            deletedAt ||
            status === 'INFECTED',
        );
        await cleanupQueue.addBulk(
          cleanup.map(({ id }) => ({
            name: 'cleanup',
            data: { id },
            opts: { ...cleanupOptions, jobId: id },
          })),
        );
        const scans = documents.filter(
          ({ status, uploadConfirmedAt, consent, deletedAt }) =>
            status === 'SCANNING' &&
            uploadConfirmedAt &&
            !consent?.revokedAt &&
            !deletedAt,
        );
        await Promise.all(scans.map(({ id }) => this.enqueueScan(id)));
      }
      after = documents.at(-1)?.id;
    }
  }

  private warnQueueUnavailable() {
    if (this.closing || Date.now() - this.lastQueueWarning < 60_000) return;
    this.lastQueueWarning = Date.now();
    this.logger.warn(
      'Document jobs unavailable; pending work will be reconciled',
    );
  }
}
