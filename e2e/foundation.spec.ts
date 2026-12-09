import { test, expect } from '@playwright/test';

test('foundation: register, company, Arabic, reload, sign out', async ({ page, request }) => {
  await page.goto('/app/register');
  await page.getByLabel('Email').fill(`e2e-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();

  // Signed in: the main menu, and the first company created for the user in the account card.
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toBeVisible();
  await expect(page.getByLabel('Account and company')).toContainText('My company');
  await expect(page.locator('main')).toHaveAttribute('data-view', 'dash');

  // The fonts ship with the app (no font service): they load from /vendor/fonts under /app too.
  const fontLoaded = await page.evaluate(async () => {
    await document.fonts.load('16px "Plus Jakarta Sans"', 'BrandPilot');
    return [...document.fonts].some((f) => f.family.includes('Plus Jakarta Sans') && f.status === 'loaded');
  });
  expect(fontLoaded).toBe(true);

  // Arabic from the header button, right to left, kept after a reload with the company still there.
  await page.getByRole('banner').getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByLabel('الحساب والشركة')).toContainText('My company');

  // Sign out from the account menu → the sign-in screen, still in Arabic.
  await page.getByLabel('الحساب والشركة').click();
  await page.getByRole('menuitem', { name: 'تسجيل الخروج' }).click();
  await expect(page).toHaveURL(/\/app\/login$/);
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('تسجيل الدخول');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');

  // The old page is untouched at /.
  expect(await (await request.get('/')).text()).toContain('BrandPilot — Marketing Intelligence');
});
