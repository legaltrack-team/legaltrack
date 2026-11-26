// path: backend/test/cases-filter.e2e-spec.ts

// !!! Важно: устанавливаем JWT_ACCESS_SECRET до загрузки модулей
// AuthModule читает process.env.JWT_ACCESS_SECRET напрямую при JwtModule.register()
process.env.JWT_ACCESS_SECRET = 'test-access-secret-256bit-key!!!!';

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/database/prisma.service';
import { ThrottlerGuard } from '@nestjs/throttler';
import { v7 as uuidv7 } from 'uuid';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';

/**
 * Генерирует настоящий JWT токен (совместимый с jsonwebtoken.verify)
 * без установки пакета jsonwebtoken.
 * Формат: base64url(header).base64url(payload).HMAC-SHA256
 */
function createTestJwt(sub: string, role: string): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub, role, iat: Math.floor(Date.now() / 1000) })).toString('base64url');
  const signature = crypto
    .createHmac('sha256', process.env.JWT_ACCESS_SECRET!)
    .update(`${header}.${payload}`)
    .digest('base64url');
  return `${header}.${payload}.${signature}`;
}


/**
 * Хелпер: создать юриста (PRIVATE_LAWYER) с APPROVED верификацией
 */
async function createApprovedLawyer(prisma: PrismaService, idx: number) {
  const email = `lawyer-filter-${idx}@test.local`;
  const userId = uuidv7();
  const passwordHash = await argon2.hash('test1234');

  await prisma.user.create({
    data: {
      id: userId,
      email,
      passwordHash,
      fullName: `Юрист Фильтр ${idx}`,
      role: 'PRIVATE_LAWYER',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      lawyerProfile: {
        create: {
          verificationStatus: 'APPROVED',
          description: 'Тестовый юрист',
          practiceSince: 2020,
        },
      },
    },
  });

  return { userId, email };
}

/**
 * Хелпер: создать клиента
 */
async function createClient(prisma: PrismaService, idx: number) {
  const email = `client-filter-${idx}@test.local`;
  const userId = uuidv7();
  const passwordHash = await argon2.hash('test1234');

  await prisma.user.create({
    data: {
      id: userId,
      email,
      passwordHash,
      fullName: `Клиент Фильтр ${idx}`,
      role: 'CLIENT',
      status: 'ACTIVE',
      emailVerifiedAt: new Date(),
      clientCode: `K-TEST-${idx}`,
    },
  });

  return { userId, email };
}

/**
 * Хелпер: создать дело и этап
 */
async function createCase(
  prisma: PrismaService,
  overrides: {
    lawyerId: string;
    clientId: string;
    caseTypeId: string;
    templateId: string;
    title: string;
    status?: string;
    staleDays?: number;
  },
) {
  const now = new Date();
  const lastUpdatedAt = overrides.staleDays
    ? new Date(now.getTime() - overrides.staleDays * 24 * 60 * 60 * 1000)
    : now;

  const caseId = uuidv7();
  const caseNum = `LT-${now.getFullYear()}-${String(
    Math.floor(Math.random() * 999999),
  ).padStart(6, '0')}`;

  await prisma.case.create({
    data: {
      id: caseId,
      number: caseNum,
      caseTypeId: overrides.caseTypeId,
      templateId: overrides.templateId,
      title: overrides.title,
      status: (overrides.status as any) ?? 'IN_PROGRESS',
      clientId: overrides.clientId,
      clientLinkStatus: 'CONFIRMED',
      lawyerId: overrides.lawyerId,
      openedAt: now,
      lastUpdatedAt,
      stages: {
        create: [
          {
            order: 1,
            title: 'Этап 1',
            clientNote: 'Пояснение этапа 1',
            status: 'ACTIVE',
          },
        ],
      },
    },
  });

  return { id: caseId, number: caseNum };
}

