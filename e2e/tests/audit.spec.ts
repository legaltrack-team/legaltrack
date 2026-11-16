import {
  test,
  expect,
  request as playwrightRequest,
  APIRequestContext,
} from '@playwright/test';
import { Pool } from 'pg';
import { apiPath, config } from '../src/config';
import { Account, accountFor, getStore } from '../src/auth/store';
import { credentialMultipart, send } from '../src/api/request';
import { readBody } from '../src/api/problem';

let client: Account | undefined;

interface AuditRow {
  id: string;
  occurred_at: Date;
  actor_type: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  case_id: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
  user_agent: string | null;
  request_id: string;
  prev_hash: string;
  hash: string;
}

let pool: Pool | undefined;
let dbError = '';
let api: APIRequestContext | undefined;

function requireDb(): void {
  test.skip(
    !pool || Boolean(dbError),
    dbError ||
      'E2E_DATABASE_URL не задан. Аудит-проверки требуют PostgreSQL (ТЗ §6).',
  );
}

async function fetchRows(action: string, entityId: string): Promise<AuditRow[]> {
  const result = await pool!.query<AuditRow>(
    `SELECT id, occurred_at, actor_type, actor_id, action, entity_type, entity_id,
            case_id, before, after, ip, user_agent, request_id, prev_hash, hash
       FROM public.audit_log
      WHERE action = $1 AND entity_id = $2
      ORDER BY occurred_at DESC, id DESC`,
    [action, entityId],
  );
  return result.rows;
}

