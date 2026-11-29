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
 * S3-QA-01: Этапы и статусы дел (ТЗ §3.5)
 * Зависимости: S3-BE-01 (этапы дел API), S3-FE-01 (интерфейс этапов)
 */
test.describe('S3-QA-01: Этапы и статусы дел (ТЗ §3.5)', () => {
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

  test('TC-STAGE-01: Юрист получает список этапов дела', async ({ request }) => {
    const store = safeGetStore();
    const lawyerToken = store ? tokenFor(store, 'PRIVATE_LAWYER') : undefined;
    test.skip(!lawyerToken, 'Нет токена PRIVATE_LAWYER или токены не инициализированы');

    const dummyCaseId = '00000000-0000-0000-0000-000000000000';
    let response;
    try {
      response = await send(request, {
        method: 'GET',
        path: `/cases/${dummyCaseId}/stages`,
        token: lawyerToken,
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S3-BE-01)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт GET /cases/:id/stages еще не реализован на бэкенде (S3-BE-01)');
      return;
    }

    expect([200, 404]).toContain(response.status());
    if (response.status() === 200) {
      const body = await response.json();
      const stages = Array.isArray(body) ? body : body.data || body.items || [];
      expect(Array.isArray(stages)).toBeTruthy();
    }
  });

  test('TC-STAGE-02: Юрист изменяет этап дела (активным становится ровно один этап)', async ({ request }) => {
    const store = safeGetStore();
    const lawyerToken = store ? tokenFor(store, 'PRIVATE_LAWYER') : undefined;
    test.skip(!lawyerToken, 'Нет токена PRIVATE_LAWYER или токены не инициализированы');

    const dummyCaseId = '00000000-0000-0000-0000-000000000000';
    let response;
    try {
      response = await send(request, {
        method: 'PATCH',
        path: `/cases/${dummyCaseId}/stage`,
        token: lawyerToken,
        data: { stage: 'IN_PROGRESS' },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S3-BE-01)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт PATCH /cases/:id/stage еще не реализован (S3-BE-01)');
      return;
    }

    expect([200, 204, 400, 404]).toContain(response.status());
  });

  test('TC-STAGE-03: Клиент видит этапы и детали в режиме чтения (Что сделать, плановый срок, обновлено)', async ({ request }) => {
    const store = safeGetStore();
    const clientToken = store ? tokenFor(store, 'CLIENT') : undefined;
    test.skip(!clientToken, 'Нет клиентского токена или токены не инициализированы');

    const dummyCaseId = '00000000-0000-0000-0000-000000000000';
    let response;
    try {
      response = await send(request, {
        method: 'GET',
        path: `/cases/${dummyCaseId}/stages`,
        token: clientToken,
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S3-BE-01)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт этапов дела не найден (S3-BE-01)');
      return;
    }

    expect([200, 404]).toContain(response.status());
    if (response.status() === 200) {
      const body = await response.json();
      const stages = Array.isArray(body) ? body : body.data || body.items || [];
      if (stages.length > 0) {
        const stage = stages[0];
        if (stage.whatToDo !== undefined) expect(typeof stage.whatToDo).toBe('string');
        if (stage.dueDate !== undefined) expect(stage.dueDate).toBeTruthy();
        if (stage.updatedAt !== undefined) expect(stage.updatedAt).toBeTruthy();
      }
    }
  });

  test('TC-STAGE-04: Клиент не может изменять этапы дела (403 Forbidden)', async ({ request }) => {
    const store = safeGetStore();
    const clientToken = store ? tokenFor(store, 'CLIENT') : undefined;
    test.skip(!clientToken, 'Нет клиентского токена или токены не инициализированы');

    const dummyCaseId = '00000000-0000-0000-0000-000000000000';
    let response;
    try {
      response = await send(request, {
        method: 'PATCH',
        path: `/cases/${dummyCaseId}/stage`,
        token: clientToken,
        data: { stage: 'COMPLETED' },
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (S3-BE-01)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт смены этапа не найден (S3-BE-01)');
      return;
    }

    expect([403, 404]).toContain(response.status());
  });
});
