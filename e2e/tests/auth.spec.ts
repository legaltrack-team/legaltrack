import {
  test,
  expect,
  request as playwrightRequest,
  APIRequestContext,
  APIResponse,
} from '@playwright/test';
import { Pool } from 'pg';
import { apiPath, config } from '../src/config';
import { accountFor, getStore } from '../src/auth/store';
import { send } from '../src/api/request';
import { expectProblem, readBody } from '../src/api/problem';
import { generateTotp } from '../src/auth/totp';

/**
 * S1-QA-01 (auth): позитивные/негативные кейсы всех auth-эндпоинтов,
 * согласие (UserConsent), clientCode и reuse-detection refresh-токенов.
 *
 * Лимиты backend: регистрация 5/мин на маршрут, логин 10/мин, forgot 3/мин.
 * Поэтому используем аккаунты из globalSetup, а свои регистрации считаем.
 */
const CODE_RE = /^K-[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}$/;
const ATTEMPT = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const CLIENT_EMAIL = `e2e-auth-client-${ATTEMPT}@example.com`;
const NO_CONSENT_EMAIL = `e2e-auth-noconsent-${ATTEMPT}@example.com`;
const INVALID_EMAIL = `e2e-auth-invalid-${ATTEMPT}`;
const UNKNOWN_EMAIL = `e2e-auth-unknown-${ATTEMPT}@example.com`;
const NEW_PASSWORD = `NewE2e!Passw0rd-${ATTEMPT}`;

let api: APIRequestContext | undefined;
let pool: Pool | undefined;
let dbSkip = '';
let registrationStatus = 0;
let registrationBody: any = null;
let resetToken: string | undefined;

const clientRegistration = () => ({
  email: CLIENT_EMAIL,
  password: config.password,
  consent: true,
  consentVersion: '1.0',
  firstName: 'E2E',
  lastName: 'Auth',
});

const lawyerRegistration = (overrides: Record<string, unknown> = {}) => ({
  email: `e2e-auth-lawyer-${ATTEMPT}@example.com`,
  password: config.password,
  consent: true,
  consentVersion: '1.0',
  fullName: 'E2E Auth Lawyer',
  ...overrides,
});

const firmRegistration = (overrides: Record<string, unknown> = {}) => ({
  email: `e2e-auth-firm-${ATTEMPT}@example.com`,
  password: config.password,
  consent: true,
  consentVersion: '1.0',
  companyName: `E2E Auth Firm ${ATTEMPT}`,
  unp: '123456789',
  ...overrides,
});

async function bodyOf(response: APIResponse): Promise<any> {
  return readBody(response);
}

