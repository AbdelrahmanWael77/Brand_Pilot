# Refactor Plan 1: Foundation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stand up the React + Vite + TypeScript app at `/app` with sign-in, company switching, saving and English/Arabic, plus the `shared/` folder and the test wiring every later plan builds on.

**Architecture:** A separate React app in `web/`, in the same repo and the same `package.json`, talks to the existing Express API. In development it runs on the Vite dev server with a proxy; once built, Express serves it from `web/dist` at `/app`. Company data stays one blob per company (`GET/PUT /api/companies/:id/state`), held in a Zustand store and saved with an 800 ms debounce. `shared/` holds TypeScript that both the server (through Node's type stripping) and the web app import.

**Tech Stack:** Node ≥ 22.18, Express 5, `node:sqlite`, React 19, React Router 7 (`react-router`), Zustand, Vite, Vitest + Testing Library + jsdom, Playwright, TypeScript (≥ 5.8).

**Spec:** `docs/superpowers/specs/2026-12-07-react-refactor-design.md`

**Scope of this plan:** spec §5.1–5.5, §5.8 (only the move of `compare.js`), §5.9, and §5.6 step 1 (shell, sign-in/register, company create/switch). Onboarding, every other screen and the backend layering (§5.7) come in later plans. Each screen not yet moved shows a "not moved yet" panel linking to the old page.

## Global Constraints

- One `package.json` at the repo root; `engines.node` becomes `">=22.18"`.
- Libraries are limited to: `react`, `react-dom`, `react-router`, `zustand` (dependencies); `vite`, `@vitejs/plugin-react`, `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `@playwright/test` (devDependencies). Anything else needs a reason recorded in `IMPLEMENTATION_STATUS.md`.
- `public/index.html` and `public/*.js` are frozen: no edits in this plan.
- API shapes do not change. Additions only.
- `shared/**/*.ts` uses erasable syntax only (no `enum`, `namespace` or parameter properties) and explicit `.ts` import paths.
- The React app's preferences are stored in `localStorage` under the key `brandpilot.app.v1` as `{ "lang": "en" | "ar", "active": "<company id>" }`. When that key is missing, the language falls back to the old page's key, `brandpilot.lang`.
- Company saves PUT the body `JSON.stringify({ name, state })` exactly as the old page does: `name` is the trimmed company name or `"Untitled"`, cut to 120 characters, and `state.currency` defaults to `"EGP"`.
- Components reuse the old page's CSS class names. The CSS is copied unchanged, not edited.
- All visible text is bilingual through `L(en, ar)`, and the Arabic is copied from the old page wherever the old page has the same text.
- Tests: no tested behaviour is lost. Every task reports pass counts for `test:node`, `test:web` and `typecheck`.
- After every task, update `IMPLEMENTATION_STATUS.md` and prepend a dated line to `NEXT_AGENT_PROMPT.md` (rules in `AGENTS.md`).

## Review Focus

1. **Closing the tab or signing out with an unsaved edit.** The edit must still reach the server: it is flushed with `keepalive` when the body is under 60,000 characters. Pinned in Task 4.
2. **A company saved by the old page with fields the React app doesn't know.** Saving from React must keep them unchanged. Pinned in Task 4.
3. **A session that expires mid-use (401).** The user lands on the sign-in screen, with no blank page and no reload loop. Pinned in Tasks 3 and 6.
4. **Arabic before sign-in.** The sign-in screen honours the saved language, sets `dir="rtl"`, and the language survives a reload. Pinned in Tasks 5 and 7.
5. **The server is unreachable at start-up.** The user sees the network error with a Retry button, not an empty page. Pinned in Task 6.

---

### Task 1: `shared/compare.ts` and TypeScript checking

**Files:**
- Create: `shared/compare.ts`, `tsconfig.json`
- Modify: `server/channels.js:7-14` (replace the `vm` loading), `test/compare.test.js` (run every test against both copies), `package.json` (scripts, engines, devDependencies)

**Interfaces:**
- Produces: `shared/compare.ts` exports `SOCIAL`, `COLS`, `MIN`, `EDGE`, `RANK`, `short`, `leadCol`, `ga4Col`, `measure`, `rank`, `coverage`, `findings`, `compare`, and `BPCompare` (an object holding all of them, the same shape as `window.BPCompare`). `server/channels.js` keeps exporting `BPCompare`.
- Produces: the npm scripts `test:node` = `node --test "test/**/*.test.js"`, `typecheck` = `tsc -p tsconfig.json`, and `test` = `npm run test:node && npm run typecheck`.

- [ ] **Step 1: Record the baseline.** Run `npm test` and write down the pass count (expected: 620 passing, 0 failing). Every later count is compared with it.
- [ ] **Step 2: Make `test/compare.test.js` run each test against both copies.** Load the vm copy as today, plus `const { BPCompare: S } = await import('../shared/compare.ts')`. Wrap every existing `test(...)` in `for (const [name, B] of [['public/compare.js', V], ['shared/compare.ts', S]])` and prefix each title with `${name}: `. Keep every assertion unchanged, and keep comparing through `J()`.
- [ ] **Step 3: Run it and check it fails.** `node --test test/compare.test.js` should fail with `ERR_MODULE_NOT_FOUND` for `shared/compare.ts`.
- [ ] **Step 4: Port `public/compare.js` to `shared/compare.ts`.** Copy the logic line for line as ES module exports, and keep every name and behaviour. Type rows as `type Row = Record<string, unknown>`. Use `Record<string, number | null>` for the metric maps. Don't use `any`.
- [ ] **Step 5: Add `tsconfig.json`.** Use `"include": ["shared/**/*.ts"]` and these compilerOptions: `target ES2023`, `module NodeNext`, `moduleResolution NodeNext`, `strict`, `noEmit`, `allowImportingTsExtensions`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `skipLibCheck`, `types ["node"]`. Add the `typescript` and `@types/node` devDependencies, the three scripts above, and `engines.node` `">=22.18"`.
- [ ] **Step 6: Switch `server/channels.js` to `import { BPCompare } from '../shared/compare.ts'` and remove the `vm` and `readFileSync` lines.** Re-export `BPCompare` so its importers don't change.
- [ ] **Step 7: Verify.** Run `npm test`. Expected: the baseline count plus 11, since the 11 compare tests now run twice; 0 failing; `tsc` prints nothing.
- [ ] **Step 8: Commit.** Message: `Shared compare module used by the server; TypeScript check`.

### Task 2: React app scaffold, served at `/app`

**Files:**
- Create: `web/index.html`, `web/vite.config.ts`, `web/tsconfig.json`, `web/src/main.tsx`, `web/src/App.tsx`, `web/src/test/setup.ts`, `web/src/App.test.tsx`, `scripts/dev.js`, `test/webServe.test.js`
- Modify: `server/app.js:35` (new `webDist` option) and `server/app.js:120-123` (serving), `package.json`, `.gitignore` (add `web/dist/`)

**Interfaces:**
- Produces: `createApp({ webDist })`. The default is `<repo>/web/dist`. When `webDist/index.html` exists, Express serves the folder at `/app/`, and any `/app/...` path **without a file extension** gets `index.html`. A missing asset (a path with an extension) is a 404.
- Produces: the scripts `dev` (`node scripts/dev.js`, which runs `node --watch server/index.js` and `vite --config web/vite.config.ts` together and stops both on Ctrl+C), `dev:server`, `build` (`vite build --config web/vite.config.ts`), `test:web` (`vitest run --config web/vite.config.ts`). `typecheck` becomes `tsc -p tsconfig.json && tsc -p web/tsconfig.json`, and `test` becomes `npm run test:node && npm run test:web && npm run typecheck`.
- Vite: `root` = `web`, `base` = `/app/`, `server.port` 5173 with `server.proxy` `{ '/api': 'http://localhost:3000' }`, `build.outDir` = `dist`, Vitest `environment: 'jsdom'`, `setupFiles: ['src/test/setup.ts']` (setup imports `@testing-library/jest-dom/vitest`).

- [ ] **Step 1: Write `test/webServe.test.js`.** Follow the existing server-test pattern. Use a temp folder holding `index.html` = `<p>WEB-OK</p>` and `a.js`, passed as `webDist`.
  - `GET /app/` → 200, body contains `WEB-OK`
  - `GET /app/knowledge/x` → 200, body contains `WEB-OK`
  - `GET /app/a.js` → 200
  - `GET /app/missing.js` → 404
  - `GET /` → 200 and still the old page (body contains `BrandPilot — Marketing Intelligence`)
  - with a `webDist` that has no `index.html`, `GET /app/` → 404
- [ ] **Step 2: Run it and check it fails.** `node --test test/webServe.test.js` should fail on the `/app/` tests.
- [ ] **Step 3: Implement the serving in `server/app.js`.** Add it next to the existing static serving, before the `/api` 404.
- [ ] **Step 4: Run it and check it passes.**
- [ ] **Step 5: Write `web/src/App.test.tsx`.** Test name: `renders the app root`. Render `<App />` and expect an element with `data-testid="app-root"`.
- [ ] **Step 6: Add the Vite/React files, the dependencies and the scripts, so the test passes.** `web/index.html` takes its `<title>`, favicon link and Google Fonts links from `public/index.html` lines 1–10, plus `<div id="root">`.
- [ ] **Step 7: Verify.** `npm test` passes, with `test:web` 1 passing. `npm run build` creates `web/dist/index.html`. With `npm start`, `http://localhost:3000/app/` serves the app and `http://localhost:3000/` still serves the old page.
- [ ] **Step 8: Commit.** Message: `React + Vite app scaffold served at /app`.

### Task 3: Language helpers, icons and API client

**Files:**
- Create: `web/src/i18n/lang.ts`, `web/src/i18n/lang.test.ts`, `web/src/ui/icons.ts`, `web/src/ui/Icon.tsx`, `web/src/ui/Icon.test.tsx`, `web/src/api/client.ts`, `web/src/api/client.test.ts`, `web/src/api/endpoints.ts`

**Interfaces:**
- Produces (`lang.ts`):
  - `type Lang = 'en' | 'ar'`
  - `pick(lang: Lang, en: string, ar?: string): string`, which returns `ar` only when `lang === 'ar'` and `ar` is non-empty
  - `applyDocumentLang(lang: Lang): void`, which sets `<html lang>` and `dir` to `rtl`/`ltr`
  - `loadPrefs(): { lang: Lang; active: string }`
  - `savePrefs(p: { lang: Lang; active: string }): void`
- Produces (`Icon.tsx`): `<Icon name: string size?: number = 18 />`, the same SVG as the old `ic()`. Class `i`, plus `flip` for `next` and `out`. `ICONS` in `icons.ts` is the `IC` object from `public/index.html:2704`, copied unchanged.
- Produces (`client.ts`):
  - `class ApiError extends Error { status: number; code?: string; retryAfter: number }`
  - `setUnauthorizedHandler(fn: () => void): void`
  - `api<T>(method: 'GET'|'POST'|'PUT'|'DELETE', url: string, body?: unknown, opts?: { keepalive?: boolean }): Promise<T>`. A string body is sent as-is; anything else is JSON. A 401 calls the handler and then throws.
- Produces (`endpoints.ts`):
  - types `User { id: string; email: string }`, `CompanyRow { id: string; name: string; role: string }`, `PutStateResult { ok: true; updatedAt: string; knowledge?: { downgraded?: string[] } }`
  - functions:
    - `getMe(): Promise<User | null>` uses `fetch` directly and returns `null` on 401, without calling the handler
    - `login(email, password): Promise<User>`
    - `register(email, password): Promise<User>`
    - `logout(): Promise<void>`
    - `listCompanies(): Promise<CompanyRow[]>`
    - `createCompany(name: string): Promise<CompanyRow>`
    - `getState(id: string): Promise<Record<string, unknown> | null>`
    - `putState(id: string, body: string, keepalive?: boolean): Promise<PutStateResult>`
  - URLs as in `server/auth.js` and `server/companies.js`.

- [ ] **Step 1: Write the tests.**
  - `lang.test.ts`:
    - `pick: Arabic only when lang is ar and text is given` (`pick('ar','Home','الرئيسية') === 'الرئيسية'`, `pick('ar','Home') === 'Home'`, `pick('en','Home','الرئيسية') === 'Home'`)
    - `applyDocumentLang sets dir and lang` (after `'ar'`: `document.documentElement.dir === 'rtl'`, `lang === 'ar'`)
    - `loadPrefs falls back to the old page language key` (only `brandpilot.lang` = `'ar'` set → `{ lang: 'ar', active: '' }`)
    - `savePrefs then loadPrefs round-trips`
  - `Icon.test.tsx`:
    - `out icon flips` (class `i flip`)
    - `unknown icon renders an empty svg`
    - `size sets width and height`
  - `client.test.ts` (mock `fetch`):
    - `sends JSON with content-type; a string body is sent unchanged`
    - `error carries status, code from JSON and retryAfter from the header` (status 429, `{error:'too_many_attempts'}`, `retry-after: 30` → `code 'too_many_attempts'`, `retryAfter 30`)
    - `401 calls the unauthorized handler, then throws ApiError 401`
    - `getMe returns null on 401 and does not call the handler`
- [ ] **Step 2: Run `npm run test:web` and check the new tests fail (modules not found).**
- [ ] **Step 3: Implement the four files with the signatures above.**
- [ ] **Step 4: Run `npm test` and check it passes.**
- [ ] **Step 5: Commit.** Message: `Web: language helpers, icons, API client`.

### Task 4: Company model, store and saving

**Files:**
- Create: `web/src/state/company.ts`, `web/src/state/company.test.ts`, `web/src/state/sync.ts`, `web/src/state/sync.test.ts`, `web/src/state/store.ts`, `web/src/state/store.test.ts`, `web/src/i18n/useL.ts`

**Interfaces:**
- Consumes: Task 3 `endpoints.ts`, `lang.ts`.
- Produces (`company.ts`):
  - `interface Company`: the fields and defaults of `newCompany` in `public/index.html:1981` (`id, name, industry, website, objective, socials, sources, media, findings, kver, kdirty, data {meta, ga4, gsc, leads}, imports, tasks, experiments, campaigns, activeCamp, activity, chat, threads, learn, weekly, defs, brand {colors}, auto, demo`), plus `[key: string]: unknown`
  - `normalizeCompany(o: Record<string, unknown>): Company` (defaults only, as a shallow merge like `Object.assign`; the old migrations `brandLogos`, `deEntCo` and the 9.3 `format` removal move with their screens in later plans)
  - `companyName(c): string`
  - `companyBody(c): string`
  - `applyDowngrade(c: Company, ids: string[]): number` (approved findings in `ids` become `status 'pending'`, `primary false`, `needs true`, `noEv true`; `kdirty = true` when any changed)
- Produces (`sync.ts`): `createSync(deps: { putState: typeof putState; onStatus(s: SaveStatus): void; onDowngrade(id: string, ids: string[]): void }): { schedule(c: Company): void; flush(opts?: { keepalive?: boolean }): Promise<void>; markSent(id: string, body: string): void }`, with `type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'`.
  - Debounce: 800 ms.
  - A body equal to the last sent one is not PUT.
  - On error: status `error` and a retry after 5,000 ms, except for status 413 or 401.
  - `keepalive` only when the body is under 60,000 characters.
- Produces (`store.ts`): `useApp` (Zustand) with
  - state: `user: User | null`, `companies: Record<string, Company>`, `order: string[]`, `active: string`, `lang: Lang`, `saveStatus: SaveStatus`, `notice: string | null`, `boot: 'loading' | 'signedOut' | 'ready' | 'offline'`
  - actions:
    - `bootstrap(): Promise<void>`
    - `signIn(user: User): Promise<void>`
    - `signOut(): Promise<void>` (flush, then logout, then `boot 'signedOut'`)
    - `expireSession(): void` (no requests; sets `user null`, `boot 'signedOut'`; used after a 401)
    - `setActive(id: string): void`
    - `setLang(lang: Lang): void` (calls `savePrefs` + `applyDocumentLang`)
    - `newCompany(): Promise<void>` (name `L('New company','شركة جديدة')`, becomes active)
    - `updateCompany(id: string, recipe: (c: Company) => void): void` (applies the recipe to a `structuredClone`, then schedules a save)
  - The store also listens for `visibilitychange` → `hidden` and calls `flush({ keepalive: true })`.
- Produces (`useL.ts`): `useL(): (en: string, ar?: string) => string`, bound to the store's `lang`.

- [ ] **Step 1: Write the tests.**
  - `company.test.ts`:
    - `normalizeCompany fills every default from an empty object` (spot-check `data.meta` is `[]` and `brand.colors[0] === '#1D4ED8'`)
    - `normalizeCompany keeps fields it does not know` (`{ series: [{ id: 's1' }], zz: 1 }` survive unchanged)
    - `companyName trims, falls back to Untitled and caps at 120`
    - `companyBody is {name, state} and defaults currency to EGP`
    - `applyDowngrade returns only approved findings in ids to review`
  - `sync.test.ts` (fake timers, stub `putState`):
    - `three edits within 800 ms make one PUT`
    - `an unchanged body is not PUT again`
    - `a failed PUT sets error and retries after 5000 ms`
    - `a 413 is not retried`
    - `keepalive is used only under 60000 characters`
    - `a downgraded list in the reply calls onDowngrade`
  - `store.test.ts` (`vi.mock` the endpoints):
    - `bootstrap with no session ends signedOut`
    - `bootstrap with zero companies creates "My company" (Arabic name when lang is ar)`
    - `bootstrap restores the active company from prefs when it still exists`
    - `bootstrap network failure ends offline`
    - `updateCompany saves the full body once after 800 ms`
    - `setLang('ar') sets dir rtl and persists`
    - `signOut flushes a pending edit before logout`
- [ ] **Step 2: Run `npm run test:web` and check the new tests fail.**
- [ ] **Step 3: Implement `company.ts`, `sync.ts`, `store.ts` and `useL.ts` with the signatures above.** `bootstrap` follows `startApp()` in `public/index.html`: list companies, load each one's state, normalise it, and mark it as sent. The downgrade notice text is copied from `syncDowngrade` (`public/index.html:4920`).
- [ ] **Step 4: Run `npm test` and check it passes.**
- [ ] **Step 5: Commit.** Message: `Web: company store with debounced saving`.

### Task 5: Sign-in and register screens

**Files:**
- Create: `web/src/screens/Auth/AuthScreen.tsx`, `web/src/screens/Auth/authErrors.ts`, `web/src/screens/Auth/AuthScreen.test.tsx`, `web/src/styles/legacy.css`, `web/src/styles/series.css`
- Modify: `web/src/main.tsx` (import both CSS files)

**Interfaces:**
- Consumes: Task 3 `login`, `register`, `ApiError`; Task 4 `useApp().signIn`, `setLang`, `useL`.
- Produces: `<AuthScreen mode: 'login' | 'register' />`. The markup and class names (`auth`, `auth-cover`, `auth-form`, `card stack`, `eyebrow`, …) and the texts are copied from the old auth screen (`public/index.html:4896` onwards). The page has a language toggle. `authErrors.ts` exports `AUTH_ERR`, copied from `public/index.html:4893`.
- Client-side checks match the server: the email must match `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`, and the password must be 8–200 characters.

- [ ] **Step 1: Copy the CSS.** `web/src/styles/legacy.css` is the content between `<style>` and `</style>` in `public/index.html` (lines 13–1934), and `series.css` is `public/series.css`, both unchanged. Check: `diff <(sed -n '13,1934p' public/index.html) web/src/styles/legacy.css` prints nothing.
- [ ] **Step 2: Write `AuthScreen.test.tsx`.**
  - `short password shows the Arabic message when lang is ar` (`يجب ألا تقل كلمة المرور عن 8 أحرف.`), and no request is sent
  - `successful login calls signIn with the user`
  - `email_taken on register shows its message with a link to sign in`
  - `too_many_attempts shows its message`
  - `language toggle switches the page to Arabic and sets dir rtl`
- [ ] **Step 3: Run it and check it fails.**
- [ ] **Step 4: Implement `AuthScreen` and `authErrors.ts`.**
- [ ] **Step 5: Run `npm test` and check it passes.**
- [ ] **Step 6: Commit.** Message: `Web: sign-in and register screens`.

### Task 6: App shell: sidebar, company switcher, routes

**Files:**
- Create: `web/src/shell/nav.ts`, `web/src/shell/Shell.tsx`, `web/src/shell/Shell.test.tsx`, `web/src/shell/NotMovedYet.tsx`, `web/src/shell/Offline.tsx`
- Modify: `web/src/App.tsx` (router and boot gate), `web/src/main.tsx` (call `bootstrap`, `setUnauthorizedHandler(() => useApp.getState().expireSession())`)

**Interfaces:**
- Consumes: Task 4 store, Task 3 `Icon`, Task 5 `AuthScreen`.
- Produces (`nav.ts`):
  - `VIEWS = ['dash','onboard','know','integ','audit','growth','director','series','studio','qa','export','analytics','auto','trust'] as const`, `type View = typeof VIEWS[number]`
  - `NAV_GROUPS: [en, ar][]` = Set up / الإعداد, Understand / الفهم, Create / الإنشاء, Publish & learn / النشر والتعلّم
  - `NAV_STEPS`: these 9 entries `{ key, group, icon, en, ar, views }`, copied from `FLOW` (`public/index.html:2770-2788`):

    | key | group | icon | en / ar | views |
    |---|---|---|---|---|
    | co | 0 | building | Your company / شركتك | onboard, know |
    | data | 0 | db | Your data / بياناتك | integ |
    | ins | 1 | bulb | Insights / الرؤى | audit, growth |
    | dir | 1 | director | AI Director / مدير التسويق الذكي | director |
    | series | 2 | layers | AI Content Series / سلاسل المحتوى الذكية | series |
    | make | 2 | studio | Campaign Studio / استوديو الحملات | studio |
    | rev | 3 | qa | Review & publish / راجع وانشر | qa, export |
    | perf | 3 | analytics | Performance / الأداء | analytics |
    | imp | 3 | auto | Improvement / التحسين | auto |

    A step links to its **last** view. Step done-states and badges move with the Home plan.
- Routes (under `/app`): `/login`, `/register`, `/` (Home → `NotMovedYet view="dash"`), `/:view` for each `View` (→ `NotMovedYet`), and anything else → redirect to `/`. While `boot` is `loading`, show nothing; `signedOut` redirects to `/login`; `offline` shows `<Offline />` (the `AUTH_ERR.network` text and a `Retry` / `إعادة المحاولة` button that calls `bootstrap`).
- Sidebar markup and classes follow `sideHTML` (`public/index.html:2752-2756`):
  - logo
  - company select (label Company / الشركة; an unnamed company shows Untitled / بدون اسم) and a new-company button
  - Home
  - the four step groups
  - Settings (`trust`)
  - language toggle
  - account email and Sign out
  - the active item has `aria-current="page"`
  - a save-status line: Saving… / جارٍ الحفظ…, Saved / تم الحفظ, Couldn't save / تعذّر الحفظ
- `NotMovedYet`: a card that says "This screen moves to the new app in a later step." / "تنتقل هذه الشاشة إلى التطبيق الجديد في خطوة لاحقة.", with a link "Open the current app" / "افتح التطبيق الحالي" to `/`.

- [ ] **Step 1: Write `Shell.test.tsx`.**
  - `sidebar lists Home, 9 steps in 4 groups, and Settings`
  - `the current route is marked aria-current=page`
  - `choosing another company calls setActive`
  - `new company button calls newCompany`
  - `Arabic labels when lang is ar`
  - `offline boot shows the network message and Retry calls bootstrap`
  - `signedOut boot redirects to /login`
  - `a 401 from any request ends on the sign-in screen without reloading`
- [ ] **Step 2: Run it and check it fails.**
- [ ] **Step 3: Implement `nav.ts`, `Shell`, `NotMovedYet`, `Offline` and the router.**
- [ ] **Step 4: Run `npm test` and check it passes.**
- [ ] **Step 5: Commit.** Message: `Web: app shell with company switcher and routes`.

### Task 7: End-to-end check and handoff

**Files:**
- Create: `playwright.config.ts`, `e2e/foundation.spec.ts`
- Modify: `package.json` (script `test:e2e` = `playwright test`), `.gitignore` (`test-results/`, `playwright-report/`), `AGENTS.md` (one line under "Reference material": "Frontend work happens in `web/`; `public/index.html` is frozen until switch-over: bug fixes only, made in both."), `IMPLEMENTATION_STATUS.md`, `NEXT_AGENT_PROMPT.md`

**Interfaces:**
- Playwright `webServer`: command `npm run build && node server/index.js`, env `PORT=3100`, `BRANDPILOT_DB=data/e2e.db` (the file is deleted before the run in `globalSetup`), `url` `http://127.0.0.1:3100/app/`, Chromium only.

- [ ] **Step 1: Write `e2e/foundation.spec.ts`.** One test, `foundation: register, company, Arabic, reload, sign out`:
  1. open `/app/register` and register `e2e-<timestamp>@example.com` with the password `password123`
  2. expect the sidebar, and the company select showing `My company`
  3. click the language toggle and expect `html[dir=rtl]`
  4. reload, and expect it to still be `rtl` with the company still listed
  5. click Sign out and expect `/app/login` in Arabic
  6. `GET /` still contains `BrandPilot — Marketing Intelligence`
- [ ] **Step 2: Run it and check it passes.** Run `npx playwright install chromium` once, then `npm run test:e2e`. Expected: 1 passed.
- [ ] **Step 3: Update the handoff files.**
  - `IMPLEMENTATION_STATUS.md`: add task 70 "Refactor foundation" with the commands and counts, and a **parity table** with one row per `View`, status `not moved` (shell and sign-in `moved`), and columns EN, AR, 1280, 375, e2e, Owner batch.
  - `NEXT_AGENT_PROMPT.md`: next is "Plan 2: Knowledge screens (spec §5.6 step 2), starting with the onboarding screen".
- [ ] **Step 4: Run the full check.** `npm test` and `npm run test:e2e` both pass. Write the counts into `IMPLEMENTATION_STATUS.md`.
- [ ] **Step 5: Commit.** Message: `Foundation end-to-end check; handoff notes`.
