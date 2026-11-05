import { test, expect } from '@playwright/test';
import { ACCESS_MATRIX } from '../src/data/access-matrix';
import { getAuthHeaders } from '../src/utils/auth.mock';

test.describe('Матрица доступа (Data-Driven Access Control)', () => {
  for (const entry of ACCESS_MATRIX) {
    const { role, resource, action, expectedStatus, endpoint, method } = entry;

    test(`[${role}] ${method} ${endpoint} (${resource}:${action}) -> ${expectedStatus}`, async ({ request }) => {
      const headers = getAuthHeaders(role);

      // Заглушка отправки запроса
      const response = await request.fetch(endpoint, {
        method,
        headers,
        data: method === 'POST' || method === 'PUT' ? { sample: 'data' } : undefined,
      });

      // ПРИМЕЧАНИЕ: До готовности бэкенда (S0-BE-04) проверяем статус или структуру ответа.
      // На этапе заглушек можно закомментировать строгий assert:
      expect(response.status()).toBe(expectedStatus);
    });
  }
});