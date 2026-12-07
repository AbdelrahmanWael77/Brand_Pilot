import { test, expect } from '@playwright/test';

test('foundation: register, company, Arabic, reload, sign out', async ({ page, request }) => {
  await page.goto('/app/register');
  await page.getByLabel('Email').fill(`e2e-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();

  // Signed in: the sidebar, with the first company created for the user.
  await expect(page.getByRole('navigation', { name: 'Your path' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Company' })).toHaveValue(/.+/);
  await expect(page.getByRole('combobox', { name: 'Company' }).locator('option:checked')).toHaveText('My company');
  await expect(page.getByTestId('not-moved')).toBeVisible();

  // Arabic, right to left, kept after a reload with the company still there.
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('combobox', { name: 'الشركة' }).locator('option:checked')).toHaveText('My company');

  // Sign out → the sign-in screen, still in Arabic.
  await page.locator('.gs-acct summary').click();
  await page.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await expect(page).toHaveURL(/\/app\/login$/);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('تسجيل الدخول');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

  // The old page is untouched at /.
  expect(await (await request.get('/')).text()).toContain('BrandPilot — Marketing Intelligence');
});
