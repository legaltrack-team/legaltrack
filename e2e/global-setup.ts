import { request as playwrightRequest, APIRequestContext } from '@playwright/test';
import { Client as PgClient } from 'pg';
import { config, apiPath, absoluteUrl } from './src/config';
import { generateTotp } from './src/auth/totp';
import { Account, AuthStore, Role, writeStore } from './src/auth/store';

interface JsonResponse {
  status: number;
  body: any;
}

async function call(
  api: APIRequestContext,
  method: 'GET' | 'POST',
  endpoint: string,
  data?: unknown,
): Promise<JsonResponse> {
  const response = await api.fetch(apiPath(endpoint), {
    method,
    headers: { Accept: 'application/json', 'User-Agent': 'LegalTrack-E2E/1.0' },
    data,
  });
  let body: any = null;
  try {
    body = await response.json();
  } catch {
    body = await response.text().catch(() => null);
  }
  return { status: response.status(), body };
}

async function register(
  api: APIRequestContext,
  role: 'CLIENT' | 'PRIVATE_LAWYER' | 'FIRM',
  email: string,
): Promise<JsonResponse> {
  const common = { email, password: config.password, consent: true, consentVersion: '1.0' };
  const endpoint =
    role === 'CLIENT'
      ? '/auth/register/client'
      : role === 'PRIVATE_LAWYER'
        ? '/auth/register/lawyer'
        : '/auth/register/firm';

  const body =
    role === 'CLIENT'
      ? { ...common, firstName: 'E2E', lastName: 'Client' }
      : role === 'PRIVATE_LAWYER'
        ? { ...common, fullName: 'E2E Lawyer' }
        : {
            ...common,
            companyName: `E2E Firm ${config.runId}`,
            unp: String(Math.floor(100_000_000 + Math.random() * 899_999_999)),
          };

  return call(api, 'POST', endpoint, body);
}

async function login(api: APIRequestContext, email: string, password: string): Promise<JsonResponse> {
  return call(api, 'POST', '/auth/login', { email, password });
}

async function readAdminTotpSecretFromDb(email: string): Promise<string | undefined> {
  if (!config.databaseUrl) return undefined;
  const client = new PgClient({ connectionString: config.databaseUrl });
  try {
    await client.connect();
    const result = await client.query<{ totp_secret: string | null }>(
      'SELECT totp_secret FROM public.users WHERE lower(email) = lower($1) LIMIT 1',
      [email],
    );
    return result.rows[0]?.totp_secret ?? undefined;
  } catch {
    return undefined;
  } finally {
    await client.end().catch(() => undefined);
  }
}

interface AdminFixture {
  account: Account;
  /** Живёт 5 минут; нужен auth-тестам для /auth/2fa/setup и /auth/2fa/verify. */
  tempToken?: string;
  tempIssuedAt?: string;
  totpSecret?: string;
}

async function obtainAdmin(
  api: APIRequestContext,
  warnings: string[],
): Promise<AdminFixture | undefined> {
  const canUseAdminApi = async (token: string): Promise<boolean> => {
    const response = await api.get(apiPath('/admin/verifications'), {
      headers: { Accept: 'application/json', 'User-Agent': 'LegalTrack-E2E/1.0', Authorization: `Bearer ${token}` },
    });
    return response.status() === 200;
  };

  // 1. Готовый токен из CI/локального окружения.
  if (config.admin.token) {
    if (await canUseAdminApi(config.admin.token)) {
      return {
        account: {
          role: 'ADMIN',
          email: config.admin.email || 'env:E2E_ADMIN_TOKEN',
          password: '',
          userId: '',
          accessToken: config.admin.token,
        },
      };
    }
    warnings.push('E2E_ADMIN_TOKEN задан, но GET /admin/verifications вернул не 200 — токен пропущен.');
    return undefined;
  }

  if (!config.admin.email || !config.admin.password) {
    warnings.push(
      'ADMIN-кейсы пропущены: задайте E2E_ADMIN_EMAIL/E2E_ADMIN_PASSWORD или E2E_ADMIN_TOKEN.',
    );
    return undefined;
  }

  // 2. Логин админа. Backend всегда отвечает requires2FA для роли ADMIN.
  const loginResponse = await login(api, config.admin.email, config.admin.password);
  if (loginResponse.status !== 200) {
    warnings.push(
      `ADMIN-кейсы пропущены: POST /auth/login вернул ${loginResponse.status}. ` +
        `Проверьте ADMIN_SEED_EMAIL/ADMIN_SEED_PASSWORD в backend/.env.`,
    );
    return undefined;
  }

  let accessToken: string | undefined;
  let refreshToken: string | undefined;
  let tempToken: string | undefined;
  let tempIssuedAt: string | undefined;
  let secret: string | undefined;

  if (loginResponse.body?.requires2FA) {
    tempToken = loginResponse.body.tempToken;
    tempIssuedAt = new Date().toISOString();
    secret = config.admin.totpSecret || undefined;

    if (!secret) {
      const setup = await call(api, 'POST', '/auth/2fa/setup', { tempToken });
      if (setup.status === 200) {
        secret = setup.body?.secret;
      } else if (setup.status === 409) {
        // 2FA уже настроена на этой БД — пробуем взять секрет из env или из БД.
        secret = await readAdminTotpSecretFromDb(config.admin.email);
        if (!secret) {
          warnings.push(
            'ADMIN-кейсы пропущены: 2FA уже настроена, но E2E_ADMIN_TOTP_SECRET не задан, ' +
              'а E2E_DATABASE_URL недоступен для чтения totp_secret.',
          );
          return undefined;
        }
      } else {
        warnings.push(
          `ADMIN-кейсы пропущены: POST /auth/2fa/setup вернул ${setup.status} (${JSON.stringify(setup.body)}).`,
        );
        return undefined;
      }
    }

    if (!secret) {
      warnings.push('ADMIN-кейсы пропущены: не удалось получить TOTP-секрет администратора.');
      return undefined;
    }

    const verify = await call(api, 'POST', '/auth/2fa/verify', {
      tempToken,
      code: generateTotp(secret),
    });
    if (verify.status !== 200) {
      warnings.push(
        `ADMIN-кейсы пропущены: POST /auth/2fa/verify вернул ${verify.status} (${JSON.stringify(verify.body)}).`,
      );
      return undefined;
    }
    accessToken = verify.body?.accessToken;
    refreshToken = verify.body?.refreshToken;
  } else {
    accessToken = loginResponse.body?.accessToken;
    refreshToken = loginResponse.body?.refreshToken;
  }

  if (!accessToken || !(await canUseAdminApi(accessToken))) {
    warnings.push('ADMIN-кейсы пропущены: токен админа не даёт доступ к /admin/verifications.');
    return undefined;
  }

  return {
    account: {
      role: 'ADMIN',
      email: config.admin.email,
      password: config.admin.password,
      userId: '',
      accessToken,
      refreshToken,
    },
    tempToken,
    tempIssuedAt,
    totpSecret: secret,
  };
}

