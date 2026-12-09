import { test, expect } from '@playwright/test';

/* The Data screen's main path with the repository's sample exports (sample-data/). Demo results need a demo company
   and BRANDPILOT_DEMO=1; they are covered by the unit tests (DataScreen.test.tsx). */
test('data screen: import exports, tag posts, reload, remove, Arabic', async ({ page }) => {
  await page.goto('/app/register');
  await page.getByLabel('Email').fill(`e2e-d-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toBeVisible();

  await page.goto('/app/integ');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Data');
  await expect(page.locator('main')).toHaveAttribute('data-view', 'integ');
  const card = (name: string) => page.locator('section.src-c').filter({ has: page.getByRole('heading', { level: 2, name }) });

  // GA4 export on its card.
  await card('Google Analytics 4').getByLabel('Add a file').setInputFiles('sample-data/ga4.csv');
  await expect(page.getByText('1008 rows imported (2026-08-17 → 2026-11-08).')).toBeVisible();
  await expect(card('Google Analytics 4').getByText('Added')).toBeVisible();
  await expect(page.getByRole('heading', { level: 2, name: '1 of 6 sources added' })).toBeVisible();

  // A Facebook post export: its posts have no theme, so Tag posts opens.
  await card('Facebook Pages').getByLabel('Add a file').setInputFiles('sample-data/native/facebook-native.csv');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tag posts by theme');
  await expect(page.getByText('0 of 3 posts tagged')).toBeVisible();
  await page.getByLabel('Theme').first().selectOption({ label: 'No theme' });
  await expect(page.getByText('1 of 3 posts tagged')).toBeVisible();
  await page.getByRole('button', { name: 'Back to Data' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Data');

  // Saved on the server: a reload brings everything back.
  await expect(page.getByText('Saved', { exact: true })).toBeVisible();
  await page.reload();
  await expect(card('Facebook Pages').getByText('Added')).toBeVisible();
  await expect(card('Google Analytics 4').getByText(/^Last update:/)).toBeVisible();
  await card('Facebook Pages').getByLabel('More actions').click();
  await card('Facebook Pages').getByRole('button', { name: 'Tag posts' }).click();
  await expect(page.getByText('1 of 3 posts tagged')).toBeVisible();
  await page.getByRole('button', { name: 'Back to Data' }).click();

  // Remove the Facebook data after confirming.
  await card('Facebook Pages').getByLabel('More actions').click();
  await card('Facebook Pages').getByRole('button', { name: 'Remove data' }).click();
  await expect(page.getByRole('dialog')).toContainText('Remove all imported Facebook rows?');
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(card('Facebook Pages').getByText('Not added yet')).toBeVisible();

  // Arabic, right to left.
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('البيانات');
  /* Latin runs are isolated with LRI…PDI marks in Arabic (the old page's <bdi dir="ltr">) */
  await expect(page.getByRole('heading', { level: 2, name: /CRM/ })).toHaveText('تصدير العملاء / ⁦CRM⁩');

  // No sideways scrolling at desktop and phone widths, in Arabic and English.
  const noSideScroll = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  const widths = async () => {
    for (const w of [1280, 375]) {
      await page.setViewportSize({ width: w, height: 900 });
      await noSideScroll();
    }
    await page.setViewportSize({ width: 1280, height: 900 });
  };
  await widths();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Data');
  await widths();
});
