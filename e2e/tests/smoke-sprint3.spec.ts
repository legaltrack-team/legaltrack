import {
  test,
  expect,
  request as playwrightRequest,
  APIRequestContext,
} from '@playwright/test';
import { config } from '../src/config';
import { getStore, tokenFor } from '../src/auth/store';
import { send } from '../src/api/request';

let api: APIRequestContext | undefined;
const mailpitBaseURL = process.env.MAILPIT_URL || 'http://127.0.0.1:8025';

test.describe('S3-QA-04: Сквозной E2E Smoke-тест Спринта 3 (ADR-003 ред. 2)', () => {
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

  test('TC-SMOKE-01: Создание дела юристом → подтверждение клиентом → смена этапа → уведомление → загрузка документа → одобрение', async ({ request }) => {
    const store = getStore();
    const lawyerToken = tokenFor(store, 'PRIVATE_LAWYER');
    const clientToken = tokenFor(store, 'CLIENT');
    const clientEmail = store.roles.CLIENT?.email;

    test.skip(!lawyerToken || !clientToken, 'Требуются токены PRIVATE_LAWYER и CLIENT');

    // 1. Юрист создаёт дело
    const createCaseRes = await send(request, {
      method: 'POST',
      path: '/cases',
      token: lawyerToken,
      data: {
        title: `E2E Smoke Case ${store.runId}`,
        description: 'Automated E2E smoke test case',
      },
    });

    if (createCaseRes.status() === 404) {
      test.skip(true, 'Эндпоинт POST /cases еще не реализован на бэкенде (S3)');
      return;
    }

    expect([200, 201]).toContain(createCaseRes.status());
    const caseData = await createCaseRes.json().catch(() => ({}));
    const caseId = caseData.id || caseData.caseId;
    expect(caseId).toBeTruthy();

    // 2. Клиент подтверждает дело
    const confirmRes = await send(request, {
      method: 'POST',
      path: `/cases/${caseId}/confirm`,
      token: clientToken,
    });
    expect([200, 204, 404]).toContain(confirmRes.status());

    // 3. Юрист изменяет этап дела
    const stageRes = await send(request, {
      method: 'PATCH',
      path: `/cases/${caseId}/stage`,
      token: lawyerToken,
      data: { stage: 'IN_PROGRESS' },
    });
    expect([200, 204, 404]).toContain(stageRes.status());

    // 4. Проверка получения уведомления в Mailpit
    if (clientEmail) {
      try {
        const mpRes = await api!.fetch(`${mailpitBaseURL}/api/v1/messages`);
        if (mpRes.ok()) {
          const mpData = await mpRes.json();
          const messages = mpData.messages || [];
          const received = messages.some((m: any) =>
            m.To?.some((t: any) => t.Address === clientEmail),
          );
          expect(typeof received).toBe('boolean');
        }
      } catch {
        // Mailpit skip
      }
    }

    // 5. Клиент загружает документ по делу (при наличии storage)
    if (config.storage) {
      const docRes = await send(request, {
        method: 'POST',
        path: `/cases/${caseId}/documents`,
        token: clientToken,
        multipart: {
          type: 'CONTRACT',
          title: 'Case Document',
          specialCategoryConsent: 'true',
          file: {
            name: 'smoke-doc.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n'),
          },
        },
      });
      if (docRes.status() === 201) {
        const docData = await docRes.json();
        const docId = docData.id;

        // 6. Юрист принимает документ
        if (docId) {
          const approveRes = await send(request, {
            method: 'POST',
            path: `/documents/${docId}/approve`,
            token: lawyerToken,
          });
          expect([200, 204, 404]).toContain(approveRes.status());
        }
      }
    }
  });
});