async function waitForRow(action: string, entityId: string): Promise<AuditRow> {
  const deadline = Date.now() + 5_000;
  let lastCount = 0;

  while (Date.now() < deadline) {
    const rows = await fetchRows(action, entityId);
    lastCount = rows.length;
    if (rows.length > 0) return rows[0];
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  throw new Error(
    `В audit_log нет записи action=${action}, entity_id=${entityId} за 5 c (найдено ${lastCount}).`,
  );
}

test.describe('S1-QA-02: аудит-лог (ТЗ §6, §12)', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async () => {
    client = accountFor(getStore(), 'CLIENT');

    if (!config.databaseUrl) {
      dbError =
        'E2E_DATABASE_URL не задан — audit-тесты пропущены. Укажите подключение под app_role.';
      return;
    }

    pool = new Pool({ connectionString: config.databaseUrl, max: 2 });
    try {
      await pool.query('SELECT 1');
    } catch (error) {
      dbError = `Не удалось подключиться к E2E_DATABASE_URL: ${(error as Error).message}`;
      await pool.end().catch(() => undefined);
      pool = undefined;
      return;
    }

    if (!client) {
      dbError = 'Нет CLIENT-аккаунта из globalSetup.';
      await pool.end().catch(() => undefined);
      pool = undefined;
      return;
    }

    api = await playwrightRequest.newContext({
      baseURL: config.baseURL,
      extraHTTPHeaders: { Accept: 'application/json' },
    });

    // Мутации, которые должны оставить запись в audit_log:
    //  - регистрация клиента уже выполнена в globalSetup (REGISTER_CLIENT);
    //  - подтверждение email (VERIFY_EMAIL);
    //  - вход (LOGIN_SUCCESS);
    //  - запрос сброса пароля (PASSWORD_RESET_REQUESTED).
    const verify = await api.fetch(apiPath('/auth/verify-email'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'LegalTrack-E2E/1.0',
      },
      data: { email: client.email, code: '0000' },
    });
    if (![200, 409].includes(verify.status())) {
      throw new Error(
        `POST /auth/verify-email вернул ${verify.status()} — не удалось подготовить аудит-данные.`,
      );
    }

    const login = await api.fetch(apiPath('/auth/login'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'LegalTrack-E2E/1.0',
      },
      data: { email: client.email, password: client.password },
    });
    if (login.status() !== 200) {
      throw new Error(
        `POST /auth/login вернул ${login.status()} — не удалось подготовить аудит-данные.`,
      );
    }

    const forgot = await api.fetch(apiPath('/auth/password/forgot'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'LegalTrack-E2E/1.0',
      },
      data: { email: client.email },
    });
    if (forgot.status() !== 200) {
      throw new Error(
        `POST /auth/password/forgot вернул ${forgot.status()} — не удалось подготовить аудит-данные.`,
      );
    }
  });

  test.afterAll(async () => {
    await api?.dispose().catch(() => undefined);
    await pool?.end().catch(() => undefined);
  });

  test('мутация REGISTER_CLIENT: запись есть, diff корректен, email обезличен', async () => {
    requireDb();
    expect(client).toBeTruthy();

    const row = await waitForRow('REGISTER_CLIENT', client!.userId);
    expect(row.entity_type).toBe('USER');
    expect(row.entity_id).toBe(client!.userId);
    expect(row.actor_type).toBe('ANONYMOUS');
    expect(row.request_id).toBeTruthy();
    expect(row.before).toBeNull();

    const after = row.after ?? {};
    expect(after.role).toBe('CLIENT');
    expect(after.email).toBe('[REDACTED]');
    expect(after.clientCode).toBe(client!.clientCode);

    const payload = JSON.stringify(after);
    expect(payload).not.toContain(client!.email);
    expect(payload).not.toContain(client!.password);
    expect(payload).not.toMatch(/"email"\s*:\s*"[^"]+@/);
  });

  test('мутация VERIFY_EMAIL: запись есть, diff содержит только emailVerifiedAt', async () => {
    requireDb();

    const row = await waitForRow('VERIFY_EMAIL', client!.userId);
    const after = row.after ?? {};
    expect(after.emailVerifiedAt).toBeTruthy();
    expect(Object.keys(after)).toEqual(['emailVerifiedAt']);
  });

  test('мутация LOGIN_SUCCESS: запись есть, в diff нет пароля/token', async () => {
    requireDb();

    const row = await waitForRow('LOGIN_SUCCESS', client!.userId);
    const after = row.after ?? {};
    expect(after.ip).toBeTruthy();
    expect(typeof after.userAgent).toBe('string');

    const payload = JSON.stringify(after).toLowerCase();
    expect(payload).not.toContain('password');
    expect(payload).not.toContain('token');
    expect(payload).not.toContain(client!.email);
  });

  test('мутация PASSWORD_RESET_REQUESTED: email обезличен', async () => {
    requireDb();

    const row = await waitForRow('PASSWORD_RESET_REQUESTED', client!.userId);
    expect(row.after?.email).toBe('[REDACTED]');
    expect(JSON.stringify(row.after)).not.toContain(client!.email);
  });

  test('ни в одной записи аудита по пользователю нет ПДн/секретов', async () => {
    requireDb();

    const result = await pool!.query<Pick<AuditRow, 'action' | 'before' | 'after'>>(
      `SELECT action, before, after FROM public.audit_log WHERE entity_id = $1`,
      [client!.userId],
    );
    expect(result.rows.length).toBeGreaterThan(0);

    for (const row of result.rows) {
      const payload = JSON.stringify({ before: row.before, after: row.after });
      expect(payload, `ПДн в записи ${row.action}`).not.toContain(client!.email);
      expect(payload.toLowerCase(), `секрет в записи ${row.action}`).not.toContain(
        client!.password.toLowerCase(),
      );
      expect(payload, `сырой email в записи ${row.action}`).not.toMatch(
        /"email"\s*:\s*"[^"]+@/,
      );
    }
  });

  test('hash-цепочка: prev_hash ссылается на предыдущую запись', async () => {
    requireDb();

    const row = await waitForRow('REGISTER_CLIENT', client!.userId);
    expect(row.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(row.prev_hash).toMatch(/^[0-9a-f]{64}$/);

    const previous = await pool!.query<{ hash: string }>(
      `SELECT hash
         FROM public.audit_log
        WHERE (occurred_at, id) < ($1, $2)
        ORDER BY occurred_at DESC, id DESC
        LIMIT 1`,
      [row.occurred_at, row.id],
    );

    const expectedPrevHash = previous.rows[0]?.hash ?? '0'.repeat(64);
    expect(row.prev_hash, 'prev_hash должен совпадать с hash предыдущей записи').toBe(
      expectedPrevHash,
    );
  });

  test('UPDATE/DELETE audit_log запрещены прикладной роли', async () => {
    requireDb();

    const privileges = await pool!.query<{
      current_user: string;
      can_update: boolean;
      can_delete: boolean;
      can_insert: boolean;
    }>(
      `SELECT current_user,
              has_table_privilege(current_user, 'public.audit_log', 'UPDATE') AS can_update,
              has_table_privilege(current_user, 'public.audit_log', 'DELETE') AS can_delete,
              has_table_privilege(current_user, 'public.audit_log', 'INSERT') AS can_insert`,
    );
    const currentUser = privileges.rows[0];

    test.skip(
      currentUser.can_update || currentUser.can_delete,
      `Подключение под "${currentUser.current_user}" имеет UPDATE/DELETE на audit_log. ` +
        'Проверка неизменяемости пропущена, чтобы не испортить аудит. Подключитесь под app_role.',
    );
    expect(currentUser.can_insert, 'app_role должен иметь INSERT').toBe(true);

    const row = await waitForRow('REGISTER_CLIENT', client!.userId);

    await expect(
      pool!.query(
        `UPDATE public.audit_log SET action = 'E2E_TAMPERED' WHERE id = $1 AND occurred_at = $2`,
        [row.id, row.occurred_at],
      ),
    ).rejects.toThrow(/permission denied/i);

    await expect(
      pool!.query(`DELETE FROM public.audit_log WHERE id = $1 AND occurred_at = $2`, [
        row.id,
        row.occurred_at,
      ]),
    ).rejects.toThrow(/permission denied/i);

    const after = await pool!.query<{ action: string }>(
      `SELECT action FROM public.audit_log WHERE id = $1 AND occurred_at = $2`,
      [row.id, row.occurred_at],
    );
    expect(after.rows[0]?.action).toBe('REGISTER_CLIENT');
  });

  /**
   * Сквозная проверка «мутация → запись аудита» для документов.
   * Требует S3/MinIO, admin-токен и рабочий SMTP (Mailpit): backend шлёт письмо
   * о решении по верификации внутри той же бизнес-операции.
   */
  test('CREDENTIAL_UPLOADED и CREDENTIAL_APPROVED: записи на обе мутации', async ({ request }) => {
    requireDb();

    const localStore = getStore();
    const lawyer = accountFor(localStore, 'PRIVATE_LAWYER');
    const admin = accountFor(localStore, 'ADMIN');
    test.skip(!config.storage, 'Нужен S3/MinIO и E2E_S3=1');
    test.skip(!admin, 'Нет admin-токена: см. E2E_ADMIN_* в .env.example');
    test.skip(!lawyer, 'Нет токена PRIVATE_LAWYER');

    const upload = await send(request, {
      method: 'POST',
      path: '/me/credentials',
      token: lawyer!.accessToken,
      multipart: credentialMultipart('PRIVATE_LAWYER', `${localStore.runId}-audit`),
    });
    const uploadBody = await readBody(upload);
    expect(upload.status(), JSON.stringify(uploadBody)).toBe(201);
    const credentialId = uploadBody?.id as string;
    expect(credentialId).toBeTruthy();

    const uploadedRow = await waitForRow('CREDENTIAL_UPLOADED', credentialId);
    expect(uploadedRow.entity_type).toBe('CREDENTIAL');
    expect(uploadedRow.after?.type).toBe('ADVOCATE_LICENSE');

    const approve = await send(request, {
      method: 'POST',
      path: `/admin/verifications/${credentialId}/approve`,
      token: admin!.accessToken,
    });
    const approveBody = await readBody(approve);
    expect(approve.status(), JSON.stringify(approveBody)).toBe(201);

    const approvedRow = await waitForRow('CREDENTIAL_APPROVED', credentialId);
    expect(approvedRow.after?.status).toBe('APPROVED');
    expect(JSON.stringify(approvedRow.after)).not.toContain(lawyer!.email);
  });
});
