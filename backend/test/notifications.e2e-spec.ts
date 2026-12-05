import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { UserRole } from '@prisma/client';
import { Queue } from 'bullmq';
import Redis from 'ioredis';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type AddressInfo } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import request from 'supertest';
import { GenericContainer, type StartedTestContainer } from 'testcontainers';
import { ContextModule } from '../src/common/context/context.module';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { DatabaseModule } from '../src/database/database.module';
import { PrismaService } from '../src/database/prisma.service';
import { AuditModule } from '../src/modules/audit/audit.module';
import { EmailDeliveryService } from '../src/modules/notifications/email-delivery.service';
import {
  EMAIL_DLQ,
  EMAIL_QUEUE,
  EmailQueueService,
} from '../src/modules/notifications/email-queue.service';
import { NotificationsModule } from '../src/modules/notifications/notifications.module';
import { NotificationsService } from '../src/modules/notifications/notifications.service';
import { WeeklyCaseDigestService } from '../src/modules/notifications/weekly-case-digest.service';
import { StagesModule } from '../src/modules/stages/stages.module';

function smtpSink(messages: string[]) {
  return createServer((socket) => {
    let pending = '';
    let content: string[] | undefined;
    socket.setEncoding('utf8');
    socket.write('220 localhost test SMTP\r\n');
    socket.on('data', (chunk: string) => {
      pending += chunk;
      const lines = pending.split('\r\n');
      pending = lines.pop() ?? '';
      for (const line of lines) {
        if (content && line === '.') {
          messages.push(content.join('\r\n'));
          content = undefined;
          socket.write('250 accepted\r\n');
        } else if (content) {
          content.push(line);
        } else if (line === 'DATA') {
          content = [];
          socket.write('354 end with dot\r\n');
        } else if (line === 'QUIT') {
          socket.end('221 closing\r\n');
        } else {
          socket.write('250 localhost\r\n');
        }
      }
    });
  });
}

function messageText(message: string) {
  const separator = message.indexOf('\r\n\r\n');
  const headers = message.slice(0, separator);
  const body = message.slice(separator + 4);
  if (/Content-Transfer-Encoding: base64/i.test(headers)) {
    return Buffer.from(body, 'base64').toString('utf8');
  }
  if (/Content-Transfer-Encoding: quoted-printable/i.test(headers)) {
    const bytes = body
      .replace(/=\r\n/g, '')
      .replace(/=([\da-f]{2})/gi, (_, hex: string) =>
        String.fromCharCode(Number.parseInt(hex, 16)),
      );
    return Buffer.from(bytes, 'latin1').toString('utf8');
  }
  return body;
}

