# Refactor Plan 8: Shell leftovers and the switch-over — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:**
- Close the last gaps between the shell and the old page.
- Serve the React app at `/`.
- Delete the old page and everything that only existed for it.

**Architecture:** The work runs in this order:
1. The gaps that remain after Plans 4–7: keyboard navigation and the small accessibility behaviours.
2. Move the static files.
3. Re-base the app on `/`.
4. Simplify the server and the OAuth returns.
5. Port the remaining old-page tests to the React app.
6. Retire the old tooling.
7. Delete `public/`'s app files.

**Tech Stack:** as before.

**Spec:** `docs/superpowers/specs/2026-12-07-react-refactor-design.md` §5.6:
- the switch-over: "React app served at `/`, old page and helpers deleted, tests that read `public/` files removed or replaced by their ported versions"
- the three owner-review batches

Map: `docs/superpowers/plans/2026-12-09-plan8-switchover-map.md`.

## Global Constraints

- **Gate.** Do not start Task 3 until all of these hold:
  - Plans 4–7 are done.
  - No route renders `NotMovedYet`.
  - The owner has approved review batch 3. Ask the owner if this is unclear.
- **Goldens are frozen.** Every screen plan records its goldens before Task 6 deletes the old page. After that, `web/src/lib/golden/*.json` are frozen fixtures.
- **No test is deleted without a replacement** that checks the same behaviour on the React app. Fixtures in `test/fixtures/flownest/*` stay.
- **`/vendor/...` and `/favicon.svg` URLs stay the same.** Old `/app/...` links and bookmarks redirect to the same path at `/`, keeping the query.
- **Handoff.** After every task, update `IMPLEMENTATION_STATUS.md` and `NEXT_AGENT_PROMPT.md`.

## Review Focus

1. **Old links.** `/app/integ?meta=connected` and `/app/know` bookmarks land on the same screen and the toast still shows. Pinned in Task 4.
2. **OAuth round trips after the change** for Meta, Google and Canva, started from Data and (Canva) from the Studio. Each lands on its screen with the right toast; a signed-out return lands on sign-in and then the screen. Pinned in Task 4.
3. **A missing build.** `npm start` without `web/dist` shows the "run npm run build" message at `/`, not a crash. Pinned in Task 4.
4. **Keyboard users.** Tab lists, sidebar groups and the phone menu work with arrows, Home/End and Escape, mirrored in Arabic. Pinned in Task 1.
5. **Nothing still loads an old file.** No request goes to `/index.html`, `compare.js`, `recs.js`, `schedule.js` or `series.js`. Pinned in Task 7.

---

### Task 1: Shell keyboard and accessibility leftovers

**Files:**
- Create: `web/src/ui/useRovingTabs.ts`, `web/src/shell/sidebarKeys.ts`, `web/src/shell/ShellKeys.test.tsx`
- Modify: `web/src/shell/Shell.tsx`, the screens with `role="tablist"` (they use `useRovingTabs`)

**What it covers:**
- A skip link ("Skip to content", `render0` 3284).
- Tab lists: arrows, Home and End between tabs, mirrored in Arabic (`a11yPass` 3666–3682).
- Sidebar: Up/Down move between rows; Right/Left open and close a group; mirrored in Arabic (5616–5622).
- Escape closes the phone menu; focus moves into and out of the menu (5449, 5560).
- `<details>` menus close on an outside click or Escape (3345).
- **Decision:** `data-pal` is set to `1` on `<html>`. The palette chooser (`setPal` 5614) is not ported; palette 1 is the only one in use.

