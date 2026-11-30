import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import type { UserRole } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import request from 'supertest';
import type { App } from 'supertest/types';
import { GenericContainer } from 'testcontainers';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { StorageService } from '../src/common/storage/storage.service';
import { PrismaService } from '../src/database/prisma.service';
import { DocumentsModule } from '../src/modules/documents/documents.module';
import { MAX_DOCUMENT_BYTES } from '../src/modules/documents/domain/document-format';
import { DOCUMENT_ABANDONED_MS } from '../src/modules/documents/domain/document-lifecycle';
import { ClamavService } from '../src/modules/documents/infrastructure/clamav.service';
import { DocumentJobs } from '../src/modules/documents/infrastructure/document-jobs.service';
import { DocumentProcessingService } from '../src/modules/documents/infrastructure/document-processing.service';

describe('Case document upload and special data consent', () => {
  const pdf = Buffer.from('%PDF-1.7\n');
  const objects = new Map<string, Buffer>();
  const putObject = jest.fn(
    async (_bucket: string, key: string, body: Buffer) => {
      objects.set(key, body);
    },
  );
  const deleteObject = jest.fn(async (_bucket: string, key: string) => {
    objects.delete(key);
  });
  const getObject = jest.fn(async (_bucket: string, key: string) => {
    const body = objects.get(key);
    if (!body) throw new Error('Object not found');
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(body);
        controller.close();
      },
    });
  });
  const clamavScan = jest
    .fn<Promise<'CLEAN' | 'INFECTED'>, []>()
    .mockResolvedValue('CLEAN');
  const enqueueScan = jest
    .fn<Promise<void>, [string]>()
    .mockResolvedValue(undefined);
  const consentPath = '/api/v1/me/consents/special-data';
  const originalDate = new Date('2026-01-01T00:00:00Z');
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let processing: DocumentProcessingService;
  let jwt: JwtService;
  let client: string;
  let lawyer: string;
  let outsider: string;
  let caseId: string;

  async function user(role: UserRole, firmId?: string) {
    const id = randomUUID();
    await prisma.user.create({
      data: {
        id,
        role,
        fullName: role,
        email: `${id}@test.local`,
        clientCode: role === 'CLIENT' ? `DOC-${id}` : null,
        firmId,
      },
    });
    return id;
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        JwtModule.register({}),
        DocumentsModule,
      ],
    })
      .overrideProvider(StorageService)
      .useValue({ putObject, getObject, deleteObject })
      .overrideProvider(ClamavService)
      .useValue({ scan: clamavScan })
      .overrideProvider(DocumentJobs)
      .useValue({ enqueueScan })
      .compile();
    app = module.createNestApplication();
    prisma = module.get(PrismaService);
    processing = module.get(DocumentProcessingService);
    jwt = module.get(JwtService);
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    const reflector = module.get(Reflector);
    app.useGlobalGuards(
      new JwtAuthGuard(jwt, reflector),
      new RolesGuard(reflector),
    );
    await app.init();
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    objects.clear();
    [client, lawyer, outsider] = await Promise.all([
      user('CLIENT'),
      user('PRIVATE_LAWYER'),
      user('CLIENT'),
    ]);
    const template = await prisma.processTemplate.findFirstOrThrow();
    caseId = (
      await prisma.case.create({
        data: {
          number: randomUUID(),
          title: 'Документы',
          caseTypeId: template.caseTypeId,
          templateId: template.id,
          clientId: client,
          clientLinkStatus: 'CONFIRMED',
          lawyerId: lawyer,
          status: 'IN_PROGRESS',
          lastUpdatedAt: originalDate,
        },
      })
    ).id;
  });

  afterAll(async () => {
    await app?.close();
  });

  afterEach(async () => {
    if (caseId) await prisma.document.deleteMany({ where: { caseId } });
  });

  function token(id: string, role: UserRole) {
    return jwt.sign(
      { sub: id, role },
      { secret: process.env.JWT_ACCESS_SECRET || 'super-secret-access-key' },
    );
  }

  function upload(
    id: string,
    role: UserRole,
    bytes = pdf,
    filename = 'document.pdf',
    contentType = 'application/pdf',
  ) {
    return request(app.getHttpServer())
      .post(`/api/v1/cases/${caseId}/documents`)
      .auth(token(id, role), { type: 'bearer' })
      .attach('file', bytes, { filename, contentType });
  }

  function metadata(id: string, user: string, role: UserRole) {
    return request(app.getHttpServer())
      .get(`/api/v1/cases/${caseId}/documents/${id}`)
      .auth(token(user, role), { type: 'bearer' });
  }

  function grant(accepted = true) {
    return request(app.getHttpServer())
      .post(consentPath)
      .auth(token(client, 'CLIENT'), { type: 'bearer' })
      .set('User-Agent', 'documents-test')
      .send({ accepted });
  }

  function revoke() {
    return request(app.getHttpServer())
      .delete(consentPath)
      .auth(token(client, 'CLIENT'), { type: 'bearer' });
  }

  it('requires explicit consent, hides other cases and advances the case date only after upload', async () => {
    await upload(outsider, 'CLIENT').expect(404);
    await upload(client, 'CLIENT').expect(403);
    await grant(false).expect(400);
    expect(
      (await prisma.case.findUniqueOrThrow({ where: { id: caseId } }))
        .lastUpdatedAt,
    ).toEqual(originalDate);
    const [first, second] = await Promise.all([
      grant().expect(200),
      grant().expect(200),
    ]);
    expect(second.body).toEqual(first.body);
    expect(
      await prisma.userConsent.findUnique({ where: { id: first.body.id } }),
    ).toMatchObject({
      userId: client,
      type: 'SPECIAL_DATA',
      textVersion: '1.0',
      userAgent: 'documents-test',
    });

    const { body } = await upload(client, 'CLIENT').expect(202);
    expect(body).toEqual({ id: expect.any(String), status: 'SCANNING' });
    expect(enqueueScan).toHaveBeenCalledWith(body.id);
    expect(
      await prisma.auditLog.findFirst({
        where: { action: 'DOCUMENT_UPLOADED', entityId: body.id, caseId },
      }),
    ).toMatchObject({ entityType: 'DOCUMENT', actorId: client });
    const record = await prisma.case.findUniqueOrThrow({
      where: { id: caseId },
    });
    expect(record.lastUpdatedAt.getTime()).toBeGreaterThan(
      originalDate.getTime(),
    );
    await metadata(body.id, lawyer, 'PRIVATE_LAWYER').expect(404);
    await processing.scan(body.id);
    await metadata(body.id, lawyer, 'PRIVATE_LAWYER')
      .expect(200)
      .expect(({ body: details }) => {
        expect(details.status).toBe('PENDING_REVIEW');
        expect(details).not.toHaveProperty('storageKey');
      });
  });

  it('validates actual multipart size and signature and rejects closed cases', async () => {
    await upload(lawyer, 'PRIVATE_LAWYER', Buffer.from('not a pdf')).expect(
      400,
    );
    await upload(
      lawyer,
      'PRIVATE_LAWYER',
      pdf,
      'document.pdf',
      'image/png',
    ).expect(400);
    const oversized = Buffer.alloc(MAX_DOCUMENT_BYTES + 1);
    pdf.copy(oversized);
    await upload(lawyer, 'PRIVATE_LAWYER', oversized).expect(413);
    expect(putObject).not.toHaveBeenCalled();
    await upload(
      lawyer,
      'PRIVATE_LAWYER',
      oversized.subarray(0, MAX_DOCUMENT_BYTES),
    ).expect(202);
    await prisma.case.update({
      where: { id: caseId },
      data: { status: 'COMPLETED' },
    });
    await upload(lawyer, 'PRIVATE_LAWYER').expect(409);
  });

  it('keeps an errored scan hidden, accepts a clean lawyer upload once, and removes infected objects', async () => {
    const { body: clean } = await upload(lawyer, 'PRIVATE_LAWYER').expect(202);
    clamavScan.mockRejectedValueOnce(new Error('scanner timed out'));
    await expect(processing.scan(clean.id)).rejects.toThrow('timed out');
    await metadata(clean.id, client, 'CLIENT').expect(404);
    await processing.scan(clean.id);
    await processing.scan(clean.id);
    expect(clamavScan).toHaveBeenCalledTimes(2);
    expect(
      (await metadata(clean.id, client, 'CLIENT').expect(200)).body.status,
    ).toBe('ACCEPTED');

    const { body: infected } = await upload(lawyer, 'PRIVATE_LAWYER').expect(
      202,
    );
    clamavScan.mockResolvedValueOnce('INFECTED');
    await processing.scan(infected.id);
    await processing.cleanup(infected.id);
    await processing.cleanup(infected.id);
    expect(deleteObject).toHaveBeenCalledTimes(1);
    await metadata(infected.id, client, 'CLIENT').expect(404);
    expect(
      (await metadata(infected.id, lawyer, 'PRIVATE_LAWYER').expect(200)).body
        .status,
    ).toBe('INFECTED');
  });

  it('hides revoked documents immediately and deletes them even after a new consent', async () => {
    const { body: first } = await grant().expect(200);
    const { body: document } = await upload(client, 'CLIENT').expect(202);
    await processing.scan(document.id);
    await revoke().expect(204);
    await revoke().expect(204);
    await metadata(document.id, client, 'CLIENT').expect(404);
    await metadata(document.id, lawyer, 'PRIVATE_LAWYER').expect(404);
    await upload(client, 'CLIENT').expect(403);
    const { body: second } = await grant().expect(200);
    expect(second.id).not.toBe(first.id);
    await upload(client, 'CLIENT').expect(202);
    await metadata(document.id, client, 'CLIENT').expect(404);
    deleteObject.mockRejectedValueOnce(new Error('storage unavailable'));
    await expect(processing.cleanup(document.id)).rejects.toThrow(
      'Could not delete',
    );
    await processing.cleanup(document.id);
    await processing.cleanup(document.id);
    expect(
      await prisma.document.findUnique({ where: { id: document.id } }),
    ).toBeNull();
    expect(objects.size).toBe(1);
  });

  it('rejects finalization when consent was revoked during the S3 write', async () => {
    await grant().expect(200);
    putObject.mockImplementationOnce(async (_bucket, key, content) => {
      await revoke().expect(204);
      objects.set(key, content);
    });
    await upload(client, 'CLIENT').expect(403);
    expect(
      (await prisma.case.findUniqueOrThrow({ where: { id: caseId } }))
        .lastUpdatedAt,
    ).toEqual(originalDate);
    const pending = await prisma.document.findFirstOrThrow({
      where: { caseId },
    });
    expect(pending.uploadConfirmedAt).toBeNull();
    expect(enqueueScan).not.toHaveBeenCalled();
    await prisma.document.update({
      where: { id: pending.id },
      data: { createdAt: new Date(Date.now() - DOCUMENT_ABANDONED_MS - 1000) },
    });
    await processing.cleanup(pending.id);
    expect(objects.size).toBe(0);
    expect(
      await prisma.document.findUnique({ where: { id: pending.id } }),
    ).toBeNull();
  });

  it('does not approve a scan whose consent was revoked during scanning', async () => {
    await grant().expect(200);
    const { body } = await upload(client, 'CLIENT').expect(202);
    clamavScan.mockImplementationOnce(async () => {
      await revoke().expect(204);
      return 'CLEAN';
    });
    await processing.scan(body.id);
    expect(
      (await prisma.document.findUniqueOrThrow({ where: { id: body.id } }))
        .status,
    ).toBe('SCANNING');
    await metadata(body.id, client, 'CLIENT').expect(404);
  });

  it('allows the firm owner and assigned firm lawyer without client consent', async () => {
    const [owner, otherOwner] = await Promise.all([user('FIRM'), user('FIRM')]);
    const firm = await prisma.firm.create({
      data: { ownerUserId: owner, name: 'Контора', unp: '175846392' },
    });
    const employee = await user('FIRM_LAWYER', firm.id);
    await prisma.case.update({
      where: { id: caseId },
      data: { firmId: firm.id, lawyerId: employee },
    });

    await upload(otherOwner, 'FIRM').expect(404);
    await upload(lawyer, 'PRIVATE_LAWYER').expect(404);
    for (const [actorId, role] of [
      [owner, 'FIRM'],
      [employee, 'FIRM_LAWYER'],
    ] as const) {
      const { body } = await upload(actorId, role).expect(202);
      await processing.scan(body.id);
      expect(
        (await metadata(body.id, client, 'CLIENT').expect(200)).body.status,
      ).toBe('ACCEPTED');
    }
  });

  it('recovers a committed upload after a failed enqueue through BullMQ and Redis', async () => {
    enqueueScan.mockRejectedValueOnce(new Error('Redis is unavailable'));
    const { body } = await upload(lawyer, 'PRIVATE_LAWYER').expect(202);
    await metadata(body.id, client, 'CLIENT').expect(404);
    await grant().expect(200);
    const { body: revoked } = await upload(client, 'CLIENT').expect(202);
    await revoke().expect(204);

    const redis = await new GenericContainer('redis:7-alpine')
      .withExposedPorts(6379)
      .start();
    const jobs = new DocumentJobs(
      prisma,
      processing,
      new ConfigService({
        REDIS_URL: `redis://${redis.getHost()}:${redis.getMappedPort(6379)}`,
      }),
    );
    try {
      jobs.onApplicationBootstrap();
      for (let attempt = 0; attempt < 50; attempt++) {
        await jobs.reconcile();
        const [document, revokedDocument] = await Promise.all([
          prisma.document.findUniqueOrThrow({ where: { id: body.id } }),
          prisma.document.findUnique({ where: { id: revoked.id } }),
        ]);
        if (document.status === 'ACCEPTED' && !revokedDocument) {
          expect(objects.size).toBe(1);
          return;
        }
        await delay(100);
      }
      throw new Error('The reconciler did not schedule the committed upload');
    } finally {
      await jobs.onModuleDestroy();
      await redis.stop();
    }
  }, 45_000);
});
