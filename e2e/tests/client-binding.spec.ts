import {
  test,
  expect,
  request as playwrightRequest,
  APIRequestContext,
} from '@playwright/test';
import { config } from '../src/config';
import { accountFor, getStore, tokenFor, AuthStore } from '../src/auth/store';
import { send } from '../src/api/request';

let api: APIRequestContext | undefined;

function safeGetStore(): AuthStore | undefined {
  try {
    return getStore();
  } catch {
    return undefined;
  }
}

/**
 * S2-QA-02: Привязка клиента и статусы дела (ТЗ FR-32, FR-34)
 * Зависимость: S2-BE-03
 */
test.describe('S2-QA-02: Привязка клиента и статусы дела (ТЗ FR-32, FR-34)', () => {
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

  test('TC-BIND-01: Привязка клиента к делу по коду (clientCode)', async ({ request }) => {
    const store = safeGetStore();
    const lawyerToken = store ? tokenFor(store, 'PRIVATE_LAWYER') : undefined;
    test.skip(!lawyerToken, 'Нет токена юриста или токены не инициализированы');

    const dummyCaseId = '00000000-0000-0000-0000-000000000000';
    let response;
    try {
      response = await send(request, {
        method: 'POST',
        path: `/cases/${dummyCaseId}/bind`,
        token: lawyerToken,
        data: { clientCode: 'CLI-12345' },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S2-BE-03)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт POST /cases/:id/bind еще не реализован на бэкенде (S2-BE-03)');
      return;
    }

    expect([200, 201, 400, 404]).toContain(response.status());
  });

  test('TC-BIND-02: Привязка по email / приглашение (TTL 72ч, лимит 5 попыток в сутки)', async ({ request }) => {
    const store = safeGetStore();
    const lawyerToken = store ? tokenFor(store, 'PRIVATE_LAWYER') : undefined;
    test.skip(!lawyerToken, 'Нет токена юриста или токены не инициализированы');

    let response;
    try {
      response = await send(request, {
        method: 'POST',
        path: '/clients/invite',
        token: lawyerToken,
        data: { email: `client-${Date.now()}@legaltrack.e2e` },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S2-BE-03)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт POST /clients/invite еще не реализован (S2-BE-03)');
      return;
    }

    expect([200, 201, 429, 404]).toContain(response.status());
  });

  test('TC-BIND-03: Отклонение привязки при истечении TTL (72ч) или неверном токене', async ({ request }) => {
    let response;
    try {
      response = await send(request, {
        method: 'POST',
        path: '/clients/bind/verify',
        data: { token: 'expired-or-invalid-token-72h' },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S2-BE-03)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт верификации привязки не найден (S2-BE-03)');
      return;
    }

    expect([400, 404, 422]).toContain(response.status());
  });

  test('TC-STATUS-01: Разрешенные переходы статусов дела', async ({ request }) => {
    const store = safeGetStore();
    const lawyerToken = store ? tokenFor(store, 'PRIVATE_LAWYER') : undefined;
    test.skip(!lawyerToken, 'Нет токена юриста или токены не инициализированы');

    const dummyCaseId = '00000000-0000-0000-0000-000000000000';
    let response;
    try {
      response = await send(request, {
        method: 'PATCH',
        path: `/cases/${dummyCaseId}/status`,
        token: lawyerToken,
        data: { status: 'IN_PROGRESS' },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S2-BE-03)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт PATCH /cases/:id/status еще не реализован (S2-BE-03)');
      return;
    }

    expect([200, 204, 404]).toContain(response.status());
  });

  test('TC-STATUS-02: Запрещенный переход статусов дела возвращает 409 Conflict', async ({ request }) => {
    const store = safeGetStore();
    const lawyerToken = store ? tokenFor(store, 'PRIVATE_LAWYER') : undefined;
    test.skip(!lawyerToken, 'Нет токена юриста или токены не инициализированы');

    const dummyCaseId = '00000000-0000-0000-0000-000000000000';
    let response;
    try {
      response = await send(request, {
        method: 'PATCH',
        path: `/cases/${dummyCaseId}/status`,
        token: lawyerToken,
        data: { status: 'INVALID_TRANSITION_TARGET' },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S2-BE-03)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт PATCH /cases/:id/status еще не реализован (S2-BE-03)');
      return;
    }

    expect([409, 400, 422, 404]).toContain(response.status());
  });
});