- [ ] **Step 1:** Write the tests, one per behaviour above, in EN and AR (Review Focus 4). See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Shell: keyboard and accessibility leftovers`.

### Task 2: Shell-level browser tests replace the old ui-tests

**Files:**
- Create: `e2e/a11y.spec.ts`, `e2e/menu.spec.ts`, `e2e/questions.spec.ts`, `e2e/fonts.spec.ts`
- Each replaces the ui-test of the same name.

**What they check:**
- `a11y`: AA contrast on every screen in EN and AR, tab arrows, modal focus.
- `menu`: every menu place and its tabs open by click.
- `questions`: questions Q1 and Q2 are answered in at most 2 clicks, in EN and AR.
- `fonts`: no request leaves the server for fonts; the Arabic font loads.
- All of them build FlowNest through React's `demoCo` (Plans 4 and 7).

- [ ] **Step 1:** Write them. Run `npm run test:e2e`. Expected: they pass on React. Any failure is a parity bug to fix here, with a ruling.
- [ ] **Step 2:** Commit: `Shell browser tests on the React app`.

### Task 3: Static files move to web/public

**Files:**
- Move: `public/vendor/**` and `public/favicon.svg` → `web/public/vendor/**`, `web/public/favicon.svg`
- Modify:
  - `web/vite.config.ts` (drop the dev proxies for `/vendor` and `/favicon.svg`)
  - `server/app.js` (`/favicon.ico` path)
  - `scripts/make-mdlabs-examples.js` (the xlsx path)
  - `test/p2.test.js` (font files at the new place)

- [ ] **Step 1:** Run `npm run build`. Expected: `web/dist/vendor/...` and `web/dist/favicon.svg` exist.
- [ ] **Step 2:** Run `npm test` and `npm run test:e2e`. Expected: all pass. PDF and Excel reading still load their libraries.
- [ ] **Step 3:** Commit: `Static files served from the React build`.

### Task 4: React at `/`, `/app` redirects, OAuth simplified

**Files:**
- Modify:
  - `web/vite.config.ts` (`base: '/'`), `web/src/main.tsx` (no `basename`)
  - `server/app.js`:
    - `web/dist` static at `/`
    - the SPA fallback for every path outside `/api` (missing `/assets/*` → 404; the "not built yet" message kept)
    - `/app` and `/app/*` → 302 to `/` plus the rest, keeping the query
    - `signedInOrBack` → `/integ?{name}=signin`
  - `server/meta.js`, `google.js`, `canva.js`: remove `appState`; callbacks always go to `/integ?{p}=…`, and Canva goes to the Studio target decided in Plan 7.
  - `web/src/state/linkActions.ts` (no `back`); `web/src/shell/oauthReturn.ts`
  - The signed-out route keeps the query, so the toast shows after sign-in.
  - `test/webServe.test.js`, `test/meta.test.js`, `test/google.test.js`, `test/canva.test.js`
  - `playwright.config.ts` and every `e2e/*` (drop `/app`)

- [ ] **Step 1:** Write the tests first:
  - `webServe`: `/` serves the app; `/know` falls back; `/assets/x.js` missing → 404; `/app/know?x=1` → 302 `/know?x=1`; no build → the message (Review Focus 3).
  - meta, google, canva: the callbacks redirect to `/integ?…` (Review Focus 2).
  - A web test: `signed out with ?meta=signin, sign in, then the toast shows`.

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test` and `npm run test:e2e`. All pass.
- [ ] **Step 4:** Commit: `React app at /; old links redirect; OAuth returns simplified`.

### Task 5: Port the remaining old-page tests

**Files:**
- `test/compare.test.js`: drop the `public/compare.js` half.
- `test/recs.test.js`, `test/schedule.test.js`: point at the modules Plan 7 ported.
- `test/demo.test.js` 38–67, `test/demo-expire.test.js` 50–53: replace with web tests of the command menu, Guide, demo actions, Settings text, and the Company info demo-expire button.
- `test/extract.test.js` 69–82: drop the `index.html` CATS comparison.
- `test/p2.test.js`:
  - fonts → `legacy.css` and the vendor files
  - menu → `nav.ts` / the shell test
  - guide → the Guide test
  - the Google Fonts walk → over `web/`
  - the strategy-gate strings → the Studio and QA tests (Plan 7)
- `ui-tests/*` that are not yet replaced by a screen plan's e2e: write their `e2e/*.spec.ts` (each plan listed its own; check the list in the map).

- [ ] **Step 1:** For each file, write the replacement and see it pass on the React app before removing the old part.
- [ ] **Step 2:** Run `npm test` and `npm run test:e2e`. All pass.
- [ ] **Step 3:** Commit: `Old-page tests replaced`.

### Task 6: Retire the old tooling and delete the old page

**Files:**
- Delete:
  - `public/index.html`, `public/compare.js`, `public/recs.js`, `public/schedule.js`, `public/series.js`, `public/series.css` (and `public/` once empty)
  - `web/src/shell/NotMovedYet.tsx`
  - `ui-tests/`, `scripts/golden/record.mjs`, `scripts/golden/cases/`, `scripts/review-shots.mjs`
  - the FlowNest capture and diff scripts (`scripts/flownest-baseline.mjs`, `flownest-diff*.mjs`)
- Modify:
  - `package.json`: remove `test:ui`, `golden:record`, `baseline:flownest` and `playwright-core`
  - `server/app.js`: no `public/` static
- Optional: a one-time cleanup in the app of `brandpilot.v1`, `bp.gdOpen`, `bp.fgMin` and session `cvBack`.

- [ ] **Step 1:** Run `grep -rn "public/\|index.html\|NotMovedYet\|golden:record" --exclude-dir=node_modules --exclude-dir=docs .`. Expected after the change: no hits outside history comments.
- [ ] **Step 2:** Run `npm test`, `npm run build` and `npm run test:e2e`. All pass.
- [ ] **Step 3:** Commit: `Old page and its tooling removed`.

### Task 7: Docs and final check

**Files:**
- Modify:
  - `AGENTS.md` (the frozen-page rule becomes "the app is `web/`")
  - `scripts/dev.js` banner
  - `docs/developer-summary.md`
  - the spec (switch-over done)
  - `docs/ui-audit/README.md`
  - `TASK_PROMPTS.md` (a note that it is historical)
  - the "ported from public/index.html" header comments ("from the old page, removed at switch-over")
  - `IMPLEMENTATION_STATUS.md`, `NEXT_AGENT_PROMPT.md`

- [ ] **Step 1:** Update the docs.
- [ ] **Step 2:** Final check:
  - `npm test`, `npm run build`, `npm run test:e2e`
  - `npm start`, then open `/`, `/know`, `/app/integ`
  - browser network panel on every screen: no request to the old files (Review Focus 5)
  - a manual OAuth round trip, if keys exist; otherwise note that it was not run
- [ ] **Step 3:** Commit: `Switch-over complete: docs`.
