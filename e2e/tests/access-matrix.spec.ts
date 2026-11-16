import { test, expect } from '@playwright/test';
import { ACCESS_MATRIX } from '../src/data/access-matrix';
import { accountFor, getStore, tokenFor } from '../src/auth/store';
import { credentialMultipart, send } from '../src/api/request';
import { expectProblem, readBody } from '../src/api/problem';
import { config } from '../src/config';

/**
 * Data-driven прогон матрицы ТЗ v2.1 §2.2 по эндпоинтам спринта 1.
 *
 * Для каждой строки:
 *  1) берём реальный токен роли (GUEST — без токена);
 *  2) шлём запрос;
 *  3) проверяем статус;
 *  4) для 4xx дополнительно проверяем RFC 7807 (application/problem+json).
 *
 * Строки, для которых в S1 ещё нет фабрики данных (FIRM_LAWYER) или токена ADMIN,
 * помечаются skip с явной причиной — это видно в отчёте.
 */
test.describe('S1-QA-02: матрица доступа (ТЗ v2.1 §2.2)', () => {
  for (const entry of ACCESS_MATRIX) {
    const title = `${entry.id} · [${entry.role}] ${entry.method} ${entry.path} → ${entry.expectedStatus}`;

    test(title, async ({ request }) => {
      const store = getStore();
      const account = accountFor(store, entry.role);
      const token = tokenFor(store, entry.role);

      if (entry.role !== 'GUEST' && !account) {
        test.skip(
          true,
          `Нет токена роли ${entry.role}: в S1 роль не создаётся публичной регистрацией. ` +
            `См. README (известные ограничения).`,
        );
      }

      if (entry.requires === 'storage') {
        test.skip(
          !config.storage,
          'Нужен S3/MinIO и E2E_S3=1 для успешной загрузки документа.',
        );
      }

      const multipart =
        entry.multipart === 'credentials'
          ? credentialMultipart(entry.role, store.runId)
          : undefined;

      const response = await send(request, {
        method: entry.method,
        path: entry.path,
        absolute: entry.absolute,
        token,
        data: entry.body,
        multipart,
      });

      const body = await readBody(response);
      const details = [
        `Ожидали ${entry.expectedStatus}, получили ${response.status()}`,
        `ТЗ: ${entry.tz}`,
        entry.note ? `Примечание: ${entry.note}` : '',
        `Тело ответа: ${JSON.stringify(body)}`,
      ]
        .filter(Boolean)
        .join('\n');

      expect(response.status(), details).toBe(entry.expectedStatus);

      if (entry.expectedStatus >= 400) {
        expectProblem(response, body, entry.expectedStatus);
      }
    });
  }
});

test.describe('S1-QA-02: контракт ошибок', () => {
  test('401 без токена содержит RFC 7807', async ({ request }) => {
    const response = await send(request, {
      method: 'GET',
      path: '/admin/verifications',
    });
    const body = await readBody(response);

    expect(response.status()).toBe(401);
    expectProblem(response, body, 401);
  });

  test('неизвестный маршрут не отдаёт 500', async ({ request }) => {
    const response = await send(request, {
      method: 'GET',
      path: '/__e2e_unknown_route__',
    });

    expect(response.status()).toBe(404);
  });
});

/** Явная проверка, что фикстуры ролей не «пустые» — иначе матрица тестирует GUEST. */
test.describe('S1-QA-02: фикстуры ролей', () => {
  for (const role of ['CLIENT', 'PRIVATE_LAWYER', 'FIRM'] as const) {
    test(`роль ${role} зарегистрирована и получила access token`, () => {
      const account = accountFor(getStore(), role);
      expect(account, `Нет аккаунта ${role}`).toBeTruthy();
      expect(account?.accessToken, `Нет access token для ${role}`).toBeTruthy();
      expect(account?.userId, `Нет userId для ${role}`).toBeTruthy();
    });
  }
});
