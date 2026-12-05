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
import { PrismaService } from '../../database/prisma.service';
import { EmailDeliveryService } from './email-delivery.service';

export const EMAIL_QUEUE = 'notifications-email';
export const EMAIL_DLQ = 'notifications-email-dlq';
export const EMAIL_ATTEMPTS = 5;
type EmailJob = { id: string };

@Injectable()
export class EmailQueueService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(EmailQueueService.name);
  private producer?: Redis;
  private consumer?: Redis;
  private queue?: Queue<EmailJob>;
  private dlq?: Queue<EmailJob>;
  private worker?: Worker<EmailJob>;
  private closing = false;
  private dispatching = false;
  private lastWarning = 0;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly delivery: EmailDeliveryService,
  ) {}

  onApplicationBootstrap() {
    if (this.config.get('NODE_ENV') === 'test') return;
    const url =
      this.config.get<string>('REDIS_URL') || 'redis://127.0.0.1:6379';
    this.producer = new Redis(url, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
      connectTimeout: 5000,
    });
    this.consumer = new Redis(url, {
      maxRetriesPerRequest: null,
      connectTimeout: 5000,
    });
    this.queue = new Queue<EmailJob>(EMAIL_QUEUE, {
      connection: this.producer,
    });
    this.dlq = new Queue<EmailJob>(EMAIL_DLQ, { connection: this.producer });
    this.worker = new Worker<EmailJob>(
      EMAIL_QUEUE,
      async (job) => {
        await this.delivery.deliver(
          job.data.id,
          job.attemptsMade + 1 >= (job.opts.attempts ?? 1),
        );
      },
      { connection: this.consumer, concurrency: 4 },
    );
    const onError = () => this.warn();
    this.producer.on('error', onError);
    this.consumer.on('error', onError);
    this.queue.on('error', onError);
    this.dlq.on('error', onError);
    this.worker.on('error', onError);
    this.producer.on('ready', () => void this.dispatch());
  }

  async onModuleDestroy() {
    this.closing = true;
    await Promise.allSettled([this.worker?.close()]);
    await Promise.allSettled([this.queue?.close(), this.dlq?.close()]);
    this.producer?.disconnect();
    this.consumer?.disconnect();
  }

  @Interval(5000)
  async dispatch() {
    if (
      !this.queue ||
      !this.dlq ||
      this.producer?.status !== 'ready' ||
      this.dispatching ||
      this.closing
    )
      return;
    this.dispatching = true;
    try {
      await this.prisma.notification.updateMany({
        where: {
          status: 'FAILED',
          expiresAt: { lte: new Date() },
          payload: { not: null },
        },
        data: { payload: null },
      });
      let after: string | undefined;
      while (!this.closing) {
        const rows = await this.prisma.notification.findMany({
          where: {
            id: after ? { gt: after } : undefined,
            OR: [
              { status: 'PENDING' },
              { status: 'FAILED', deadLetteredAt: null },
            ],
          },
          select: { id: true, status: true },
          orderBy: { id: 'asc' },
          take: 100,
        });
        if (!rows.length) break;
        const pending = rows.filter(({ status }) => status === 'PENDING');
        const queue = this.queue;
        const active = await Promise.all(
          pending.map(async ({ id }) => {
            if ((await queue.getJobState(id)) !== 'failed') return id;
            await this.prisma.notification.updateMany({
              where: { id, status: 'PENDING' },
              data: { status: 'FAILED' },
            });
            return null;
          }),
        );
        const ids = active.filter((id) => id !== null);
        if (ids.length)
          await queue.addBulk(
            ids.map((id) => ({
              name: 'send',
              data: { id },
              opts: {
                jobId: id,
                attempts: EMAIL_ATTEMPTS,
                backoff: { type: 'exponential', delay: 10_000 },
                removeOnComplete: true,
                removeOnFail: { age: 7 * 86400 },
              },
            })),
          );
        const failed = rows.filter(({ status }) => status === 'FAILED');
        if (failed.length) {
          await this.dlq.addBulk(
            failed.map(({ id }) => ({
              name: 'failed',
              data: { id },
              opts: { jobId: id },
            })),
          );
          await this.prisma.notification.updateMany({
            where: {
              id: { in: failed.map(({ id }) => id) },
              deadLetteredAt: null,
            },
            data: { deadLetteredAt: new Date() },
          });
        }
        after = rows.at(-1)?.id;
      }
    } catch {
      this.warn();
    } finally {
      this.dispatching = false;
    }
  }

  private warn() {
    if (this.closing || Date.now() - this.lastWarning < 60_000) return;
    this.lastWarning = Date.now();
    this.logger.warn('Email queue temporarily unavailable');
  }
}
