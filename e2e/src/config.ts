import * as fs from 'node:fs';
import * as path from 'node:path';

/**
 * Минимальный загрузчик .env без внешних зависимостей.
 * Переменные, уже заданные в окружении, имеют приоритет.
 */
const projectRoot = path.resolve(__dirname, '..');

function loadDotEnv(): void {
  const file = path.resolve(projectRoot, '.env');
  if (!fs.existsSync(file)) return;

  const content = fs.readFileSync(file, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const eq = line.indexOf('=');
    if (eq === -1) continue;

    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadDotEnv();

function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

const baseURL = stripTrailingSlashes(
  process.env.E2E_BASE_URL || process.env.BASE_URL || 'http://127.0.0.1:3000',
);

export const config = {
  baseURL,
  apiPrefix: '/api/v1',
  frontendURL: stripTrailingSlashes(
    process.env.E2E_FRONTEND_URL || 'http://localhost:5173',
  ),
  runId:
    process.env.E2E_RUN_ID ||
    `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
  password: process.env.E2E_PASSWORD || 'E2e!Passw0rd-2026',
  admin: {
    email: process.env.E2E_ADMIN_EMAIL || process.env.ADMIN_SEED_EMAIL || '',
    password: process.env.E2E_ADMIN_PASSWORD || process.env.ADMIN_SEED_PASSWORD || '',
    token: process.env.E2E_ADMIN_TOKEN || '',
    totpSecret: process.env.E2E_ADMIN_TOTP_SECRET || '',
  },
  databaseUrl: process.env.E2E_DATABASE_URL || process.env.DATABASE_URL || '',
  storage: process.env.E2E_S3 === '1',
  authDir: path.resolve(projectRoot, '.auth'),
  authFile: path.resolve(projectRoot, '.auth', 'tokens.json'),
} as const;

/** Путь к API-эндпоинту с глобальным префиксом /api/v1. */
export function apiPath(endpoint: string): string {
  return `${config.apiPrefix}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
}

/** Полный URL (для /health и /ready, которые исключены из глобального префикса). */
export function absoluteUrl(endpoint: string): string {
  return `${config.baseURL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
}
