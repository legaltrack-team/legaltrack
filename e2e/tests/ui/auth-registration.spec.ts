import { test, expect } from '@playwright/test';

/**
 * S1-QA-01: UI регистрации.
 * Проверяем ровно критерии приёмки: чекбокс согласия, ссылки на /terms и /privacy,
 * ошибки у полей. Страницы в S1 — клиентская валидация, backend для них не нужен.
 */
test.describe('S1-QA-01: UI регистрации клиента', () => {
  test('чекбокс согласия блокирует кнопку до подтверждения', async ({ page }) => {
    await page.goto('/register/client');
    await expect(page.getByRole('heading', { name: 'Регистрация клиента' })).toBeVisible();

    const consent = page.locator('input[name="consent"]');
    const submit = page.getByRole('button', { name: 'Зарегистрироваться' });

    await expect(consent).toBeVisible();
    await expect(consent).not.toBeChecked();
    await expect(submit).toBeDisabled();

    await consent.check();
    await expect(consent).toBeChecked();
    await expect(submit).toBeEnabled();

    await consent.uncheck();
    await expect(submit).toBeDisabled();
  });

  test('ссылки на /terms и /privacy ведут на юридические страницы', async ({ page }) => {
    await page.goto('/register/client');

    const footer = page.locator('footer');
    const terms = footer.getByRole('link', { name: 'Пользовательское соглашение' });
    const privacy = footer.getByRole('link', {
      name: 'Политика обработки персональных данных',
    });

    await expect(terms).toHaveAttribute('href', '/terms');
    await expect(privacy).toHaveAttribute('href', '/privacy');

    // В тексте согласия тоже есть ссылка на политику.
    await expect(page.locator('.consent-link[href="/privacy"]')).toHaveAttribute(
      'href',
      '/privacy',
    );

    await terms.click();
    await expect(page).toHaveURL(/\/terms$/);
    await expect(
      page.getByRole('heading', {
        name: 'Пользовательское соглашение платформы LegalTrack',
      }),
    ).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/register\/client$/);

    await page
      .locator('footer')
      .getByRole('link', { name: 'Политика обработки персональных данных' })
      .click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(
      page.getByRole('heading', {
        name: 'Политика обработки персональных данных платформы LegalTrack',
      }),
    ).toBeVisible();
  });

  test('пустая форма показывает ошибки у полей', async ({ page }) => {
    await page.goto('/register/client');
    await page.locator('input[name="consent"]').check();
    await page.getByRole('button', { name: 'Зарегистрироваться' }).click();

    await expect(page.getByRole('alert')).toContainText('Проверьте поля');

    await expect(page.locator('#full-name')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#full-name-error')).toHaveText('Укажите ФИО');
    await expect(page.locator('#email')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#email-error')).toHaveText('Укажите email');
    await expect(page.locator('#password')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#password-error')).toHaveText('Укажите пароль');
  });

  test('некорректный email — ошибка только у email, успешный submit показывает результат', async ({
    page,
  }) => {
    await page.goto('/register/client');
    await page.locator('input[name="consent"]').check();

    await page.locator('#full-name').fill('Иван Иванов');
    await page.locator('#email').fill('bad-email');
    await page.locator('#password').fill('Passw0rd!');
    await page.getByRole('button', { name: 'Зарегистрироваться' }).click();

    await expect(page.locator('#email-error')).toHaveText('Укажите email');
    await expect(page.locator('#full-name-error')).toHaveCount(0);
    await expect(page.locator('#password-error')).toHaveCount(0);

    await page.locator('#email').fill('e2e-ui@example.com');
    await page.getByRole('button', { name: 'Зарегистрироваться' }).click();

    await expect(page.getByText(/Данные заполнены/)).toBeVisible();
  });

  test('открывается полный текст согласия', async ({ page }) => {
    await page.goto('/register/client');
    await page.getByRole('button', { name: 'полном тексте согласия' }).click();

    const dialog = page.getByRole('dialog', {
      name: 'Согласие на обработку персональных данных',
    });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Срок согласия');
  });
});

test.describe('S1-QA-01: UI регистрации юриста и конторы', () => {
  test('юрист: согласие и обязательные поля', async ({ page }) => {
    await page.goto('/register/lawyer');
    await expect(page.getByRole('heading', { name: 'Регистрация юриста' })).toBeVisible();

    const submit = page.getByRole('button', { name: 'Зарегистрироваться' });
    await expect(submit).toBeDisabled();
    await page.locator('input[name="consent"]').check();
    await expect(submit).toBeEnabled();
    await submit.click();

    await expect(page.getByRole('alert')).toContainText('Проверьте поля');
    await expect(page.locator('#full-name-error')).toHaveText('Укажите ФИО');
    await expect(page.locator('#email-error')).toHaveText('Укажите email');
    await expect(page.locator('#password-error')).toHaveText('Укажите пароль');
    await expect(page.locator('#spheres-error')).toHaveText('Выберите хотя бы одну сферу');
    await expect(page.locator('#document-type-error')).toHaveText(
      'Выберите тип документа',
    );
  });

  test('контора: согласие и ошибка УНП', async ({ page }) => {
    await page.goto('/register/firm');
    await expect(page.getByRole('heading', { name: 'Регистрация конторы' })).toBeVisible();

    const submit = page.getByRole('button', { name: 'Зарегистрироваться' });
    await expect(submit).toBeDisabled();
    await page.locator('input[name="consent"]').check();
    await submit.click();

    await expect(page.getByRole('alert')).toContainText('Проверьте поля');
    await expect(page.locator('#unp-error')).toHaveText('УНП — 9 цифр');
  });
});

test.describe('S1-QA-01: мобильная ширина 360px', () => {
  test.use({ viewport: { width: 360, height: 800 } });

  test('чекбокс согласия и ссылки доступны на 360px', async ({ page }) => {
    await page.goto('/register/client');

    await expect(page.getByRole('heading', { name: 'Регистрация клиента' })).toBeVisible();
    await expect(page.locator('input[name="consent"]')).toBeVisible();
    await expect(
      page.locator('footer').getByRole('link', { name: 'Пользовательское соглашение' }),
    ).toBeVisible();
    await expect(
      page
        .locator('footer')
        .getByRole('link', { name: 'Политика обработки персональных данных' }),
    ).toBeVisible();
  });
});
