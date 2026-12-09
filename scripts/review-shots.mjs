/* Owner batch 1 screenshots: the old page (/) and the React app (/app) side by side, same company (FlowNest,
   made ready by the old page's demo setup A.demoCo, demo mode only), EN + AR, 1280 + 375, for the owner review batches (spec §5.6).
   Run from the repo root after `npm run build`:
   node scripts/review-shots.mjs <outDir> */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';

const out = process.argv[2];
mkdirSync(out, { recursive: true });
const PORT = 3102, base = `http://127.0.0.1:${PORT}`;
const db = path.join(mkdtempSync(path.join(tmpdir(), 'bp-shots-')), 's.db');
const server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(PORT), BRANDPILOT_DB: db, BRANDPILOT_DEMO: '1' }, stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(base + '/')).ok) break; } catch { /* not up */ } await wait(200); }
  const browser = await chromium.launch({ channel: 'msedge' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const W = [1280, 375];
  const shot = async (name) => { await wait(700); await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true }); console.log('shot', name); };

  /* signed out */
  for (const w of W) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto(base + '/'); await shot(`login-old-en-${w}`);
    await page.goto(base + '/app/login'); await shot(`login-new-en-${w}`);
  }

  /* an account; the old page's demo setup makes FlowNest and saves it */
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(base + '/app/login');
  const r = await page.evaluate(async () => (await fetch('/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'shots@example.com', password: 'password123' }) })).status);
  if (r !== 201 && r !== 200) throw new Error('register ' + r);
  await page.goto(base + '/');
  await page.waitForFunction(() => typeof S !== 'undefined' && S && S.companies && typeof A !== 'undefined' && demoOn());
  await page.evaluate(() => A.demoCo());
  await page.waitForFunction(() => Object.values(S.companies).some((c) => c.name === 'FlowNest' && c.findings.length));
  await wait(6000); // saves
  const list = await page.evaluate(async () => (await (await fetch('/api/companies')).json()).companies);
  const bay = list.find((x) => x.name === 'FlowNest');
  if (!bay) throw new Error('no FlowNest on the server: ' + JSON.stringify(list));
  const oldId = await page.evaluate(() => Object.keys(S.companies).find((k) => S.companies[k].name === 'FlowNest'));

  const views = [['dash', 'home'], ['onboard', 'sources'], ['know', 'company-info'], ['integ', 'data']];
  for (const lang of ['en', 'ar']) {
    for (const w of W) {
      await page.setViewportSize({ width: w, height: 900 });
      /* old page */
      await page.goto(base + '/');
      await page.waitForFunction((id) => typeof S !== 'undefined' && S && S.companies && !!S.companies[id], oldId);
      for (const [v, nm] of views) {
        await page.evaluate(([id, v, lang]) => { S.active = id; S.lang = lang; S.ui.view = v; S.ui.tag = false; R(); window.scrollTo(0, 0); }, [oldId, v, lang]);
        await shot(`${nm}-old-${lang}-${w}`);
      }
      /* React app */
      await page.evaluate(([id, lang]) => localStorage.setItem('brandpilot.app.v1', JSON.stringify({ lang, active: id })), [bay.id, lang]);
      for (const [v, nm] of views) {
        await page.goto(base + '/app/' + v);
        await page.waitForSelector('h1');
        await shot(`${nm}-new-${lang}-${w}`);
      }
    }
  }
  await browser.close();
} finally {
  server.kill();
}
