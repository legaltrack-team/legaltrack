import { test, expect } from '@playwright/test';

test('главная страница открывается', async ({ page }) => {
  await page.goto('/');
  // Проверяем, что на странице есть наш заголовок из CatalogPage.vue
  await expect(page.locator('h1')).toContainText('Каталог юристов');
});