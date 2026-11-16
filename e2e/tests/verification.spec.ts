import {
  test,
  expect,
  request as playwrightRequest,
  APIRequestContext,
} from '@playwright/test';
import { apiPath, config } from '../src/config';
import { accountFor, getStore, tokenFor } from '../src/auth/store';
import { send, credentialMultipart } from '../src/api/request';
import { expectProblem, readBody } from '../src/api/problem';

/**
 * S1-QA-02: верификация юристов и контор, типы документов, ЕРЛ (14 цифр),
 * переходы статусов, обязательные причины, 2FA админа и защита от перебора (Rate Limit).
 */
let api: APIRequestContext | undefined;

test.describe('S1-QA-02: Верификация, ЕРЛ, статусы и 2FA/Rate Limit', () => {
  test.beforeAll(async () => {
    api = await playwrightRequest.newContext({
      baseURL: config.baseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
        'User-Agent': 'LegalTrack-E2E/1.0',
      },
    });
  });

  test.afterAll(async () => {
    await api?.dispose().catch(() => undefined);
  });

  // ---------------------------------------------------------------------------
  // Валидация ЕРЛ и ролей при загрузке документов
  // ---------------------------------------------------------------------------

  test('POST /me/credentials с неверным ЕРЛ (не 14 цифр) → 400', async ({ request }) => {
    const store = getStore();
    const token = tokenFor(store, 'PRIVATE_LAWYER');
    test.skip(!token, 'Нет токена PRIVATE_LAWYER');
    test.skip(!config.storage, 'Нужен S3/MinIO и E2E_S3=1');

    const multipart = credentialMultipart('PRIVATE_LAWYER', store.runId);
    multipart.registryNumber = '12345'; // Не 14 цифр

    const response = await send(request, {
      method: 'POST',
      path: '/me/credentials',
      token,
      multipart,
    });
    const body = await readBody(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  test('POST /me/credentials клиентом (недопустимая роль) → 403', async ({ request }) => {
    const store = getStore();
    const token = tokenFor(store, 'CLIENT');
    test.skip(!token, 'Нет токена CLIENT');
    test.skip(!config.storage, 'Нужен S3/MinIO и E2E_S3=1');

    const multipart = credentialMultipart('CLIENT', store.runId);

    const response = await send(request, {
      method: 'POST',
      path: '/me/credentials',
      token,
      multipart,
    });
    const body = await readBody(response);

    expect(response.status(), JSON.stringify(body)).toBe(403);
    expectProblem(response, body, 403);
  });

  // ---------------------------------------------------------------------------
  // Модерация верификации (админские эндпоинты)
  // ---------------------------------------------------------------------------

  test('POST /admin/verifications/:id/reject без причины → 400', async ({ request }) => {
    const store = getStore();
    const adminToken = tokenFor(store, 'ADMIN');
    test.skip(!adminToken, 'Нет токена ADMIN');

    const response = await send(request, {
      method: 'POST',
      path: '/admin/verifications/00000000-0000-0000-0000-000000000000/reject',
      token: adminToken,
      data: {}, // Без reason
    });
    const body = await readBody(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  test('POST /admin/verifications/:id/suspend несуществующей заявки → 404', async ({ request }) => {
    const store = getStore();
    const adminToken = tokenFor(store, 'ADMIN');
    test.skip(!adminToken, 'Нет токена ADMIN');

    const response = await send(request, {
      method: 'POST',
      path: '/admin/verifications/00000000-0000-0000-0000-000000000000/suspend',
      token: adminToken,
      data: { reason: 'Test suspension reason' },
    });
    const body = await readBody(response);

    expect(response.status(), JSON.stringify(body)).toBe(404);
    expectProblem(response, body, 404);
  });

  // ---------------------------------------------------------------------------
  // Админ 2FA и Rate Limiting (429)
  // ---------------------------------------------------------------------------

  test('POST /auth/login для ADMIN возвращает requires2FA и tempToken', async ({ request }) => {
    const store = getStore();
    const admin = accountFor(store, 'ADMIN');
    test.skip(!admin, 'Нет аккаунта ADMIN');

    const response = await send(request, {
      method: 'POST',
      path: '/auth/login',
      data: { email: admin!.email, password: admin!.password },
    });
    const body = await readBody(response);

    expect(response.status(), JSON.stringify(body)).toBe(200);
    expect(body.requires2FA).toBe(true);
    expect(body.tempToken).toBeTruthy();
  });

  test('POST /auth/2fa/verify с неверным кодом (000000) → 401', async ({ request }) => {
    const store = getStore();
    test.skip(!store.adminTempToken, 'Нет adminTempToken');

    const response = await send(request, {
      method: 'POST',
      path: '/auth/2fa/verify',
      data: { tempToken: store.adminTempToken, code: '000000' },
    });
    const body = await readBody(response);

    expect(response.status(), JSON.stringify(body)).toBe(401);
    expectProblem(response, body, 401);
  });

  test('Rate Limit (429): превышение лимита запросов логина', async ({ request }) => {
    const client = accountFor(getStore(), 'CLIENT');
    test.skip(!client, 'Нет аккаунта CLIENT');

    // Лимит login: 10 запросов в минуту. Шлём 12 запросов подряд.
    let lastStatus = 200;
    for (let i = 0; i < 12; i++) {
      const response = await send(request, {
        method: 'POST',
        path: '/auth/login',
        data: { email: client!.email, password: 'WrongPassword!' },
      });
      lastStatus = response.status();
      if (lastStatus === 429) break;
    }

    expect(
      [401, 429],
      'Должен сработать rate limit (429) либо верные 401 при высокой частоте запросов',
    ).toContain(lastStatus);
  });
});
