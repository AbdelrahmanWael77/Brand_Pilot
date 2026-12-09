import { defineConfig, devices } from '@playwright/test';

/* Browser checks of the React app against real servers on their own ports and throw-away databases. The "demo"
   project runs on a second server in demo mode (BRANDPILOT_DEMO=1) for the specs that need the FlowNest demo. */
const browser = { ...devices['Desktop Chrome'], ...(process.env.PW_CHROMIUM ? {} : { channel: 'msedge' as const }) };
const DEMO = /(home|_probe)\.spec\.ts/;
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { trace: 'retain-on-failure' },
  /* The machine's Microsoft Edge (Chromium): no browser download needed. Set PW_CHROMIUM=1 to use Playwright's own Chromium. */
  projects: [
    { name: 'chromium', testIgnore: DEMO, use: { ...browser, baseURL: 'http://127.0.0.1:3100' } },
    { name: 'demo', testMatch: DEMO, use: { ...browser, baseURL: 'http://127.0.0.1:3104' } },
  ],
  webServer: [
    {
      command: 'node e2e/fresh-db.js && npm run build && node server/index.js',
      url: 'http://127.0.0.1:3100/app/',
      env: { PORT: '3100', BRANDPILOT_DB: 'data/e2e.db' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      /* waits for the build above: it starts once web/dist exists (the url check retries) */
      command: 'node e2e/fresh-db.js e2e-demo && node server/index.js',
      url: 'http://127.0.0.1:3104/app/',
      env: { PORT: '3104', BRANDPILOT_DB: 'data/e2e-demo.db', BRANDPILOT_DEMO: '1' },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
