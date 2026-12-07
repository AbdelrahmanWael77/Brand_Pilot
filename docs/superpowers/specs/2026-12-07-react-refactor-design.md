# BrandPilot refactor: React frontend and layered Express backend

**Date:** 2026-12-07 · **Branch:** `refactor/react-foundation` (from `dev` @ 7566b18) · **Plan context:** Epic 2 of the productisation plan (https://claude.ai/artifact/MsHQYtQZiFcxHDMKmqLAMa)

## 1. Intent

Turn the competition build into a codebase that a small team and AI coding agents can change quickly and safely before the first customers arrive. Today the whole frontend is one 1.2 MB file (`public/index.html`: ~1,900 lines of CSS and ~3,000 lines of script), which makes every change slow, risky and expensive in agent tokens.

BrandPilot has **no customers and is not hosted**. Nothing has to keep working for outside users during the refactor, and there is no production data to migrate.

## 2. Goals, non-goals, anti-goals

**Goals**

1. A new React + Vite + TypeScript app in `web/` that reaches feature parity with the current page, then replaces it.
2. The Express backend reorganised into layers (routes → services → data access), moved to TypeScript gradually, with Zod validation of request bodies.
3. No tested behaviour is ever lost. `npm test` passes at every step. A test may move (for example, from `test/` to `shared/` or `web/`) only when a named replacement covers the same cases. Each task reports the counts per suite.

**Non-goals (this refactor)**

- Postgres, or any database redesign. SQLite stays, with its current tables.
- Per-area server endpoints (facts, data, campaigns, media as their own resources). Planned *after* switch-over (see 4.2).
- A visual redesign. The React app keeps today's look (the "Ledger" redesign on `dev`).
- New product features, hosting, billing, Nest.js, separate repos.

**Anti-goals (a failure even if it technically works)**

- Arabic / RTL quality drops on any screen.
- The grounding rules weaken: AI answers must still use approved facts only, and demo/synthetic data must stay labelled.
- Two frontends living side by side indefinitely. The old page is deleted at switch-over; the refactor is not done until it is.
- The React app drifts visually from the current page before switch-over.

## 3. Constraints

- Node ≥ 22.5 today (`node:sqlite`); the machine runs Node 24.11. Express 5. Tests run with `node --test`.
- Each company's data is one JSON blob (`GET/PUT /api/companies/:id/state`, up to 5 MB). On PUT the server mirrors knowledge, data and campaigns into tables (`server/companies.js`). Many server features read those mirrors.
- **The server depends on the old page's code.** `server/channels.js` runs `public/compare.js` at runtime. `server/data.js` (`SCH`), `server/extract.js` (`CATS`), `server/metrics.js` (`periods`/`agg`/`tracked`), `server/audit.js` and `server/campaignQa.js` (`qa()`) keep hand-made copies of logic in `public/index.html`. `test/extract.test.js` reads `public/index.html` to check that the two copies of `CATS` match. Deleting `public/` without dealing with this breaks the server (see 5.8).
- Auth is a cookie session (`bp_session`); the frontend must be same-origin with the API.
- `AGENTS.md` rules apply: small verified tasks, honest test reporting, `IMPLEMENTATION_STATUS.md` and `NEXT_AGENT_PROMPT.md` updated after every task.
- Feature work on the old page stops for the duration (owner, 2026-12-07). Bug fixes only if they block a demo, and then made in both.

## 4. Approaches considered

### 4.1 Frontend: how React comes in

| Approach | Trade-off | Decision |
|---|---|---|
| **React islands inside the old page.** Old page stays the app; screens are replaced one at a time inside it through a mount bridge. | Keeps one app shipping throughout, but the old page re-renders everything on each click (`render0`), so islands must be re-mounted after every render; complex glue only worth it if live users depend on the page. | Rejected: no live users. |
| **Separate React app in the same repo (`web/`).** Built screen by screen against the same API; switch over at parity. | Clean code from day one; needs a parity check per screen and a freeze on old-page features. | **Chosen** (owner, 2026-12-07). |
| **Separate repos for frontend and backend.** | Two places for every change, two PR streams, harder shared types; no benefit for one small team. | Rejected (owner agreed). Easy later because the folders are separate. |

### 4.2 Data: where company data lives during the move

| Approach | Trade-off | Decision |
|---|---|---|
| **A. Keep the blob.** React reads and writes the same company object through the existing state API. | API barely changes; UI and data are not changed at the same time. Keeps the full-blob save and last-write-wins for later. | **Chosen for the move.** |
| **B. Per-area endpoints as each screen moves.** | Small saves, safe concurrent edits, but every screen move becomes a data-model design job, which the owner postponed. | **After switch-over**, area by area. No data migration needed (no customers). |

## 5. Design

### 5.1 Repo layout

```
Brand_Pilot/
├── server/            Express API (layered in place; see 5.7)
├── web/               NEW React + Vite + TypeScript app
│   ├── index.html
│   ├── vite.config.ts
│   └── src/
│       ├── main.tsx, App.tsx        router + shell (sidebar, top bar)
│       ├── screens/<Screen>/        one folder per screen
│       ├── components/              shared UI (buttons, dialogs, badges, tables)
│       ├── lib/                     pure logic moved out of index.html (typed, unit-tested)
│       ├── api/                     typed fetch wrapper + endpoint functions
│       ├── state/                   company store (blob), session, preferences
│       ├── i18n/                    L(en, ar), direction, number/date formatting
│       └── styles/                  today's CSS, copied unchanged at first
├── public/            old page; deleted at switch-over
└── test/              server tests (unchanged location)
```

### 5.2 Serving and running

- **Development:** `npm run dev` starts Express (port 3000, `node --watch`) and the Vite dev server (port 5173). Vite proxies `/api` to Express, so cookies stay same-origin. Old page: `http://localhost:3000/`. React app: `http://localhost:5173/app/`.
- **Built:** `npm run build` writes `web/dist`. Express serves it at `/app/` with a fallback to `web/dist/index.html` for client-side routes; the old page stays at `/`.
- **Switch-over:** the React app moves to `/`; `public/index.html` and its helper scripts are deleted.

### 5.3 Libraries (deliberately few)

React 19 · React Router · Zustand (company store) · Vitest + Testing Library (unit and component tests) · Playwright (parity smoke tests per screen) · TypeScript strict. No CSS framework, no UI kit, no server-state cache library: with one blob per company there is nothing for one to cache. Library choices are the builder's to revisit only if a real need appears.

### 5.4 State and data flow

- **Store:** holds the signed-in user, the companies list, the active company's blob, language and UI preferences. Typed `Company` interface derived from what the old page actually reads (`c.findings`, `c.sources`, `c.data`, `c.media`, `c.brand`, `c.campaigns`, `c.mk`, `c.kver`, `c.imports`, `c.tasks`, `c.threads`, …). Unknown fields are preserved on save, so the old page and the new app can open the same company without losing each other's data.
- **Save:** edits update the store; a debounced save (800 ms, as today) PUTs the whole blob, with the same `name` handling. Save state is visible ("Saving… / Saved / Couldn't save").
- **Preferences:** language and UI state in `localStorage` under a **new key**, so the two frontends don't overwrite each other's preferences.
- **Concurrent use:** opening the same company in the old page and the React app at the same time is unsupported during development (last save wins). This is acceptable because nobody else uses the system.

### 5.5 Look, language and RTL

- The old page's `<style>` block and `public/series.css` are copied into `web/src/styles/` unchanged, and components reuse the same class names, so screens look identical from the start. Splitting the CSS per component happens screen by screen, only after that screen reaches parity.
- `L(en, ar)` becomes a hook-backed helper with the same call shape, so text moves over without rewording. The app sets `<html lang dir>` from the language. Fonts load as today.

### 5.6 Moving screens

- **Order** (follows the core workflow; largest last):
  1. shell, sign-in/register, company create/switch, onboarding
  2. Knowledge (sources, facts, approval, brand identity)
  3. Integrations & data (imports, Meta/Google/Canva connections)
  4. Home (dashboard)
  5. Audit, Analytics, Growth, Trust
  6. AI Director
  7. Campaign Studio (incl. series), QA, Export
  8. Automations and anything left
- **Per screen:** move its pure logic into `web/src/lib` as typed modules with unit tests; build the components; check parity against the old screen. The old page's helper scripts (`compare.js`, `schedule.js`, `recs.js`, `series.js`) are ported to TypeScript modules in `web/src/lib`, and their existing tests are ported with them.
- **Parity check** for each screen (recorded in `IMPLEMENTATION_STATUS.md`): every action the old screen offers works; English and Arabic; widths 1280 px and 375 px; a Playwright smoke test of its main path.
- **Owner review in three batches** (owner, 2026-12-07). Agents run the parity check on every screen and keep going. The owner reviews screenshots, in English and Arabic at both widths, side by side with the old page, at three points:
  1. after steps 1–3 (shell, Knowledge, Integrations & data)
  2. after steps 4–6 (Home, Audit/Analytics/Growth/Trust, Director)
  3. after steps 7–8, before switch-over
  Work continues while a batch is in review. Fixes the owner asks for become the next tasks. Switch-over waits until the third batch is approved.
- **Switch-over** when every screen has passed: React app served at `/`, old page and helpers deleted, tests that read `public/` files removed or replaced by their ported versions.

### 5.7 Backend track

- Runs alongside the frontend move, one server module per task, with the rule that **the API does not change shape** during the frontend move (additions only).
- **Layers:** `routes` (HTTP only: parse, validate with Zod, call a service, map errors to responses) → `services` (logic, no `req`/`res`) → `repos` (SQL via `node:sqlite`). Company scoping is enforced in repos, so a missed check in a route cannot leak another company's data.
- **TypeScript:** run `.ts` directly with Node's built-in type stripping (no server build step). `engines` moves to Node ≥ 22.18 (the LTS line that strips types without a flag). Modules are converted as they are layered; `tsc --noEmit` checks types in CI.
- **Order:** `companies` (incl. the state blob and its mirrors) → `auth` → `knowledge`/`extract` → `data`/`metrics`/`audit` → `director`/`recs`/`ai` → `campaigns`/`series`/`campaignImage` → integrations (`meta`, `google`, `canva`, `canvaStudio`).
- Existing tests are the safety net: they keep using `createApp({ db: openDb(':memory:') })` and must pass after every module.

### 5.8 Shared logic (builder's call, recorded 2026-12-07)

- A new top-level `shared/` folder holds logic that both the server and the frontend use: channel comparison (`compare.js`), dataset schemas (`SCH`), fact categories (`CATS`), metric periods and aggregation, Brand QA rules, and later the `Company` type and Zod schemas.
- It is written in erasable-only TypeScript (no enums, no namespaces, no parameter properties) with explicit `.ts` import paths. Node's type stripping runs it on the server and Vite bundles it for the web app, with no build step.
- `compare.js` moves to `shared/` **first**, before any other refactor task. `server/channels.js` imports it instead of running it in a `vm` sandbox, and the old page keeps working from its copy in `public/` until switch-over. Other duplicates move to `shared/` when their screen or their server module is reached, whichever comes first. Each move replaces a "the copies match" test with a single shared module and its own tests.
- This ties the frontend and backend tracks together only through `shared/`. Neither `web/` nor `server/` imports from the other.

### 5.9 Tests (builder's call, recorded 2026-12-07)

- `npm test` runs three suites in order: `node --test` (server and `shared/`), Vitest (`web/`), and `tsc --noEmit` (all TypeScript). The Playwright parity tests run separately with `npm run test:e2e`, because they need a running server.
- When a test file moves (for example, the `compare`/`schedule`/`recs` tests that load `public/*.js` in a `vm`), the task names the replacement file and confirms it covers the same cases. No test is deleted without one.

### 5.10 Done when

- All screens pass parity, the React app is at `/`, `public/index.html` and its helpers are gone.
- No source file over ~800 lines; first page load under 300 KB gzipped (excluding fonts).
- Every server module layered and in TypeScript; request bodies validated with Zod.
- `npm test`, the web unit tests, the Playwright smoke tests and `tsc --noEmit` all pass.

## 6. Left to the builder

- Component breakdown inside each screen, and the shared component set.
- Exact store shape and how the `Company` type is split into files.
- Which functions in `index.html` count as "pure logic" for `web/src/lib`.
- Playwright setup details, and how the dev command runs both processes.
- When to split the copied CSS per component (after parity, screen by screen).
