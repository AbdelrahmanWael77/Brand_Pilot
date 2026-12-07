/* Record golden outputs from the OLD page (public/index.html): runs its own functions in a real browser,
   so the React port can be tested against exactly what the old code does.
   Usage: npm run golden:record <module>   (cases in scripts/golden/cases/<module>.mjs → web/src/lib/golden/<module>.json)
   Each case: { fn, expr }. `expr` is a JavaScript expression evaluated in the old page with its globals
   (newCompany, applyDemo, extract, …) that returns { in: [...], out } (or a promise of it). Before every case Math.random is seeded
   (mulberry32, seed 1; a case may call __reseed() after its setup) and Date is fixed at 2026-12-07T10:00:00Z, so ids and dates are stable. */
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const mod = process.argv[2];
if (!mod) { console.error('usage: npm run golden:record <module>'); process.exit(1); }
const { cases } = await import(pathToFileURL(path.resolve('scripts/golden/cases', mod + '.mjs')).href);

const PORT = 3101;
const db = path.join(mkdtempSync(path.join(tmpdir(), 'bp-golden-')), 'g.db');
const server = spawn(process.execPath, ['server/index.js'], { env: { ...process.env, PORT: String(PORT), BRANDPILOT_DB: db, BRANDPILOT_DEMO: '1' }, stdio: 'ignore' });
const stop = () => server.kill();
try {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`http://127.0.0.1:${PORT}/`)).ok) break; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 200));
  }
  const browser = await chromium.launch(process.env.PW_CHROMIUM ? {} : { channel: 'msedge' });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.waitForFunction(() => typeof globalThis.newCompany === 'function' || typeof newCompany === 'function');
  const SEED = `(()=>{let a=1;globalThis.__reseed=()=>{a=1};Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
    const RD=globalThis.__RealDate||(globalThis.__RealDate=Date),FIX=Date.parse('2026-12-07T10:00:00Z');
    globalThis.Date=class extends RD{constructor(...a){super(...(a.length?a:[FIX]))}static now(){return FIX}};})();`;
  const out = [];
  for (const c of cases) {
    let r;
    try {
      r = await page.evaluate(`(()=>{${SEED};return Promise.resolve((()=>(${c.expr}))()).then((v)=>JSON.parse(JSON.stringify(v)))})()`);
    } catch (e) {
      throw new Error(`case ${out.length + 1} (${c.fn}) failed: ${String(e.message).split(/\r?\n/)[0]}`);
    }
    out.push({ fn: c.fn, ...r });
  }
  await browser.close();
  const file = path.join('web/src/lib/golden', mod + '.json');
  writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
  console.log(`wrote ${file}: ${out.length} cases`);
} finally {
  stop();
}
