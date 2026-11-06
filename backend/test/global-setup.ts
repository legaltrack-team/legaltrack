// path: backend/test/global-setup.ts
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { execSync } from 'child_process';
import * as path from 'path';

declare global {
  // eslint-disable-next-line no-var
  var __DB_CONTAINER__: StartedPostgreSqlContainer;
}

const DB = 'legaltrack_test';
// Пароли только для одноразового тестового контейнера
const SUPERUSER_PW = 'postgres_test_pw';
const MIGRATOR_PW = 'migrator_test_pw';
const APP_ROLE_PW = 'app_role_test_pw';

export default async () => {
  console.log('\n[E2E Setup] Поднимаем PostgreSQL 16 через Testcontainers...');

  const container = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase(DB)
    .withUsername('postgres') // суперпользователь контейнера: нужен только init-скрипту
    .withPassword(SUPERUSER_PW)
    // тот же скрипт, что и в docker-compose: создаёт migrator и app_role
    .withEnvironment({ MIGRATOR_PASSWORD: MIGRATOR_PW, APP_ROLE_PASSWORD: APP_ROLE_PW })
    .withCopyFilesToContainer([
      {
        source: path.resolve(process.cwd(), 'docker/init-roles.sh'),
        target: '/docker-entrypoint-initdb.d/01-init-roles.sh',
        mode: 0o755,
      },
    ])
    .start();

  // Сохраняем ссылку на контейнер глобально, чтобы потом его остановить
  global.__DB_CONTAINER__ = container;

  const hostPort = `${container.getHost()}:${container.getMappedPort(5432)}`;
  const migratorUrl = `postgresql://migrator:${MIGRATOR_PW}@${hostPort}/${DB}?schema=public`;
  const appUrl = `postgresql://app_role:${APP_ROLE_PW}@${hostPort}/${DB}?schema=public`;

  // Защита: тесты никогда не должны трогать dev-БД
  if (!migratorUrl.includes(`/${DB}?`)) {
    throw new Error(`[E2E Setup] Подозрительный URL миграций: ${migratorUrl}`);
  }

  // Prisma CLI (prisma.config.ts) читает MIGRATE_DATABASE_URL, приложение и сид читают DATABASE_URL.
  // Значения из process.env важнее .env (dotenv существующие переменные не перезаписывает).
  process.env.MIGRATE_DATABASE_URL = migratorUrl;
  process.env.DATABASE_URL = appUrl;

  console.log(`[E2E Setup] База поднята (${hostPort}/${DB}). Накатываем миграции под migrator...`);
  execSync('npx prisma migrate deploy', { env: process.env, stdio: 'inherit' });

  console.log('[E2E Setup] Запускаем seed (под app_role)...');
  execSync('npx prisma db seed', { env: process.env, stdio: 'inherit' });

  console.log('[E2E Setup] Тестовая БД готова к работе.');
};