describe('Email notifications', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let notifications: NotificationsService;
  let redis: StartedTestContainer;
  const messages: string[] = [];
  const smtp = smtpSink(messages);
  let redisConnection: Redis;
  let queue: Queue<{ id: string }>;
  let deadLetters: Queue<{ id: string }>;
  let clientId: string;
  let lawyerId: string;
  let caseId: string;
  let caseNumber: string;

  async function until<T>(check: () => Promise<T>) {
    for (let attempt = 0; attempt < 100; attempt++) {
      const result = await check();
      if (result) return result;
      await delay(100);
    }
    const jobs = await queue.getJobs([
      'waiting',
      'delayed',
      'failed',
      'active',
    ]);
    throw new Error(
      `Notification condition was not reached. Queue: ${jobs.map((job) => job.failedReason || 'pending').join(', ')}`,
    );
  }

  async function createUser(role: UserRole) {
    const id = randomUUID();
    return prisma.user.create({
      data: {
        id,
        role,
        fullName: role,
        email: `${id}@test.local`,
        clientCode: role === 'CLIENT' ? id : null,
      },
    });
  }

  beforeAll(async () => {
    redis = await new GenericContainer('redis:7-alpine')
      .withExposedPorts(6379)
      .start();
    smtp.listen(0, '127.0.0.1');
    await once(smtp, 'listening');
    const redisUrl = `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`;
    redisConnection = new Redis(redisUrl);
    queue = new Queue(EMAIL_QUEUE, { connection: redisConnection });
    deadLetters = new Queue(EMAIL_DLQ, { connection: redisConnection });
    const testing = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        DatabaseModule,
        EventEmitterModule.forRoot(),
        JwtModule.register({}),
        NotificationsModule,
        ContextModule,
        AuditModule,
        StagesModule,
      ],
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({
          NODE_ENV: 'development',
          DATABASE_URL: process.env.DATABASE_URL,
          JWT_SECRET: 'test-payload-key-for-notifications',
          REDIS_URL: redisUrl,
          SMTP_HOST: '127.0.0.1',
          SMTP_PORT: (smtp.address() as AddressInfo).port,
        }),
      )
      .compile();
    app = testing.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    const reflector = app.get(Reflector);
    app.useGlobalGuards(
      new JwtAuthGuard(app.get(JwtService), reflector),
      new RolesGuard(reflector),
    );
    await app.init();
    prisma = app.get(PrismaService);
    notifications = app.get(NotificationsService);
    [clientId, lawyerId] = (
      await Promise.all([createUser('CLIENT'), createUser('PRIVATE_LAWYER')])
    ).map(({ id }) => id);
    const template = await prisma.processTemplate.findFirstOrThrow();
    caseNumber = randomUUID();
    const relatedCase = await prisma.case.create({
      data: {
        number: caseNumber,
        title: 'Дело',
        caseTypeId: template.caseTypeId,
        templateId: template.id,
        clientId,
        lawyerId,
        clientLinkStatus: 'CONFIRMED',
        status: 'IN_PROGRESS',
      },
    });
    caseId = relatedCase.id;
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await Promise.allSettled([queue?.close(), deadLetters?.close()]);
    redisConnection?.disconnect();
    if (smtp.listening) {
      await new Promise<void>((resolve, reject) =>
        smtp.close((error) => (error ? reject(error) : resolve())),
      );
    }
    await redis?.stop();
  }, 30_000);

  it('uses preferences at send time and sends stage instructions and password reset via SMTP', async () => {
    const jwt = app.get(JwtService);
    const auth = jwt.sign(
      { sub: clientId, role: 'CLIENT' },
      {
        secret: process.env.JWT_ACCESS_SECRET || 'super-secret-access-key',
      },
    );
    const preferencePath = '/api/v1/me/notification-preferences';
    const http = request(app.getHttpServer());
    await http.get(preferencePath).auth(auth, { type: 'bearer' }).expect(200);
    await http
      .patch(`${preferencePath}/CHAT_MESSAGE`)
      .auth(auth, { type: 'bearer' })
      .send({ enabled: false })
      .expect(200);
    await http
      .patch(`${preferencePath}/CASE_STAGE_NOTE_UPDATED`)
      .auth(auth, { type: 'bearer' })
      .send({ enabled: false })
      .expect(200);
    await http
      .patch(`${preferencePath}/PASSWORD_RESET`)
      .auth(auth, { type: 'bearer' })
      .send({ enabled: false })
      .expect(400);

    const stage = await prisma.caseStage.create({
      data: {
        caseId,
        order: 1,
        title: 'Подготовка',
        clientNote: 'Принесите оригиналы',
        plannedEnd: new Date('2026-12-10T00:00:00Z'),
      },
    });
    const lawyerToken = jwt.sign(
      { sub: lawyerId, role: 'PRIVATE_LAWYER' },
      {
        secret: process.env.JWT_ACCESS_SECRET || 'super-secret-access-key',
      },
    );
    const stagePath = `/api/v1/cases/${caseId}/stages/${stage.id}`;
    await http
      .post(`${stagePath}/activate`)
      .auth(lawyerToken, { type: 'bearer' })
      .expect(201);
    await http
      .patch(stagePath)
      .auth(lawyerToken, { type: 'bearer' })
      .send({ clientNote: 'Сделайте копии' })
      .expect(200);
    await notifications.enqueue({ template: 'CHAT_MESSAGE', userId: clientId });
    await notifications.sendPasswordReset(
      `${clientId}@test.local`,
      'reset-token-for-test',
      clientId,
    );
    await until(async () => {
      await app.get(EmailQueueService).dispatch();
      return (
        (await prisma.notification.count({ where: { userId: clientId } })) ===
          4 &&
        (await prisma.notification.count({
          where: { userId: clientId, status: 'PENDING' },
        })) === 0
      );
    });
    const records = await prisma.notification.findMany({
      where: { userId: clientId },
      select: { template: true, status: true, payload: true },
    });
    expect(records).toEqual(
      expect.arrayContaining([
        {
          template: 'CASE_STAGE_NOTE_UPDATED',
          status: 'SKIPPED',
          payload: null,
        },
        { template: 'CHAT_MESSAGE', status: 'SKIPPED', payload: null },
        { template: 'CASE_STAGE_ACTIVATED', status: 'SENT', payload: null },
        { template: 'PASSWORD_RESET', status: 'SENT', payload: null },
      ]),
    );
    const bodies = messages.map(messageText);
    expect(bodies).toHaveLength(2);
    const stageMessage = bodies.find((body) => body.includes('текущий этап'));
    expect(stageMessage).toBeDefined();
    expect(stageMessage).toContain('Что сделать: Принесите оригиналы');
    expect(stageMessage).toContain('Плановый срок: 10.12.2026');
    expect(
      bodies.some((body) =>
        body.includes('reset-password?token=reset-token-for-test'),
      ),
    ).toBe(true);
  }, 30_000);

  it('groups stale active cases for each lawyer and firm and deduplicates within the week', async () => {
    const now = new Date('2026-12-07T06:00:00Z');
    const boundary = new Date(now.getTime() - 14 * 86400_000);
    const firmOwner = await createUser('FIRM');
    const firm = await prisma.firm.create({
      data: { name: 'Контора', ownerUserId: firmOwner.id, unp: '875426391' },
    });
    const template = await prisma.processTemplate.findFirstOrThrow();
    await prisma.case.update({
      where: { id: caseId },
      data: {
        firmId: firm.id,
        lastUpdatedAt: new Date(boundary.getTime() - 1),
      },
    });
    await prisma.case.create({
      data: {
        caseTypeId: template.caseTypeId,
        templateId: template.id,
        number: 'At-boundary',
        title: 'Дело',
        status: 'IN_PROGRESS',
        firmId: firm.id,
        lastUpdatedAt: boundary,
      },
    });
    const digest = app.get(WeeklyCaseDigestService);
    await digest.enqueueWeeklyDigest(now);
    await digest.enqueueWeeklyDigest(now);
    const rows = await prisma.notification.findMany({
      where: {
        template: 'WEEKLY_STALE_CASES',
        userId: { in: [lawyerId, firmOwner.id] },
      },
    });
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(
        notifications
          .open(row.payload!)
          .data?.cases?.map(({ number }) => number),
      ).toEqual([caseNumber]);
    }
  });

  it('retries a failed SMTP job and moves the exhausted ID to the DLQ', async () => {
    const email = `${randomUUID()}@test.local`;
    await notifications.enqueue({
      template: 'PASSWORD_RESET',
      email,
      data: { token: 'dlq-test-token' },
    });
    const notification = await prisma.notification.findFirstOrThrow({
      where: { template: 'PASSWORD_RESET', userId: null },
    });
    expect(notification.payload).not.toContain('dlq-test-token');

    const delivery = app.get(EmailDeliveryService);
    const broken = new EmailDeliveryService(
      new ConfigService({ SMTP_HOST: '127.0.0.1', SMTP_PORT: 1 }),
      prisma,
      notifications,
    );
    const original = delivery.deliver.bind(delivery);
    const spy = jest
      .spyOn(delivery, 'deliver')
      .mockImplementation((id, lastAttempt) =>
        id === notification.id
          ? broken.deliver(id, lastAttempt)
          : original(id, lastAttempt),
      );
    try {
      await queue.add(
        'send',
        { id: notification.id },
        {
          jobId: notification.id,
          attempts: 2,
          backoff: { type: 'fixed', delay: 250 },
        },
      );
      await until(async () => {
        await app.get(EmailQueueService).dispatch();
        return deadLetters.getJob(notification.id);
      });
      expect((await queue.getJob(notification.id))?.attemptsMade).toBe(2);
      expect((await deadLetters.getJob(notification.id))?.data).toEqual({
        id: notification.id,
      });
      expect(
        (
          await prisma.notification.findUniqueOrThrow({
            where: { id: notification.id },
          })
        ).status,
      ).toBe('FAILED');
    } finally {
      spy.mockRestore();
      broken.onModuleDestroy();
    }
  }, 30_000);
});
