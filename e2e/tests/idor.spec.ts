import { test, expect } from '@playwright/test';
import { accountFor, getStore } from '../src/auth/store';
import { send } from '../src/api/request';
import { expectProblem, readBody } from '../src/api/problem';

function tamperJwtPayload(token: string, patch: Record<string, unknown>): string {
  const [header, payload, signature] = token.split('.');
  if (!header || !payload || !signature) throw new Error('Не JWT');
  const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  const nextPayload = Buffer.from(JSON.stringify({ ...decoded, ...patch })).toString('base64url');
  return `${header}.${nextPayload}.${signature}`;
}

/**
 * S1-QA-02, критерий 2: «Чужие объекты → 404, запрещённые действия → 403».
 *
 * В спринте 1 ещё нет объектных read-эндпоинтов (GET /cases/:id, GET /documents/:id),
 * поэтому классический IDOR «чужое дело по id» проверить не на чем — он помечен fixme
 * и включится вместе с S2. Здесь проверяются доступные объектные сценарии:
 *  - не-ADMIN не может выполнять админские мутации над заявкой (403, не 404);
 *  - подделанный JWT отклоняется (401);
 *  - несуществующий объект у админа → 404 (не раскрываем существование).
 */
test.describe('S1-QA-02: IDOR и ownership', () => {
  test('CLIENT не может одобрить чужую заявку на верификацию → 403', async ({ request }) => {
    const client = accountFor(getStore(), 'CLIENT');
    expect(client).toBeTruthy();

    const response = await send(request, {
      method: 'POST',
      path: '/admin/verifications/00000000-0000-0000-0000-000000000000/approve',
      token: client!.accessToken,
    });
    const body = await readBody(response);

    expect(
      response.status(),
      'Клиент не должен доходить до админского сервиса: ожидается 403 от RolesGuard, ' +
        'а не 404/200. См. KNOWN-BACKEND-GAPS.md, п.1.\n' +
        JSON.stringify(body),
    ).toBe(403);
    expectProblem(response, body, 403);
  });

  test('PRIVATE_LAWYER не может читать общую очередь верификации → 403', async ({ request }) => {
    const lawyer = accountFor(getStore(), 'PRIVATE_LAWYER');
    expect(lawyer).toBeTruthy();

    const response = await send(request, {
      method: 'GET',
      path: '/admin/verifications',
      token: lawyer!.accessToken,
    });
    const body = await readBody(response);

    expect(response.status(), JSON.stringify(body)).toBe(403);
    expectProblem(response, body, 403);
  });

  test('подделанный JWT (чужой sub, старая подпись) → 401', async ({ request }) => {
    const client = accountFor(getStore(), 'CLIENT');
    expect(client).toBeTruthy();

    const forged = tamperJwtPayload(client!.accessToken, {
      sub: '00000000-0000-0000-0000-000000000001',
      role: 'ADMIN',
    });

    const response = await send(request, {
      method: 'GET',
      path: '/admin/verifications',
      token: forged,
    });
    const body = await readBody(response);

    expect(response.status(), JSON.stringify(body)).toBe(401);
    expectProblem(response, body, 401);
  });

  test('ADMIN: несуществующая заявка → 404', async ({ request }) => {
    const admin = accountFor(getStore(), 'ADMIN');
    test.skip(!admin, 'Нет admin-токена: см. E2E_ADMIN_* в .env.example');

    const response = await send(request, {
      method: 'POST',
      path: '/admin/verifications/00000000-0000-0000-0000-000000000000/approve',
      token: admin!.accessToken,
    });
    const body = await readBody(response);

    expect(response.status(), JSON.stringify(body)).toBe(404);
    expectProblem(response, body, 404);
  });

  test('ADMIN: реальная чужая заявка не одобряется клиентом (403, не 404)', async ({ request }) => {
    const admin = accountFor(getStore(), 'ADMIN');
    const client = accountFor(getStore(), 'CLIENT');
    test.skip(!admin, 'Нет admin-токена: см. E2E_ADMIN_* в .env.example');
    test.skip(!client, 'Нет клиентского токена');

    // Публичный API не отдаёт id заявок, поэтому берём реальный id из админской очереди.
    const list = await send(request, {
      method: 'GET',
      path: '/admin/verifications',
      token: admin!.accessToken,
    });
    expect(list.status()).toBe(200);
    const credentials = (await list.json()) as Array<{ id: string }>;
    test.skip(credentials.length === 0, 'В очереди нет заявок — создайте загрузкой /me/credentials');

    const response = await send(request, {
      method: 'POST',
      path: `/admin/verifications/${credentials[0].id}/approve`,
      token: client!.accessToken,
    });
    const body = await readBody(response);

    expect(response.status(), JSON.stringify(body)).toBe(403);
  });
});

/**
 * Включается после появления объектных эндпоинтов S2/S3.
 * Сейчас backend не содержит controllers для cases/documents — тесты были бы «зелёными»
 * на 404 от Nest-роутера и ничего не проверяли.
 */
test.describe('S2+: IDOR по объектам дел и документов', () => {
  test.fixme('CLIENT B не видит дело CLIENT A → 404', async () => {
    // GET /cases/:id под токеном другого клиента: ожидается 404 (ТЗ §2.2, принцип).
  });

  test.fixme('LAWYER B не видит документ дела LAWYER A → 404', async () => {
    // GET /cases/:caseId/documents/:docId под токеном чужого юриста: 404.
  });

  test.fixme('CLIENT не может PATCH чужое дело → 404, не 403', async () => {
    // Владелец объекта не раскрывается: 404.
  });
});
