// path: backend/test/global-setup.ts
import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { execSync } from 'child_process';

declare global {
  var __DB_CONTAINER__: StartedPostgreSqlContainer;
}

export default async () => {
  console.log('\n[E2E Setup] Поднимаем PostgreSQL 16 через Testcontainers...');

  const container = await new PostgreSqlContainer('postgres:16-alpine')
    .withDatabase('legaltrack_test')
    .withUsername('migrator')
    .withPassword('migrator_password')
    .start();

  // Сохраняем ссылку на контейнер глобально, чтобы потом его остановить
  global.__DB_CONTAINER__ = container;

  const dbUri = container.getConnectionUri();
  process.env.DATABASE_URL = dbUri;

  console.log('[E2E Setup] База поднята. Накатываем миграции...');
  execSync('npx prisma migrate deploy', { env: process.env, stdio: 'inherit' });

  console.log('[E2E Setup] Запускаем seed...');
  execSync('npx prisma db seed', { env: process.env, stdio: 'inherit' });

  console.log('[E2E Setup] Тестовая БД готова к работе.');
};
