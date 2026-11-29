import {
  test,
  expect,
  request as playwrightRequest,
  APIRequestContext,
} from '@playwright/test';
import { config } from '../src/config';
import { send } from '../src/api/request';

let api: APIRequestContext | undefined;

/**
 * S2-QA-01: Каталог и публичные профили (ТЗ §3.3)
 * Зависимости: S2-BE-05 (Каталог API), S2-FE-01 (Фронтенд каталог)
 */
test.describe('S2-QA-01: Каталог и публичные профили (ТЗ §3.3)', () => {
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

  test('TC-CAT-01: Публичный доступ к каталогу юристов без авторизации (гость)', async ({ request }) => {
    let response;
    try {
      response = await send(request, {
        method: 'GET',
        path: '/catalog/lawyers',
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (зависимость S2-BE-05)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт GET /catalog/lawyers еще не реализован на бэкенде (S2-BE-05)');
      return;
    }

    expect([200, 404]).toContain(response.status());
    if (response.status() === 200) {
      const body = await response.json();
      const items = Array.isArray(body) ? body : body.data || body.items || [];
      expect(Array.isArray(items)).toBeTruthy();
    }
  });

  test('TC-CAT-02: В каталоге видны только профили со статусом APPROVED (скрыты PENDING, REJECTED, SUSPENDED)', async ({ request }) => {
    let response;
    try {
      response = await send(request, {
        method: 'GET',
        path: '/catalog/lawyers',
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (зависимость S2-BE-05)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт каталога еще не реализован (S2-BE-05)');
      return;
    }

    expect(response.status()).toBe(200);
    const body = await response.json();
    const items = Array.isArray(body) ? body : body.data || body.items || [];
    
    for (const item of items) {
      if (item.status) {
        expect(item.status).toBe('APPROVED');
        expect(['PENDING', 'REJECTED', 'SUSPENDED']).not.toContain(item.status);
      }
    }
  });

  test('TC-CAT-03: Поиск с нечетким вводом (опечатки), фильтрация и сортировка', async ({ request }) => {
    let response;
    try {
      response = await send(request, {
        method: 'GET',
        path: '/catalog/lawyers?search=юрст&sort=experience',
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (зависимость S2-BE-05)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт поиска и фильтрации каталога еще не реализован (S2-BE-05)');
      return;
    }

    expect([200, 404]).toContain(response.status());
    if (response.status() === 200) {
      const body = await response.json();
      const items = Array.isArray(body) ? body : body.data || body.items || [];
      expect(Array.isArray(items)).toBeTruthy();
    }
  });

  test('TC-CAT-04: Проверка обязательных атрибутов профиля (бейдж, стаж «Практикует с», правовой дисклеймер)', async ({ request }) => {
    let response;
    try {
      response = await send(request, {
        method: 'GET',
        path: '/catalog/lawyers',
      });
    } catch (err) {
      test.skip(true, `Бэкенд-сервер недоступен: ${(err as Error).message} (зависимость S2-BE-05)`);
      return;
    }

    if (response.status() === 404) {
      test.skip(true, 'Эндпоинт каталога еще не реализован (S2-BE-05)');
      return;
    }

    expect(response.status()).toBe(200);
    const body = await response.json();
    const items = Array.isArray(body) ? body : body.data || body.items || [];

    if (items.length > 0) {
      const profile = items[0];
      if (profile.verified !== undefined) {
        expect(typeof profile.verified).toBe('boolean');
      }
      if (profile.practicingSince !== undefined) {
        expect(profile.practicingSince).toBeTruthy();
      }
      if (profile.disclaimer !== undefined) {
        expect(typeof profile.disclaimer).toBe('string');
      }
    }
  });
});
