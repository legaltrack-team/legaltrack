import { defineConfig, devices } from '@playwright/test';
import { config } from './src/config';

/**
 * UI-тесты регистрации (S1-QA-02): чекбокс согласия, ссылки /terms и /privacy,
 * ошибки у полей. Backend не нужен — страницы регистрации в S1 работают на
 * локальной валидации Vue. Нужен запущенный Vite (поднимается webServer'ом).
 */
export default defineConfig({
  testDir: './tests/ui',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report-ui', open: 'never' }],
  ],
  use: {
    baseURL: config.frontendURL,
    trace: 'retain-on-failure',
    locale: 'ru-RU',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // e2e запускается из папки e2e, frontend лежит рядом.
    command: 'npm --prefix ../frontend run dev -- --port 5173 --strictPort',
    url: config.frontendURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
