import { test, expect } from '@playwright/test';

/* Home, the Guide, the command menu and the FlowNest demo company, on the demo-mode server (project "demo"). */
const DOC = ['# Nile Clinics profile', '## About us', 'Nile Clinics runs three family clinics in Cairo and Giza since 2009.', '## Our services', 'Dental care for children and adults with same-day appointments.'].join('\n');

test('home: setup, reading, command menu, FlowNest demo, next step, Guide, Arabic', async ({ page }) => {
  await page.goto('/app/register');
  await page.getByLabel('Email').fill(`e2e-h-${Date.now()}@example.com`);
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Create account' }).click();

  // A new company: Home is in setup mode, with the company name field.
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Let’s get to know your business');
  await expect(page.getByLabel(/Company name/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guide', exact: true })).toHaveCount(0);

  // Pasting text runs the five visible reading steps, then shows what was found.
  await page.getByLabel('Your website — or any text about your business').fill(DOC);
  await page.getByRole('button', { name: /Add this text/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Reading your materials…' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'Here is what BrandPilot found' })).toBeVisible({ timeout: 15_000 });

  // Ctrl+K → Create FlowNest demo company: a ready company, Home in normal mode.
  await page.keyboard.press('Control+k');
  await page.getByRole('combobox').fill('flownest');
  await page.getByRole('option', { name: /Create FlowNest demo company/ }).click();
  await expect(page.getByLabel('Account and company')).toContainText('FlowNest');
  await expect(page.getByRole('heading', { level: 2, name: 'Ask about your marketing' })).toBeVisible();
  await expect(page.locator('.h7-st')).toHaveCount(3);

  // The next step from the server's recommendations, added to my tasks.
  const add = page.getByRole('button', { name: 'Add to my tasks' });
  const make = page.getByRole('button', { name: 'Create campaign' });
  await expect(add.or(make)).toBeVisible({ timeout: 20_000 });
  if (await add.isVisible()) {
    await add.click();
    await expect(page.getByText('Added to your tasks (Next steps → My tasks).')).toBeVisible();
  }

  // The Guide opens and closes.
  await page.getByRole('button', { name: 'Guide', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Guide' })).toContainText(/Your guide · \d of 7 steps done/);
  await page.getByRole('button', { name: 'Close the guide' }).click();
  await expect(page.getByRole('region', { name: 'Guide' })).toHaveCount(0);

  // Arabic: right to left, and Latin runs isolated.
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.gs-acct .em')).toHaveText('⁦FlowNest⁩');

  // No sideways scrolling at desktop and phone widths.
  for (const w of [1280, 375]) {
    await page.setViewportSize({ width: w, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)).toBe(true);
  }
});
