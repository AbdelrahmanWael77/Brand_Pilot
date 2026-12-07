import { defineConfig, devices } from '@playwright/test';

/* Browser checks of the React app against a real server on its own port and its own throw-away database. */
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: { baseURL: 'http://127.0.0.1:3100', trace: 'retain-on-failure' },
  /* The machine's Microsoft Edge (Chromium): no browser download needed. Set PW_CHROMIUM=1 to use Playwright's own Chromium. */
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], ...(process.env.PW_CHROMIUM ? {} : { channel: 'msedge' }) } }],
  webServer: {
    command: 'node e2e/fresh-db.js && npm run build && node server/index.js',
    url: 'http://127.0.0.1:3100/app/',
    env: { PORT: '3100', BRANDPILOT_DB: 'data/e2e.db' },
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
