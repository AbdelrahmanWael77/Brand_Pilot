import { test, expect } from '@playwright/test';

/* A structured document: the rules engine files each line under its heading (like a pasted company profile). */
const DOC = [
  '# Nile Clinics profile',
  '## About us',
  'Nile Clinics runs three family clinics in Cairo and Giza since 2009.',
  'Every clinic is open seven days a week for walk-in visits.',
  '## Our services',
  'Dental care for children and adults with same-day appointments.',
  'Skin care and dermatology consultations for the whole family.',
  '## Pricing',
  'We are the best clinic in Egypt with 10,000+ happy customers.',
].join('\n');

test('company screens: add a source, review facts, evidence, publish, reload, Arabic', async ({ page }) => {
  await page.goto('/app/register');
  await page.getByLabel('Email').fill(`e2e-k-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('navigation', { name: 'Main menu' })).toBeVisible();

  // Company → Sources: paste a document; the rules engine finds the facts after 500 ms.
  await page.goto('/app/onboard');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Company sources');
  await page.getByLabel('Your website — or any text about your business').fill(DOC);
  await page.getByRole('button', { name: /Add this text/ }).click();
  await expect(page.getByText('Nile Clinics profile', { exact: true })).toBeVisible();
  await expect(page.getByText(/new finding\(s\) extracted from your sources/)).toBeVisible();

  // A picture goes to creative assets.
  await page.getByRole('button', { name: /Add a source/ }).click();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.getByLabel(/Add files/).setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByText('Creative assets')).toBeVisible();

  // Company info: confirm one, dismiss one and bring it back.
  await page.getByRole('button', { name: /Review \d+ in Company info/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Company info');
  const overview = page.locator('#ks-overview');
  await overview.locator('li.kp-p').first().getByRole('button', { name: 'Confirm' }).click();
  await expect(overview.locator('li.kp-c')).toHaveCount(1);
  const pend = overview.locator('li.kp-p').first();
  const dismissedText = await pend.locator('.kr-t').innerText();
  await pend.getByRole('button', { name: 'Dismiss' }).click();
  await page.getByText(/^Dismissed \(1\)$/).click();
  await page.locator('.kdis').getByRole('button', { name: 'Restore' }).click();
  await expect(overview.getByText(dismissedText)).toBeVisible();

  // The evidence drawer shows the quote inside its source.
  await overview.locator('li.kp-p').first().getByRole('button', { name: 'Evidence & edit' }).click();
  const drawer = page.getByRole('dialog', { name: 'Check this statement' });
  await expect(drawer.locator('.kev-ctx mark')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();

  // Publish a version.
  await page.getByRole('button', { name: 'Publish v1' }).click();
  await expect(page.locator('.kv-n')).toHaveText('v1');

  // Reload: the approval is kept and recorded on the server with who approved it.
  await page.waitForTimeout(1500);
  await page.reload();
  await expect(overview.locator('li.kp-c')).toHaveCount(1);
  await overview.locator('li.kp-c').first().getByRole('button', { name: /Details/ }).click();
  await expect(page.locator('[data-appr="recorded"]')).toContainText(/Approved by e2e-k-.*@example\.com on \d{4}-\d{2}-\d{2} · review by \d{4}-\d{2}-\d{2}/);
  await page.keyboard.press('Escape');

  // Arabic, right to left.
  await page.getByRole('banner').getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('معلومات الشركة');
  await expect(page.getByRole('heading', { level: 2, name: 'من أنتم' })).toBeVisible();
});