test.describe('S1-QA-01: auth API — регистрация, токены, пароль, согласие', () => {
  test.describe.configure({ retries: 0 });

  test.beforeAll(async () => {
    api = await playwrightRequest.newContext({
      baseURL: config.baseURL,
      extraHTTPHeaders: {
        Accept: 'application/json',
        'User-Agent': 'LegalTrack-E2E/1.0',
      },
    });

    const registration = await api.post(apiPath('/auth/register/client'), {
      data: clientRegistration(),
    });
    registrationStatus = registration.status();
    registrationBody = await registration.json().catch(() => null);

    if (!config.databaseUrl) {
      dbSkip =
        'E2E_DATABASE_URL не задан — проверки UserConsent/clientCode в БД пропущены.';
      return;
    }

    pool = new Pool({ connectionString: config.databaseUrl, max: 2 });
    try {
      await pool.query('SELECT 1');
    } catch (error) {
      dbSkip = `Не удалось подключиться к E2E_DATABASE_URL: ${(error as Error).message}`;
      await pool.end().catch(() => undefined);
      pool = undefined;
    }
  });

  test.afterAll(async () => {
    await api?.dispose().catch(() => undefined);
    await pool?.end().catch(() => undefined);
  });

  // ---------------------------------------------------------------------------
  // Регистрация
  // ---------------------------------------------------------------------------

  test('POST /auth/register/client — позитивный кейс', async () => {
    expect(registrationStatus, JSON.stringify(registrationBody)).toBe(201);
    expect(registrationBody.id).toBeTruthy();
    expect(registrationBody.email).toBe(CLIENT_EMAIL);
    expect(registrationBody.clientCode).toMatch(CODE_RE);

    // В ответе регистрации не должно быть хэша пароля/токенов.
    expect(registrationBody).not.toHaveProperty('passwordHash');
    expect(registrationBody).not.toHaveProperty('accessToken');
    expect(registrationBody).not.toHaveProperty('refreshToken');
  });

  test('POST /auth/register/client без согласия → 400', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/client',
      data: {
        email: NO_CONSENT_EMAIL,
        password: config.password,
        consentVersion: '1.0',
        firstName: 'E2E',
        lastName: 'NoConsent',
      },
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  test('POST /auth/register/client с невалидным email → 400', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/client',
      data: {
        email: INVALID_EMAIL,
        password: config.password,
        consent: true,
        consentVersion: '1.0',
        firstName: 'E2E',
        lastName: 'Invalid',
      },
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  test('POST /auth/register/client с существующим email → 409', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/client',
      data: clientRegistration(),
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(409);
    expectProblem(response, body, 409);
  });

  test('POST /auth/register/lawyer без согласия → 400', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/lawyer',
      data: lawyerRegistration({ consent: undefined }),
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  test('POST /auth/register/lawyer с коротким паролем → 400', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/lawyer',
      data: lawyerRegistration({ password: 'short' }),
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  test('POST /auth/register/lawyer с существующим email → 409', async ({ request }) => {
    const lawyer = accountFor(getStore(), 'PRIVATE_LAWYER');
    test.skip(!lawyer, 'Нет PRIVATE_LAWYER из globalSetup');

    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/lawyer',
      data: lawyerRegistration({ email: lawyer!.email }),
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(409);
    expectProblem(response, body, 409);
  });

  test('POST /auth/register/firm с consentVersion 2.0 → 400', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/firm',
      data: firmRegistration({ consentVersion: '2.0' }),
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  test('POST /auth/register/firm с существующим email → 409', async ({ request }) => {
    const firm = accountFor(getStore(), 'FIRM');
    test.skip(!firm, 'Нет FIRM из globalSetup');

    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/firm',
      data: firmRegistration({ email: firm!.email }),
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(409);
    expectProblem(response, body, 409);
  });

  test('POST /auth/register/lawyer — позитивный кейс, статус PENDING', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/lawyer',
      data: lawyerRegistration(),
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(201);
    expect(body.id).toBeTruthy();
    expect(body.email).toBe(lawyerRegistration().email);
    expect(body.status).toBe('PENDING');
    expect(body).not.toHaveProperty('passwordHash');
    expect(body).not.toHaveProperty('accessToken');
    expect(body).not.toHaveProperty('clientCode');
  });

  test('POST /auth/register/firm — позитивный кейс, статус PENDING', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/firm',
      data: firmRegistration(),
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(201);
    expect(body.id).toBeTruthy();
    expect(body.email).toBe(firmRegistration().email);
    expect(body.status).toBe('PENDING');
    expect(body).not.toHaveProperty('passwordHash');
    expect(body).not.toHaveProperty('accessToken');
    expect(body).not.toHaveProperty('clientCode');
  });

  test('POST /auth/register/firm с consent: false → 400', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/register/firm',
      data: firmRegistration({ consent: false }),
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  // ---------------------------------------------------------------------------
  // Согласие и clientCode
  // ---------------------------------------------------------------------------

  test('UserConsent: запись с версией 1.0, IP и User-Agent', async () => {
    test.skip(!pool, dbSkip);
    expect(registrationBody?.id).toBeTruthy();

    const result = await pool!.query<{
      type: string;
      text_version: string;
      ip: string;
      user_agent: string;
      given_at: Date;
    }>(
      `SELECT type, text_version, ip, user_agent, given_at
         FROM public.user_consents
        WHERE user_id = $1
        ORDER BY given_at DESC`,
      [registrationBody.id],
    );

    expect(result.rows.length, 'должна быть ровно одна запись согласия').toBe(1);
    const consent = result.rows[0];
    expect(consent.type).toBe('REGISTRATION');
    expect(consent.text_version).toBe('1.0');
    expect(consent.ip).toBeTruthy();
    expect(consent.ip).not.toBe('unknown');
    expect(consent.user_agent).toContain('LegalTrack-E2E');
    expect(consent.given_at).toBeTruthy();
  });

  test('Регистрация без согласия не создаёт User и UserConsent', async () => {
    test.skip(!pool, dbSkip);

    const users = await pool!.query(`SELECT id FROM public.users WHERE email = $1`, [
      NO_CONSENT_EMAIL,
    ]);
    expect(users.rows.length, 'пользователь не должен создаваться').toBe(0);

    const consents = await pool!.query(
      `SELECT c.id
         FROM public.user_consents c
         JOIN public.users u ON u.id = c.user_id
        WHERE u.email = $1`,
      [NO_CONSENT_EMAIL],
    );
    expect(consents.rows.length, 'согласие не должно создаваться').toBe(0);
  });

  test('clientCode: формат K-XXXX-XXXX и нет запрещённых I/L/O/0/1', async () => {
    const store = getStore();
    const ownCode = registrationBody?.clientCode as string;
    const otherCode = accountFor(store, 'CLIENT')?.clientCode;

    expect(ownCode).toMatch(CODE_RE);
    expect(ownCode).not.toMatch(/[ILO01]/);

    if (otherCode) {
      expect(otherCode).toMatch(CODE_RE);
      expect(otherCode).not.toMatch(/[ILO01]/);
      expect(ownCode).not.toBe(otherCode);
    }
  });

  test('clientCode: уникальность и формат по всей таблице users', async () => {
    test.skip(!pool, dbSkip);

    const count = await pool!.query<{ total: number; distinct: number; bad: number }>(
      `SELECT COUNT(*)::int AS total,
              COUNT(DISTINCT client_code)::int AS distinct,
              COUNT(*) FILTER (
                WHERE client_code !~ '^K-[A-HJ-KM-NP-Z2-9]{4}-[A-HJ-KM-NP-Z2-9]{4}$'
              )::int AS bad
         FROM public.users
        WHERE role = 'CLIENT' AND client_code IS NOT NULL`,
    );

    expect(count.rows[0].total).toBeGreaterThan(0);
    expect(count.rows[0].distinct, 'clientCode должен быть уникальным').toBe(
      count.rows[0].total,
    );
    expect(count.rows[0].bad, 'все clientCode должны соответствовать формату').toBe(0);

    const own = await pool!.query(
      `SELECT COUNT(*)::int AS n FROM public.users WHERE client_code = $1`,
      [registrationBody.clientCode],
    );
    expect(own.rows[0].n).toBe(1);
  });

  // ---------------------------------------------------------------------------
  // Подтверждение email
  // ---------------------------------------------------------------------------

  test('POST /auth/verify-email с неверным кодом → 400', async ({ request }) => {
    const lawyer = accountFor(getStore(), 'PRIVATE_LAWYER');
    test.skip(!lawyer, 'Нет PRIVATE_LAWYER из globalSetup');

    const response = await send(request, {
      method: 'POST',
      path: '/auth/verify-email',
      data: { email: lawyer!.email, code: '9999' },
    });
    const body = await bodyOf(response);

    expect(
      response.status(),
      'Backend принимает любой код: проверка if (code !== "0000") закомментирована ' +
        '(KNOWN-BACKEND-GAPS.md, п.5).\n' +
        JSON.stringify(body),
    ).toBe(400);
    expectProblem(response, body, 400);
  });

  test('POST /auth/verify-email: успех, повтор 409, неизвестный 400', async ({ request }) => {
    const ok = await send(request, {
      method: 'POST',
      path: '/auth/verify-email',
      data: { email: CLIENT_EMAIL, code: '0000' },
    });
    const okBody = await bodyOf(ok);
    expect(ok.status(), JSON.stringify(okBody)).toBe(200);
    expect(okBody.success).toBe(true);

    const repeat = await send(request, {
      method: 'POST',
      path: '/auth/verify-email',
      data: { email: CLIENT_EMAIL, code: '0000' },
    });
    const repeatBody = await bodyOf(repeat);
    expect(repeat.status(), JSON.stringify(repeatBody)).toBe(409);
    expectProblem(repeat, repeatBody, 409);

    const unknown = await send(request, {
      method: 'POST',
      path: '/auth/verify-email',
      data: { email: UNKNOWN_EMAIL, code: '0000' },
    });
    const unknownBody = await bodyOf(unknown);
    expect(unknown.status(), JSON.stringify(unknownBody)).toBe(400);
    expectProblem(unknown, unknownBody, 400);
  });

  // ---------------------------------------------------------------------------
  // Логин и токены
  // ---------------------------------------------------------------------------

  test('POST /auth/login — позитивный кейс', async ({ request }) => {
    const firm = accountFor(getStore(), 'FIRM');
    test.skip(!firm, 'Нет FIRM из globalSetup');

    const response = await send(request, {
      method: 'POST',
      path: '/auth/login',
      data: { email: firm!.email, password: config.password },
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(200);
    expect(body.accessToken).toBeTruthy();
    expect(body.refreshToken).toBeTruthy();
    expect(body).not.toHaveProperty('passwordHash');
    expect(body).not.toHaveProperty('requires2FA');
  });

  test('POST /auth/login с неверным паролем → 401', async ({ request }) => {
    const client = accountFor(getStore(), 'CLIENT');
    test.skip(!client, 'Нет CLIENT из globalSetup');

    const response = await send(request, {
      method: 'POST',
      path: '/auth/login',
      data: { email: client!.email, password: 'WrongPassw0rd!' },
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(401);
    expectProblem(response, body, 401);
  });

  test('refresh reuse detection: повторное использование отзывает всё семейство', async ({
    request,
  }) => {
    const client = accountFor(getStore(), 'CLIENT');
    test.skip(!client?.refreshToken, 'Нет refresh-токена CLIENT из globalSetup');

    const first = await send(request, {
      method: 'POST',
      path: '/auth/refresh',
      data: { refreshToken: client!.refreshToken },
    });
    const firstBody = await bodyOf(first);
    expect(first.status(), JSON.stringify(firstBody)).toBe(200);
    expect(firstBody.accessToken).toBeTruthy();
    expect(firstBody.refreshToken).toBeTruthy();
    expect(firstBody.refreshToken).not.toBe(client!.refreshToken);

    const reuse = await send(request, {
      method: 'POST',
      path: '/auth/refresh',
      data: { refreshToken: client!.refreshToken },
    });
    const reuseBody = await bodyOf(reuse);
    expect(reuse.status(), JSON.stringify(reuseBody)).toBe(401);
    expectProblem(reuse, reuseBody, 401);

    const family = await send(request, {
      method: 'POST',
      path: '/auth/refresh',
      data: { refreshToken: firstBody.refreshToken },
    });
    const familyBody = await bodyOf(family);
    expect(
      family.status(),
      'После reuse-detection новый refresh-токен семейства тоже должен быть отозван.\n' +
        JSON.stringify(familyBody),
    ).toBe(401);
    expectProblem(family, familyBody, 401);
  });

  test('POST /auth/refresh с недействительным токеном → 401', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/refresh',
      data: { refreshToken: 'not-a-refresh-token' },
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(401);
    expectProblem(response, body, 401);
  });

  test('POST /auth/logout отзывает refresh, повторный logout идемпотентен', async ({
    request,
  }) => {
    const lawyer = accountFor(getStore(), 'PRIVATE_LAWYER');
    test.skip(!lawyer?.refreshToken, 'Нет refresh-токена PRIVATE_LAWYER из globalSetup');

    const logout = await send(request, {
      method: 'POST',
      path: '/auth/logout',
      data: { refreshToken: lawyer!.refreshToken },
    });
    expect(logout.status()).toBe(200);

    const refresh = await send(request, {
      method: 'POST',
      path: '/auth/refresh',
      data: { refreshToken: lawyer!.refreshToken },
    });
    const refreshBody = await bodyOf(refresh);
    expect(refresh.status(), JSON.stringify(refreshBody)).toBe(401);

    const repeat = await send(request, {
      method: 'POST',
      path: '/auth/logout',
      data: { refreshToken: lawyer!.refreshToken },
    });
    expect(repeat.status()).toBe(200);
  });

  // ---------------------------------------------------------------------------
  // Сброс пароля
  // ---------------------------------------------------------------------------

  test('POST /auth/password/forgot: существующий и неизвестный email → 200', async ({
    request,
  }) => {
    const known = await send(request, {
      method: 'POST',
      path: '/auth/password/forgot',
      data: { email: CLIENT_EMAIL },
    });
    const knownBody = await bodyOf(known);
    expect(known.status(), JSON.stringify(knownBody)).toBe(200);
    expect(knownBody.success).toBe(true);
    resetToken = knownBody.resetTokenForTesting;
    expect(
      resetToken,
      'В dev backend возвращает resetTokenForTesting; без него reset-тест пропустится.',
    ).toBeTruthy();

    const unknown = await send(request, {
      method: 'POST',
      path: '/auth/password/forgot',
      data: { email: UNKNOWN_EMAIL },
    });
    const unknownBody = await bodyOf(unknown);
    expect(unknown.status()).toBe(200);
    expect(unknownBody.success).toBe(true);
  });

  test('POST /auth/password/reset: новый пароль работает, старый и повтор токена — нет', async ({
    request,
  }) => {
    test.skip(!resetToken, 'Нет reset-токена (см. предыдущий тест)');

    const reset = await send(request, {
      method: 'POST',
      path: '/auth/password/reset',
      data: { token: resetToken, newPassword: NEW_PASSWORD },
    });
    const resetBody = await bodyOf(reset);
    expect(reset.status(), JSON.stringify(resetBody)).toBe(200);

    const oldLogin = await send(request, {
      method: 'POST',
      path: '/auth/login',
      data: { email: CLIENT_EMAIL, password: config.password },
    });
    const oldBody = await bodyOf(oldLogin);
    expect(oldLogin.status(), JSON.stringify(oldBody)).toBe(401);

    const newLogin = await send(request, {
      method: 'POST',
      path: '/auth/login',
      data: { email: CLIENT_EMAIL, password: NEW_PASSWORD },
    });
    const newBody = await bodyOf(newLogin);
    expect(newLogin.status(), JSON.stringify(newBody)).toBe(200);
    expect(newBody.accessToken).toBeTruthy();
    expect(newBody.refreshToken).toBeTruthy();
    expect(newBody).not.toHaveProperty('passwordHash');

    const reuse = await send(request, {
      method: 'POST',
      path: '/auth/password/reset',
      data: { token: resetToken, newPassword: `${NEW_PASSWORD}-2` },
    });
    const reuseBody = await bodyOf(reuse);
    expect(reuse.status(), JSON.stringify(reuseBody)).toBe(400);
    expectProblem(reuse, reuseBody, 400);
  });

  test('POST /auth/password/reset с недействительным токеном → 400', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/password/reset',
      data: { token: 'not-a-reset-token', newPassword: NEW_PASSWORD },
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  test('POST /auth/password/reset с коротким паролем → 400', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/password/reset',
      data: { token: 'not-a-reset-token', newPassword: 'short' },
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  test('POST /auth/set-password с невалидным токеном → 400', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/set-password',
      data: { token: 'invalid', newPassword: 'NewPassw0rd!' },
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(400);
    expectProblem(response, body, 400);
  });

  test.fixme('POST /auth/set-password — позитивный кейс', async () => {
    // Нужен валидный токен приглашённого работника: в S1 нет POST /firm/members,
    // который выдаёт такой токен. Включаем после S2/S5 (см. KNOWN-BACKEND-GAPS.md).
  });

  // ---------------------------------------------------------------------------
  // 2FA администратора
  // ---------------------------------------------------------------------------

  test('POST /auth/2fa/setup с невалидным tempToken → 401', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/2fa/setup',
      data: { tempToken: 'not-a-temp-token' },
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(401);
    expectProblem(response, body, 401);
  });

  test('POST /auth/2fa/verify с невалидным tempToken → 401', async ({ request }) => {
    const response = await send(request, {
      method: 'POST',
      path: '/auth/2fa/verify',
      data: { tempToken: 'not-a-temp-token', code: '000000' },
    });
    const body = await bodyOf(response);

    expect(response.status(), JSON.stringify(body)).toBe(401);
    expectProblem(response, body, 401);
  });

  test('POST /auth/2fa: setup (200/409), неверный код 401, верный TOTP 200', async ({
    request,
  }) => {
    const store = getStore();
    test.skip(!store.adminTempToken, 'Нет tempToken админа (E2E_ADMIN_TOKEN не даёт 2FA)');
    test.skip(!store.adminTotpSecret, 'Нет TOTP-секрета админа');

    if (store.adminTempIssuedAt) {
      const age = Date.now() - Date.parse(store.adminTempIssuedAt);
      test.skip(age > 4 * 60_000, 'tempToken админа истёк (живёт 5 минут)');
    }

    let secret = store.adminTotpSecret!;
    const setup = await send(request, {
      method: 'POST',
      path: '/auth/2fa/setup',
      data: { tempToken: store.adminTempToken },
    });
    const setupBody = await bodyOf(setup);
    expect([200, 409], JSON.stringify(setupBody)).toContain(setup.status());
    if (setup.status() === 200 && setupBody.secret) {
      secret = setupBody.secret;
    }

    const wrong = await send(request, {
      method: 'POST',
      path: '/auth/2fa/verify',
      data: { tempToken: store.adminTempToken, code: '000000' },
    });
    const wrongBody = await bodyOf(wrong);
    expect(wrong.status(), JSON.stringify(wrongBody)).toBe(401);
    expectProblem(wrong, wrongBody, 401);

    const ok = await send(request, {
      method: 'POST',
      path: '/auth/2fa/verify',
      data: { tempToken: store.adminTempToken, code: generateTotp(secret) },
    });
    const okBody = await bodyOf(ok);
    expect(ok.status(), JSON.stringify(okBody)).toBe(200);
    expect(okBody.accessToken).toBeTruthy();
    expect(okBody.refreshToken).toBeTruthy();
  });
});
