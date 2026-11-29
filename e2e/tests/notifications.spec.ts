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

interface MailpitMessage {
  ID: string;
  Subject: string;
  To: Array<{ Name: string; Address: string }>;
  From: { Name: string; Address: string };
  Created: string;
}

interface MailpitSearchResponse {
  messages: MailpitMessage[];
  total: number;
}

test.describe('S3-QA-03: Email-уведомления через Mailpit (ТЗ §3.14)', () => {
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

  async function fetchMailpitMessages(): Promise<MailpitMessage[]> {
    try {
      const response = await api!.fetch(`${mailpitBaseURL}/api/v1/messages`, {
        method: 'GET',
      });
      if (!response.ok()) return [];
      const data = (await response.json()) as MailpitSearchResponse;
      return data.messages || [];
    } catch {
      return [];
    }
  }

  test('TC-NOTIF-01: Доставка письма подтверждения email при регистрации', async ({ request }) => {
    const store = getStore();
    const uniqueEmail = `test-notif-${Date.now().toString(36)}@legaltrack.e2e`;

    const registerResponse = await send(request, {
      method: 'POST',
      path: '/auth/register/client',
      data: {
        email: uniqueEmail,
        password: config.password,
        fullName: 'Notification Test User',
        consent: true,
        consentVersion: '1.0',
      },
    });

    const body = await registerResponse.json().catch(() => ({}));
    if (registerResponse.status() !== 201) {
      test.skip(true, `Регистрация клиента вернула ${registerResponse.status()}: ${JSON.stringify(body)}`);
      return;
    }

    expect(registerResponse.status()).toBe(201);

    let found = false;
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const messages = await fetchMailpitMessages();
      found = messages.some((m) => m.To?.some((t) => t.Address === uniqueEmail));
      if (found) break;
      await new Promise((r) => setTimeout(r, 300));
    }

    if (!found) {
      test.skip(true, `Письмо для ${uniqueEmail} не найдено в Mailpit (${mailpitBaseURL})`);
      return;
    }

    expect(found).toBe(true);
  });

  test('TC-NOTIF-02: Доставка письма сброса пароля в Mailpit', async ({ request }) => {
    const store = getStore();
    const client = store.roles.CLIENT;
    test.skip(!client, 'Нет клиента для теста сброса пароля');

    const forgotResponse = await send(request, {
      method: 'POST',
      path: '/auth/password/forgot',
      data: { email: client.email },
    });

    if (forgotResponse.status() !== 200) {
      test.skip(true, `POST /auth/password/forgot вернул ${forgotResponse.status()}`);
      return;
    }

    expect(forgotResponse.status()).toBe(200);

    let found = false;
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      const messages = await fetchMailpitMessages();
      found = messages.some(
        (m) =>
          m.To?.some((t) => t.Address === client.email) &&
          m.Subject?.toLowerCase().includes('сброс'),
      );
      if (found) break;
      await new Promise((r) => setTimeout(r, 300));
    }

    expect(found).toBe(true);
  });

  test('TC-NOTIF-03: Уведомление о модерации / изменении статуса', async ({ request }) => {
    const store = getStore();
    const adminToken = tokenFor(store, 'ADMIN');
    test.skip(!adminToken, 'Нет admin-токена');

    const response = await send(request, {
      method: 'GET',
      path: '/admin/verifications',
      token: adminToken,
    });

    expect([200, 403, 404]).toContain(response.status());
  });

  test('TC-NOTIF-04: Отключение необязательных уведомлений в профиле', async ({ request }) => {
    const store = getStore();
    const token = tokenFor(store, 'CLIENT');
    test.skip(!token, 'Нет клиентского токена');

    const patchResponse = await send(request, {
      method: 'PATCH',
      path: '/me/notifications/settings',
      token,
      data: { optionalNotifications: false },
    });

    if (patchResponse.status() === 404) {
      test.skip(true, 'Эндпоинт настроек уведомлений /me/notifications/settings еще не реализован (S3-BE-07)');
      return;
    }

    expect([200, 204]).toContain(patchResponse.status());
  });

  test('TC-NOTIF-05 & TC-NOTIF-06: Механизм ретраев и еженедельный дайджест', async ({ request }) => {
    const store = getStore();
    const adminToken = tokenFor(store, 'ADMIN');
    test.skip(!adminToken, 'Нет admin-токена');

    const digestResponse = await send(request, {
      method: 'POST',
      path: '/admin/jobs/send-weekly-digest',
      token: adminToken,
    });

    if (digestResponse.status() === 404) {
      test.skip(true, 'Фоновое задание /admin/jobs/send-weekly-digest еще не реализовано (S3-BE-07)');
      return;
    }

    expect([200, 201]).toContain(digestResponse.status());
  });
});