/** Playwright globalSetup: health-check, регистрация тестовых ролей, логин, admin 2FA. */
export default async function globalSetup(): Promise<void> {
  const api = await playwrightRequest.newContext({
    baseURL: config.baseURL,
    extraHTTPHeaders: { Accept: 'application/json' },
  });

  const warnings: string[] = [];
  const accounts: Partial<Record<Role, Account>> = {};
  let adminFixture: AdminFixture | undefined;

  try {
    const health = await api.get(absoluteUrl('/health'));
    if (health.status() !== 200) {
      throw new Error(
        `Backend недоступен: GET ${absoluteUrl('/health')} вернул ${health.status()}.\n` +
          `Запустите backend (см. backend/README.md) или задайте E2E_BASE_URL.`,
      );
    }

    for (const role of ['CLIENT', 'PRIVATE_LAWYER', 'FIRM'] as const) {
      const email = `e2e-${role.toLowerCase()}-${config.runId}@example.com`;
      const registration = await register(api, role, email);

      if (registration.status !== 201) {
        throw new Error(
          `Не удалось зарегистрировать ${role}: POST register вернул ${registration.status} ` +
            `${JSON.stringify(registration.body)}. Проверьте лимиты (5 регистраций/мин) и БД.`,
        );
      }

      const loginResponse = await login(api, email, config.password);
      if (loginResponse.status !== 200 || !loginResponse.body?.accessToken) {
        throw new Error(
          `Не удалось войти как ${role}: POST /auth/login вернул ${loginResponse.status} ` +
            `${JSON.stringify(loginResponse.body)}.`,
        );
      }

      accounts[role] = {
        role,
        email,
        password: config.password,
        userId: registration.body?.id ?? '',
        accessToken: loginResponse.body.accessToken,
        refreshToken: loginResponse.body.refreshToken,
        clientCode: registration.body?.clientCode,
      };
    }

    adminFixture = await obtainAdmin(api, warnings);
    if (adminFixture) accounts.ADMIN = adminFixture.account;
  } finally {
    await api.dispose();
  }

  const store: AuthStore = {
    runId: config.runId,
    createdAt: new Date().toISOString(),
    accounts,
    adminTempToken: adminFixture?.tempToken,
    adminTempIssuedAt: adminFixture?.tempIssuedAt,
    adminTotpSecret: adminFixture?.totpSecret,
    warnings,
  };
  writeStore(store);

  console.log(`[e2e] runId=${store.runId}, baseURL=${config.baseURL}`);
  console.log(`[e2e] готовы роли: ${Object.keys(accounts).join(', ')}`);
  if (warnings.length) {
    for (const warning of warnings) console.warn(`[e2e] WARN: ${warning}`);
  }
  if (!config.databaseUrl) {
    console.warn('[e2e] WARN: E2E_DATABASE_URL не задан — тесты audit_log будут пропущены.');
  }
}