describe('Cases фильтры и поиск (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let jwtService: JwtService;
  let caseTypeId: string;
  let templateId: string;
  let lawyer1: { userId: string; email: string };
  let lawyer2: { userId: string; email: string };
  let client1: { userId: string; email: string };
  let client2: { userId: string; email: string };
  let lawyer1Token: string;
  let lawyer2Token: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      // Override: ThrottlerGuard — пропускает все запросы (без Redis)
      .overrideProvider(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);

    // Получаем существующие типы дел и шаблоны (из seed)
    const ct = await prisma.caseType.findFirst({
      where: { code: 'INHERITANCE_ACCEPTANCE' },
    });
    if (!ct) {
      throw new Error(
        'Типы дел не засидированы. Выполните prisma db seed',
      );
    }
    caseTypeId = ct.id;

    const tmpl = await prisma.processTemplate.findFirst({
      where: { caseTypeId, authorType: 'SYSTEM' },
    });
    if (!tmpl) {
      throw new Error('Шаблоны не засидированы');
    }
    templateId = tmpl.id;

    // Создаём тестовых пользователей и дела
    lawyer1 = await createApprovedLawyer(prisma, 1);
    lawyer2 = await createApprovedLawyer(prisma, 2);
    client1 = await createClient(prisma, 1);
    client2 = await createClient(prisma, 2);

    await createCase(prisma, {
      lawyerId: lawyer1.userId,
      clientId: client1.userId,
      caseTypeId,
      templateId,
      title: 'Наследство Иванова — активное',
      status: 'IN_PROGRESS',
    });

    await createCase(prisma, {
      lawyerId: lawyer1.userId,
      clientId: client1.userId,
      caseTypeId,
      templateId,
      title: 'Наследство Петрова — завершённое',
      status: 'COMPLETED',
    });

    await createCase(prisma, {
      lawyerId: lawyer1.userId,
      clientId: client2.userId,
      caseTypeId,
      templateId,
      title: 'Дело клиента 2 — активное',
      status: 'IN_PROGRESS',
    });

    await createCase(prisma, {
      lawyerId: lawyer2.userId,
      clientId: client1.userId,
      caseTypeId,
      templateId,
      title: 'Дело другого юриста',
      status: 'IN_PROGRESS',
    });

    await createCase(prisma, {
      lawyerId: lawyer1.userId,
      clientId: client1.userId,
      caseTypeId,
      templateId,
      title: 'Старое дело без обновлений',
      status: 'IN_PROGRESS',
      staleDays: 20,
    });

    // Генерируем настоящие JWT токены с HMAC-подписью
    lawyer1Token = createTestJwt(lawyer1.userId, 'PRIVATE_LAWYER');
    lawyer2Token = createTestJwt(lawyer2.userId, 'PRIVATE_LAWYER');
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('GET /api/v1/cases (фильтры)', () => {
    it('должен вернуть только активные дела (IN_PROGRESS, WAITING, SUSPENDED, DRAFT)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer1Token}`)
        .query({ scope: 'active' })
        .expect(200);

      expect(res.body.items).toBeDefined();
      expect(Array.isArray(res.body.items)).toBe(true);
      expect(res.body.meta).toBeDefined();
      expect(res.body.meta.total).toBeGreaterThan(0);

      for (const item of res.body.items) {
        expect(
          ['DRAFT', 'IN_PROGRESS', 'WAITING', 'SUSPENDED'],
        ).toContain(item.status);
      }
    });

    it('должен вернуть архивные дела (COMPLETED, CANCELLED)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer1Token}`)
        .query({ scope: 'archived' })
        .expect(200);

      expect(res.body.items).toBeDefined();
      for (const item of res.body.items) {
        expect(['COMPLETED', 'CANCELLED']).toContain(item.status);
      }
    });

    it('должен фильтровать по статусу через query-параметр status', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer1Token}`)
        .query({ status: 'COMPLETED' })
        .expect(200);

      expect(res.body.items).toBeDefined();
      for (const item of res.body.items) {
        expect(item.status).toBe('COMPLETED');
      }
    });

    it('должен фильтровать staleOnly — дела без обновлений > 14 дней', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer1Token}`)
        .query({ staleOnly: true })
        .expect(200);

      expect(res.body.items).toBeDefined();
      if (res.body.items.length > 0) {
        const fourteenDaysAgo =
          Date.now() - 14 * 24 * 60 * 60 * 1000;
        for (const item of res.body.items) {
          expect(new Date(item.updatedAt).getTime()).toBeLessThan(
            fourteenDaysAgo,
          );
        }
      }
    });

    it('должен искать по номеру дела (q)', async () => {
      const listRes = await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer1Token}`)
        .expect(200);

      const caseNumber = listRes.body.items[0]?.number;
      if (!caseNumber) return;

      const res = await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer1Token}`)
        .query({ q: caseNumber })
        .expect(200);

      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
      expect(
        res.body.items.some((i: any) => i.number === caseNumber),
      ).toBe(true);
    });

    it('должен искать по названию дела (q)', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer1Token}`)
        .query({ q: 'Наследство' })
        .expect(200);

      expect(res.body.items.length).toBeGreaterThanOrEqual(1);
      for (const item of res.body.items) {
        expect(item.title).toContain('Наследство');
      }
    });

    it('должен поддерживать пагинацию', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer1Token}`)
        .query({ page: 1, limit: 2 })
        .expect(200);

      expect(res.body.items.length).toBeLessThanOrEqual(2);
      expect(res.body.meta.page).toBe(1);
      expect(res.body.meta.limit).toBe(2);
      expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
      expect(res.body.meta.totalPages).toBeGreaterThanOrEqual(1);
    });

    it('должен разделять дела по юристам: lawyer2 видит только свои дела', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer2Token}`)
        .query({ scope: 'active' })
        .expect(200);

      expect(res.body.items.length).toBe(1);
      expect(res.body.items[0].title).toBe('Дело другого юриста');
    });
  });

  describe('GET /api/v1/cases (пагинация лимиты)', () => {
    it('должен отклонять limit > 100', async () => {
      await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer1Token}`)
        .query({ limit: 200 })
        .expect(400);
    });

    it('должен возвращать meta с корректными данными', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/cases')
        .set('Authorization', `Bearer ${lawyer1Token}`)
        .query({ page: 1, limit: 10 })
        .expect(200);

      expect(res.body.meta).toEqual({
        page: 1,
        limit: 10,
        total: expect.any(Number),
        totalPages: expect.any(Number),
      });
      expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
      expect(res.body.meta.totalPages).toBeGreaterThanOrEqual(1);
    });
  });
});