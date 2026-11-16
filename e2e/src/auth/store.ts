import * as fs from 'node:fs';
import { config } from '../config';

export type Role =
  | 'GUEST'
  | 'CLIENT'
  | 'PRIVATE_LAWYER'
  | 'FIRM'
  | 'FIRM_LAWYER'
  | 'ADMIN';

export interface Account {
  role: Role;
  email: string;
  password: string;
  userId: string;
  accessToken: string;
  refreshToken?: string;
  clientCode?: string;
}

export interface AuthStore {
  runId: string;
  createdAt: string;
  accounts: Partial<Record<Role, Account>>;
  /** Временный токен админа из login (живёт 5 минут) — для проверок /auth/2fa. */
  adminTempToken?: string;
  adminTempIssuedAt?: string;
  adminTotpSecret?: string;
  warnings: string[];
}

export function writeStore(store: AuthStore): void {
  fs.mkdirSync(config.authDir, { recursive: true });
  fs.writeFileSync(config.authFile, JSON.stringify(store, null, 2), { mode: 0o600 });
}

export function readStore(): AuthStore {
  if (!fs.existsSync(config.authFile)) {
    throw new Error(
      `Не найден ${config.authFile}. Запустите тесты через Playwright (globalSetup создаёт токены).`,
    );
  }
  return JSON.parse(fs.readFileSync(config.authFile, 'utf8')) as AuthStore;
}

let cachedStore: AuthStore | undefined;

/**
 * Ленивое чтение: файл создаёт globalSetup, а тестовые файлы импортируются
 * ДО его запуска (в т.ч. при `playwright test --list`).
 */
export function getStore(): AuthStore {
  cachedStore ??= readStore();
  return cachedStore;
}

/** GUEST токена не имеет; для остальных ролей — Bearer access token, если заведён. */
export function tokenFor(store: AuthStore, role: Role): string | undefined {
  if (role === 'GUEST') return undefined;
  return store.accounts[role]?.accessToken;
}

export function accountFor(store: AuthStore, role: Role): Account | undefined {
  return store.accounts[role];
}
