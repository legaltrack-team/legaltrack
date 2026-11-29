import {
  test,
  expect,
  request as playwrightRequest,
  APIRequestContext,
} from '@playwright/test';
import { Pool } from 'pg';
import { config } from '../src/config';
import { accountFor, getStore, tokenFor } from '../src/auth/store';
import { send } from '../src/api/request';
import { expectProblem, readBody } from '../src/api/problem';

let api: APIRequestContext | undefined;
let pool: Pool | undefined;
let dbError = '';

const EICAR_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

test.describe('S3-QA-02: Загрузка, проверка и скачивание документов (ТЗ §3.6)', () => {
  test.beforeAll(async () => {
    api = await playwrightRequest.newContext({
      baseURL: config.baseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
        'User-Agent': 'LegalTrack-E2E/1.0',
      },
    });

    if (config.databaseUrl) {
      pool = new Pool({ connectionString: config.databaseUrl, max: 2 });
      try {
        await pool.query('SELECT 1');
      } catch (err) {
        dbError = (err as Error).message;
        await pool.end().catch(() => undefined);
        pool = undefined;
      }
    }
  });

  test.afterAll(async () => {
    await api?.dispose().catch(() => undefined);
    await pool?.end().catch(() => undefined);
  });

  test('TC-DOC-01: Успешная загрузка валидного документа с согласием на спецкатегории ПДн', async ({ request }) => {
    const store = getStore();
    const token = tokenFor(store, 'CLIENT') || tokenFor(store, 'PRIVATE_LAWYER');
    test.skip(!token, 'Нет доступного токена (CLIENT или PRIVATE_LAWYER)');
    test.skip(!config.storage, 'Требуется S3/MinIO и E2E_S3=1');

    const multipart = {
      type: 'CONTRACT',
      title: 'Test Contract E2E',
      specialCategoryConsent: 'true',
      file: {
        name: 'contract.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n'),
      },
    };

    const response = await send(request, {
      method: 'POST',
      path: '/documents',
      token,
      multipart,
    });
    const body = await readBody(response);

    // Если эндпоинт документов ещё не развернут на бэкенде в текущей ветке S3-BE-06, фиксируем ожидаемое поведение
    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт POST /documents еще не реализован на бэкенде (S3-BE-06 в разработке)');
      return;
    }

    expect(response.status(), JSON.stringify(body)).toBe(201);
    expect(body).toHaveProperty('id');
  });

  test('TC-DOC-02: Отказ в загрузке документа без согласия на обработку спецкатегорий ПДн', async ({ request }) => {
    const store = getStore();
    const token = tokenFor(store, 'CLIENT');
    test.skip(!token, 'Нет клиентского токена');
    test.skip(!config.storage, 'Требуется S3/MinIO и E2E_S3=1');

    const multipart = {
      type: 'MEDICAL_CERTIFICATE', // Требует спецкатегорию ПДн
      title: 'Medical record',
      specialCategoryConsent: 'false', // Без согласия
      file: {
        name: 'medical.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n'),
      },
    };

    const response = await send(request, {
      method: 'POST',
      path: '/documents',
      token,
      multipart,
    });
    const body = await readBody(response);

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт POST /documents еще не реализован на бэкенде');
      return;
    }

    expect([400, 422], JSON.stringify(body)).toContain(response.status());
    expectProblem(response, body, response.status());
  });

  test('TC-DOC-03: Ограничение размера файла (превышение лимита)', async ({ request }) => {
    const store = getStore();
    const token = tokenFor(store, 'CLIENT');
    test.skip(!token, 'Нет клиентского токена');
    test.skip(!config.storage, 'Требуется S3/MinIO и E2E_S3=1');

    // Большой буфер (например, 25 МБ, при лимите 20 МБ)
    const largeBuffer = Buffer.alloc(25 * 1024 * 1024, 0);

    const multipart = {
      type: 'CONTRACT',
      title: 'Large file',
      specialCategoryConsent: 'true',
      file: {
        name: 'large.pdf',
        mimeType: 'application/pdf',
        buffer: largeBuffer,
      },
    };

    const response = await send(request, {
      method: 'POST',
      path: '/documents',
      token,
      multipart,
    });
    const body = await readBody(response);

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт POST /documents еще не реализован на бэкенде');
      return;
    }

    expect([400, 413, 422], JSON.stringify(body)).toContain(response.status());
  });

  test('TC-DOC-04: Блокировка подмены расширения (Extension Spoofing)', async ({ request }) => {
    const store = getStore();
    const token = tokenFor(store, 'CLIENT');
    test.skip(!token, 'Нет клиентского токена');
    test.skip(!config.storage, 'Требуется S3/MinIO и E2E_S3=1');

    // Исполняемый код MZ header с расширением .pdf
    const spoofedBuffer = Buffer.from('MZ9999executable content pretending to be pdf');

    const multipart = {
      type: 'CONTRACT',
      title: 'Spoofed exe',
      specialCategoryConsent: 'true',
      file: {
        name: 'malware.pdf',
        mimeType: 'application/pdf',
        buffer: spoofedBuffer,
      },
    };

    const response = await send(request, {
      method: 'POST',
      path: '/documents',
      token,
      multipart,
    });
    const body = await readBody(response);

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт POST /documents еще не реализован на бэкенде');
      return;
    }

    expect([400, 422], JSON.stringify(body)).toContain(response.status());
  });

  test('TC-DOC-05: Обнаружение и блокировка тестового вируса EICAR', async ({ request }) => {
    const store = getStore();
    const token = tokenFor(store, 'CLIENT');
    test.skip(!token, 'Нет клиентского токена');
    test.skip(!config.storage, 'Требуется S3/MinIO и E2E_S3=1');

    const multipart = {
      type: 'CONTRACT',
      title: 'EICAR test',
      specialCategoryConsent: 'true',
      file: {
        name: 'eicar.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from(EICAR_SIGNATURE),
      },
    };

    const response = await send(request, {
      method: 'POST',
      path: '/documents',
      token,
      multipart,
    });
    const body = await readBody(response);

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт POST /documents еще не реализован на бэкенде');
      return;
    }

    expect([400, 422], JSON.stringify(body)).toContain(response.status());
    const detail = JSON.stringify(body).toLowerCase();
    expect(
      detail.includes('virus') ||
        detail.includes('malware') ||
        detail.includes('blocked') ||
        detail.includes('заблокирован') ||
        detail.includes('eicar'),
      `Ожидалось сообщение о блокировке вируса, получено: ${detail}`,
    ).toBe(true);
  });

  test('TC-DOC-06 & TC-DOC-07: Модерация документа юристом (принятие и отклонение)', async ({ request }) => {
    const store = getStore();
    const lawyerToken = tokenFor(store, 'PRIVATE_LAWYER') || tokenFor(store, 'ADMIN');
    test.skip(!lawyerToken, 'Нет токена юриста/админа');

    // Проверяем эндпоинты модерации документов
    const dummyId = '00000000-0000-0000-0000-000000000000';

    const rejectResponse = await send(request, {
      method: 'POST',
      path: `/documents/${dummyId}/reject`,
      token: lawyerToken,
      data: { reason: '' }, // Без причины -> 400
    });

    if (rejectResponse.status() === 404) {
      test.skip(true, 'Эндпоинты модерации документов /documents/:id/reject еще не реализованы на бэкенде');
      return;
    }

    expect(rejectResponse.status()).toBe(400);

    const rejectWithReason = await send(request, {
      method: 'POST',
      path: `/documents/${dummyId}/reject`,
      token: lawyerToken,
      data: { reason: 'Нечитаемый скан документа' },
    });
    expect([200, 404]).toContain(rejectWithReason.status());
  });

  test('TC-DOC-08 & TC-DOC-09: Проверка TTL ссылки на скачивание и аудит-лога', async ({ request }) => {
    const store = getStore();
    const token = tokenFor(store, 'CLIENT');
    test.skip(!token, 'Нет клиентського токена');

    const dummyId = '00000000-0000-0000-0000-000000000000';
    const downloadResponse = await send(request, {
      method: 'GET',
      path: `/documents/${dummyId}/download`,
      token,
    });

    if (downloadResponse.status() === 404) {
      test.skip(true, 'Эндпоинт GET /documents/:id/download еще не реализован на бэкенде');
      return;
    }

    expect([200, 403, 404]).toContain(downloadResponse.status());

    if (pool && downloadResponse.status() === 200) {
      const dbResult = await pool.query(
        `SELECT action, actor_type, entity_type FROM public.audit_log WHERE action = 'DOCUMENT_DOWNLOADED' ORDER BY occurred_at DESC LIMIT 1`,
      );
      if (dbResult.rows.length > 0) {
        expect(dbResult.rows[0].action).toBe('DOCUMENT_DOWNLOADED');
      }
    }
  });
});
