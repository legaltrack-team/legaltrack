import { defineConfig } from '@playwright/test';
import { config } from './src/config';

/**
 * API-only проект: браузеры не нужны, тесты ходят через request-контекст Playwright.
 * Workers=1 — матрица создаёт пользователей через /auth/register (лимит 5/мин на IP),
 * а аудит-тесты требуют предсказуемого порядка записей в audit_log.
 */
export default defineConfig({
  testDir: './tests',
  // UI-тесты запускаются отдельным конфигом playwright.ui.config.ts
  testIgnore: ['**/ui/**'],
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  globalSetup: require.resolve('./global-setup'),
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: config.baseURL,
    extraHTTPHeaders: { Accept: 'application/json' },
  },
});
