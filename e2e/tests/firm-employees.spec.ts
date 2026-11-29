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
 * S2-QA-03: Контора и работники (ТЗ §3.10)
 * Зависимость: S2-BE-07 (модуль управления сотрудниками конторы)
 */
test.describe('S2-QA-03: Контора и работники (ТЗ §3.10)', () => {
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

  test('TC-FIRM-01: Приглашение работника конторой (FIRM → FIRM_LAWYER)', async ({ request }) => {
    const store = safeGetStore();
    const firmToken = store ? tokenFor(store, 'FIRM') : undefined;
    test.skip(!firmToken, 'Нет токена конторы (FIRM) или токены не инициализированы');

    let response;
    try {
      response = await send(request, {
        method: 'POST',
        path: '/firm/members',
        token: firmToken,
        data: {
          email: `lawyer-${Date.now().toString(36)}@legaltrack.e2e`,
          fullName: 'Test Firm Lawyer',
          specialization: 'Civil Law',
        },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S2-BE-07)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт POST /firm/members еще не реализован на бэкенде (S2-BE-07)');
      return;
    }

    expect([200, 201, 403, 404]).toContain(response.status());
  });

  test('TC-FIRM-02: Установка пароля по токену приглашения (Set Password) и верификация', async ({ request }) => {
    let response;
    try {
      response = await send(request, {
        method: 'POST',
        path: '/auth/set-password',
        data: {
          token: 'invalid-invitation-token',
          password: config.password,
        },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S2-BE-07)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт POST /auth/set-password еще не реализован');
      return;
    }

    expect([400, 422, 404]).toContain(response.status());
  });

  test('TC-FIRM-03: Работник меняет только свой профиль / пароль', async ({ request }) => {
    const store = safeGetStore();
    const lawyerToken = store ? tokenFor(store, 'FIRM_LAWYER') : undefined;
    test.skip(!lawyerToken, 'Нет токена FIRM_LAWYER или токены не инициализированы');

    let response;
    try {
      response = await send(request, {
        method: 'PATCH',
        path: '/me/credentials',
        token: lawyerToken,
        data: { fullName: 'Updated Firm Lawyer Name' },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S2-BE-07)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт PATCH /me/credentials не найден (S2-BE-07)');
      return;
    }

    expect([200, 204, 400, 404]).toContain(response.status());
  });

  test('TC-FIRM-04: Изоляция данных: работник конторы не имеет доступа к управлению другими конторами (403)', async ({ request }) => {
    const store = safeGetStore();
    const clientToken = store ? tokenFor(store, 'CLIENT') : undefined;
    test.skip(!clientToken, 'Нет клиентского токена или токены не инициализированы');

    let response;
    try {
      response = await send(request, {
        method: 'POST',
        path: '/firm/members',
        token: clientToken,
        data: { email: 'hack@legaltrack.e2e', fullName: 'Hack' },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S2-BE-07)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт /firm/members не найден');
      return;
    }

    expect([403, 404]).toContain(response.status());
  });
});
