# Refactor Plan 3: the Data screen — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the **Data** screen (view `integ`) from `public/index.html` into the React app, with the same behaviour in English and Arabic. The screen covers:
- importing performance files (CSV, JSON, Excel, native Facebook/Instagram/LinkedIn exports)
- demo results
- the Meta, Google and Canva connections
- Tag posts

After this plan, Sources imports data files too, and the demo company gets its baseline results again.

**Architecture:**
- **Pure logic.** The import pipeline, fixtures, metrics, campaign results and theme suggestions move to typed modules in `web/src/lib/`. Each is golden-tested against the old page's own functions (Plan 2's harness). The dataset schemas the server duplicates move to `shared/`.
- **Async file reading is split from the company change.** Reading an Excel file is async, so its sheets are first turned into CSV text. Then one synchronous `updateCompany(cid, …)` imports them, so a company switch mid-read cannot misfile rows.
- **Connection state.** Meta, Google and Canva status is server state. It lives in a new non-persisted store, `useLinks`, keyed by company id, like the old `SRV.meta` / `SRV.google` / `SRV.canva`.

**Tech Stack:** as Plans 1–2. SheetJS (`/vendor/xlsx.full.min.js`) is loaded at runtime.

**Spec:** `docs/superpowers/specs/2026-12-07-react-refactor-design.md` (§5.6 step 3, §5.8). Dependency map: `docs/superpowers/plans/2026-12-08-plan3-dependency-map.md`. Line numbers refer to `public/index.html` at 085d853.

## Global Constraints

- **Copy the old page.** Behaviour, wording (EN and AR) and CSS class names are copied from `public/index.html`. `public/` stays frozen. The old quirks are copied too:
  - the 12-value meta template row
  - `connect('meta')` never matching
- **Goldens.** Every pure function ported here has a golden test. When a port differs from its golden, the port is wrong.
- **Company changes** happen only inside `useApp.getState().updateCompany(cid, recipe)`. `cid` is the company the action started in. Connection status never goes into the company blob.
- **Dependencies.** No new npm packages.
- **Server API.** The API does not change shape. The one addition is the OAuth return below. Endpoints used:
  - Data: `PUT /state`, `POST /data/meta/suggest-themes`
  - Meta: `GET|DELETE /integrations/meta`, `POST /integrations/meta/start`, `POST /integrations/meta/sync`
  - Google: `GET|PUT|DELETE /integrations/google`, `POST …/google/start`, `GET …/google/options`, `POST …/google/sync`
  - Canva: `GET|DELETE /integrations/canva`, `POST …/canva/start`, `POST …/canva/check`
  - Also `GET /api/ai/status` and `GET /api/config`.
- **Dead code is not ported:**
  - SRCU
  - the wrapper's `U` / `untag`
  - the hidden `.dz` drop zone
  - the hidden band `<p>` and pills
- **Decision (needs owner OK at plan review): the OAuth return.**
  - Today Meta, Google and Canva send the browser back to the old page (`/?meta=connected`). From React, the start call sends `{ back: 'app' }`.
  - The server then makes the state string `app.<random>` and stores its hash as today. The callback sends the browser to `/app/integ?meta=<code>` instead of `/?meta=<code>` when the state starts with `app.`.
  - No database change. The old page keeps working as now.
- **Decision (builder's call): metrics.** The page's metric helpers (`agg`, `periods`, `isQ`, `brk`) are ported as the page has them, in `web/src/lib/metrics.ts`. They are not merged with `server/metrics.js`, because the two differ (the server marks missing sums `not_measured`). Merging them belongs to the backend track's `data/metrics/audit` step. Only the dataset schemas and `realDate` move to `shared/` now.
- **Handoff.** After every task, update `IMPLEMENTATION_STATUS.md` (parity table row `integ`) and prepend a dated line to `NEXT_AGENT_PROMPT.md`.

## Review Focus

1. **An Excel workbook whose first sheet is not importable.** An example is LinkedIn's "Metrics" sheet next to "All posts". The "All posts" sheet is tried first and imports; the next sheets are tried only after a sheet that is not a stop. Pinned in Task 2.
2. **The same file imported twice.** The second import is refused with "already imported", and no rows are added. A file with more rows than the 5,000 room is cut and the toast says how many were left out. Pinned in Task 2.
3. **Dates that could be day/month or month/day, and Arabic-Indic digits.**
   - When every part is ≤ 12, the file is read as dmy (native default otherwise) and the record carries `dassumed`.
   - `٢٠٢٦/١١/٠٣` and `1 234` / `1٬234` read as numbers.
   - Pinned in Task 1.
4. **Switching company while a sync or an Excel read runs.** The rows land in the company that started it. Pinned in Tasks 2 and 6.
5. **A Meta re-sync after tagging.** A confirmed theme carries over to the new copy of the same post, and the old copy is removed, so no post appears twice. Pinned in Task 6.

---

### Task 1: Dataset schemas and import parsing helpers

**Files:**
- Create:
  - `shared/dataSchemas.ts`
  - `web/src/lib/dataParse.ts`, `web/src/lib/dataParse.test.ts`
  - `scripts/golden/cases/dataParse.mjs`, `web/src/lib/golden/dataParse.json`
- Modify:
  - `server/data.js` (import `SCHEMAS`, `isRealDate` from `../shared/dataSchemas.ts`)
  - `test/data.test.js` (one test: the server's schemas equal the shared ones)

**Interfaces:**
- Produces, in `shared/dataSchemas.ts`:
  - `SCHEMAS: Record<Kind, { req: string[]; opt: string[]; num: string[] }>`, copied from `server/data.js` 14–28
  - `type Kind = 'meta' | 'ga4' | 'gsc' | 'leads'`
  - `KINDS: Kind[]`
  - `isRealDate(s: string): boolean`
- Produces, in `web/src/lib/dataParse.ts`. Message builders take `L` as Plan 2's `siteErr` does.
  - **Schemas:** `SCH`, which is `SCHEMAS` plus `{ en, ar }` labels (2506).
  - **Parsing:** `parseCSV(t): string[][]`, `detectKind(h: string[]): Kind | null`, `realDate`, `latinDigits`, `dateParts`, `numVal`, `hn`.
  - **Native exports:** `platformMap(rows): { rows; plat; dflt } | null`, which throws as at 2521; `metaNative`.
  - **Card helpers:** `PLK`, `PLN`, `impPl`, `impOn`.
  - **Import checks:** `ROW_MAX = 5000`, `impSig`.
  - **Messages:** `impWhy(why, L)`, `impNote(i, L)`, `impDate(i, L)`, `kindLbl(k, L)`, `cardNote(i, cp, L)`, `impInfo(i, L)`.
  - **Hours:** `cleanHour(v)`, copied from `public/schedule.js` 107.
  - **Types:** `ImportRecord` and `DataRow`, typed from the map §3.

- [ ] **Step 1:** Write `scripts/golden/cases/dataParse.mjs`. At least these cases:
  - `parseCSV`: quotes with commas, CRLF, a BOM, blank rows
  - `detectKind`: every `sample-data/*.csv` header, plus an unknown header
  - `dateParts`: ISO, `03/11/2026`, `11/3/2026 14:05`, Arabic-Indic digits
  - `numVal`: `1,234`, `1 234`, `1٬234.5`, `٣٫٥`, `''`, `abc`
  - `platformMap`: the first rows of `sample-data/native/*.csv`, a LinkedIn "All posts" and a LinkedIn "Metrics" table (expects a throw), and a plain meta CSV (null)
  - `cleanHour`: `-1`, `0`, `23.5`, `'7'`, `24`
  - each message builder, in EN and AR

  The case file reads sample files with `fs` and embeds them with `JSON.stringify`. Run `npm run golden:record dataParse`.
  Expected: `web/src/lib/golden/dataParse.json` exists, with one entry per case.
- [ ] **Step 2:** Write `dataParse.test.ts` with these tests:
  - `parsing helpers match the old page (golden)`
  - `ambiguous dates and Arabic digits read as the old page reads them` (Review Focus 3)

  Add to `test/data.test.js`: `server schemas are the shared schemas`. Run both and see them fail.
- [ ] **Step 3:** Implement `shared/dataSchemas.ts` and `web/src/lib/dataParse.ts`. Switch `server/data.js` to the shared module.
- [ ] **Step 4:** Run `npm test`. Expected: all suites pass, and `typecheck` is clean.
- [ ] **Step 5:** Commit: `Data import: shared schemas and parsing helpers`.

### Task 2: Importing files, Excel and demo fixtures

**Files:**
- Create:
  - `web/src/lib/dataImport.ts`, `web/src/lib/dataImport.test.ts`
  - `web/src/lib/fixtures.ts`
  - `web/src/lib/xlsx.ts`
  - `scripts/golden/cases/dataImport.mjs`, `web/src/lib/golden/dataImport.json`

**Interfaces:**
- Consumes: everything from Task 1; `log` (knowledge.ts).
- Produces (`dataImport.ts`):
  - `importData(c, text, origin: 'file'|'fixture'|'meta-api'|'google-api', fname, kind?: Kind): ImportRecord`.
    - It changes `c` as at 2547–2569, except the `S.ui` lines.
    - It throws `ImportError extends Error { other?: Kind | null; stop?: true }`.
  - `wantsTag(c, kind, origin): boolean`: the condition at 2567 without the view check. The Data screen applies it.
  - `importSheets(c, fname, sheets: { name: string; csv: string }[]): { info?: ImportRecord; err?: ImportError }`: the per-sheet loop of `importExcel` (5053–5064), without the file reading.
- Produces (`xlsx.ts`):
  - `readSheets(file: File): Promise<{ sheets: { name; csv }[] } | { error: 'too_large' | 'not_excel' | 'load' }>`.
  - It runs the 5 MB check and the magic bytes, and loads `/vendor/xlsx.full.min.js` once by adding a script tag; a failed load is retried next time.
  - Sheets are returned with "All posts" first, converted with the same `sheet_to_csv` options.
- Produces (`fixtures.ts`): `FX`, `fixtureCSV(co, phase: 'base'|'camp', slug?)`, (`loadFixtures` arrives in Task 3, with `learn`.)

- [ ] **Step 1:** Golden cases (`dataImport.mjs`), each starting from `newCompany()`:
  - `importData` on every `sample-data` file, CSV and JSON
  - the two native exports
  - a ga4 file into the meta card (the `.other` error)
  - the same file twice (stop)
  - a meta file with a theme column
  - a 5,001-row generated file (capped)
  - `fixtureCSV` for flownest and baytolive, base and camp

  Record the resulting `c.data`, `c.imports` and `c.activity`, or the error's `message`, `other` and `stop`.
- [ ] **Step 2:** Write `dataImport.test.ts` with these tests:
  - `importData matches the old page on every sample file (golden)`
  - `importing the same file twice is refused and adds no rows` (Review Focus 2)
  - `a file larger than the room is cut and the record says capped` (Review Focus 2)
  - `importSheets tries All posts first and skips a sheet that fails` (Review Focus 1)
  - `importSheets stops at an already-imported sheet`
  - `readSheets refuses a renamed text file and a file over 5 MB`
  - `fixtures match the old page (golden)`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All suites pass.
- [ ] **Step 5:** Commit: `Data import: files, Excel and demo fixtures`.

### Task 3: Metrics, campaign results and learning

**Files:**
- Create:
  - `web/src/lib/format.ts`
  - `web/src/lib/metrics.ts`
  - `web/src/lib/results.ts`, `web/src/lib/results.test.ts`
  - `scripts/golden/cases/results.mjs`, `web/src/lib/golden/results.json`
- Modify: `web/src/lib/fixtures.ts` (add `loadFixtures(c, phase, slug?, skip?: Kind | null)`, as 5010: `importData` with origin `fixture` for each non-empty kind except `skip`, then `learn`)

**Interfaces:**
- Produces (`format.ts`): `fmt(n, arab: boolean)` and `pc(a, b, d?, arab?)`, as 2312–2313; `today()`, `addDays(d, n)`, `rng(seed)`, as the page has them. `arab` is `lang === 'ar' && c.digits === 'arab'`.
- Produces (`metrics.ts`):
  - `dataRange(c)`
  - `periods(c, range)`: the page reads `S.ui.range`; here it is a parameter.
  - `isQ`, `agg(c, range, filter)`, `tracked(c)`, `brk`, `leadBrk`
- Produces (`results.ts`): `campResult(c, camp)`, `VERD`, `campAdvice(c, camp, R)` and `learn(c)`, as 2807–2823.

- [ ] **Step 1:** Golden cases:
  - flownest after `loadFixtures('base')` and `loadFixtures('camp', slug)` on a campaign with assets: `agg` over 3 filters, `campResult`, `campAdvice`, then `learn` run twice (the second run adds nothing)
  - baytolive base (no gsc)
  - a company with no data: `campResult` is null
- [ ] **Step 2:** Write `results.test.ts` with these tests:
  - `metrics and campaign results match the old page (golden)`
  - `learn logs a campaign once per result`

  See them fail.
- [ ] **Step 3:** Implement, including `loadFixtures`.
- [ ] **Step 4:** Run `npm test`. All suites pass.
- [ ] **Step 5:** Commit: `Metrics, campaign results and learning`.

### Task 4: Data screen: cards, imports, templates, demo results

**Files:**
- Create:
  - `web/src/screens/Data/DataScreen.tsx`, `DataScreen.test.tsx`
  - `web/src/screens/Data/SourceCard.tsx`
  - `web/src/screens/Data/dataActions.ts`
  - `web/src/screens/Data/ConnectInfo.tsx` (the `connect` dialog, with `useDialog`)
- Modify:
  - `web/src/App.tsx` (route `integ`)
  - `web/src/screens/Sources/SourcesScreen.tsx` (data files are imported)
  - `web/src/screens/Sources/sourceActions.ts` (`loadDemo` imports the base fixtures when the company has no imports, as the legacy `loadDemo` did)

**Interfaces:**
- Consumes:
  - Tasks 1–3
  - `askBox`, `download`, `toast`
  - `useApp.updateCompany`
  - the demo flag from `useApp`
- Produces (`dataActions.ts`). Each returns a `Msg` (`{ text: [en, ar], kind }`) like `sourceActions`:
  - `importFile(cid, file, card?: { kind: Kind; plat: string })`: the old `imp` and `files` together. Excel goes through `readSheets`, then `importSheets` inside `updateCompany(cid, …)`. CSV/JSON go through `importData`, with the `.other` retry and the JSON-to-text fallback. Then `learn`.
  - `template(k, plat)`
  - `clearData(cid, k)`
  - `loadBase(cid)`, `loadCamp(cid, campId)`
- `DataScreen` renders, in order:
  - the header (PH7 copy) with the `syn` badge
  - the band h2
  - the demo line
  - the six cards in `CONN` order
  - "Add several files at once"
  - a placeholder slot for the Canva card (filled in Task 6)
- Cards carry the old classes and the `data-meta` / `data-google` attributes. A meta import that meets `wantsTag` opens Tag posts (Task 7). Until Task 7 this is a no-op flag in `useWork` (`tag: { cid, f, p } | null`).

- [ ] **Step 1:** Write `DataScreen.test.tsx` (endpoints mocked):
  - `six cards in the old order, with Added / Not added yet`
  - `adding the ga4 sample on the GA4 card adds rows and shows Last update`
  - `a ga4 file on the Facebook card is moved to GA4 and the toast says so`
  - `an Excel file imports through readSheets (SheetJS stubbed)`
  - `Template downloads the old header and example row`
  - `Remove data on Instagram keeps Facebook rows and their import record`
  - `demo mode: Add demo results imports the fixtures and shows the synthetic badge`
  - `Sources: a CSV dropped on Sources is imported, not refused`
  - `Sources: Load synthetic demo materials also adds the base results when there are none`
  - `Arabic labels and right-to-left layout`
- [ ] **Step 2:** See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All suites pass.
- [ ] **Step 5:** Commit: `Data screen: cards, imports, templates, demo results`.

### Task 5: Connection state and the OAuth return

**Files:**
- Create:
  - `web/src/state/links.ts`, `web/src/state/links.test.ts`
  - `web/src/shell/oauthReturn.ts`
- Modify:
  - `web/src/api/endpoints.ts` (the Meta, Google and Canva endpoints above)
  - `web/src/App.tsx` (call `oauthReturn` once after boot)
  - `server/meta.js` (251, 287), `server/google.js` (233, start), `server/canva.js` (191, start)
  - `test/meta.test.js`, `test/google.test.js`, `test/canva.test.js`

**Interfaces:**
- Produces `useLinks` (not persisted):
  ```ts
  {
    meta: Record<cid, MetaInfo | 'load' | 'err'>;
    google: Record<cid, GoogleInfo | 'load' | 'err'>;
    gopt: Record<cid, GOpt>;   // GOpt = { st, code?, properties, sites, ev }
    gpick: Record<cid, string>;
    canva: Record<cid, CanvaInfo | 'load' | 'err'>;
    busy: { meta?: cid; google?: { cid; k }; canva?: cid };
  }
  ```
  Types come from the map §5. It also produces `linkInfo(kind, cid)`, which fetches once per company, as `metaInfo` / `googleInfo` / `canvaInfo` do, and `resetLinks(cid?)`.
- Server: `POST …/{meta,google,canva}/start` accepts an optional body `{ back: 'app' }`. Then the state is `'app.' + random` and the callback redirects to `/app/integ?<name>=<code>`. Without it, nothing changes.
  - The `signedInOrBack` redirect (app.js 76) has no state to read. It stays `/?<name>=signin`.
- Produces `oauthReturn(): void`:
  - It reads `meta|google|canva` from the query at `/app/integ` and removes it (`history.replaceState`).
  - It resets `useLinks`, then shows the toast from `META_BACK` / `GOOGLE_BACK` / `CANVA_BACK` (3564, 3584, 3896), copied into `links.ts`.

- [ ] **Step 1:** Write the tests.
  - Node:
    - `meta start with back app redirects the callback to /app/integ`
    - the same for Google and Canva
    - `start without back keeps the old redirect`
  - Web:
    - `linkInfo fetches once per company and caches it`
    - `oauthReturn shows the old toast and clears the query`
    - `a 503 start shows "not set up"`
- [ ] **Step 2:** See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All suites pass.
- [ ] **Step 5:** Commit: `Connections: state and return to the React app`.

### Task 6: Live connections on the cards, sync, and Canva

**Files:**
- Create:
  - `web/src/screens/Data/GoogleBlock.tsx`, `MetaLine.tsx`, `CanvaCard.tsx`
  - `web/src/state/linkActions.ts`, `web/src/state/linkActions.test.ts`
- Modify: `SourceCard.tsx`, `DataScreen.tsx`

**Interfaces:**
- Consumes: `useLinks` and `linkInfo` (Task 5); `importData` (Task 2).
- Produces (`linkActions.ts`). Behaviour and messages are as at 5236–5261 and 3961–3963.
  - **Meta:** `metaStart(cid)`, `metaSync(cid, plat)`, `metaOff(cid)`.
    - `metaSync` does the platform|post_id theme carry-over and old-copy removal, and closes Tag posts when nothing is left untagged. It does not call `learn`.
  - **Google:** `googleStart(cid)`, `googleSave(cid, choice)`, `googleSync(cid, k)`, `googleOff(cid)`.
    - `googleSync` replaces earlier rows dated within `[from, to]`.
  - **Canva:** `canvaConnect(cid)`, `canvaCheck(cid)`, `canvaOff(cid)`.
    - `canvaConnect` sets `sessionStorage.cvBack = 'integ'`.
  - Each sync writes through `updateCompany(cid, …)` with the `cid` it started in.
- `GoogleBlock` is `googleBlock` (3571): property/site selects, key events loaded when a property is picked, "Save choice". `MetaLine` is the page line. `CanvaCard` is `mkCanva` (3898).

- [ ] **Step 1:** Write `linkActions.test.ts` (endpoints mocked):
  - `Meta sync imports rows and records origin meta-api`
  - `a re-synced post keeps its confirmed theme and appears once` (Review Focus 5)
  - `Google sync replaces the synced days and keeps other days`
  - `a sync started in company A lands in A after switching to B` (Review Focus 4)
  - `409 shows Reconnect needed; 429 shows the wait message`
  - `Disconnect asks first and clears the card's live state`

  Then `DataScreen.test.tsx`:
  - `a connected GA4 card shows the property select and saves the choice`
  - `the Canva card shows its five states`
- [ ] **Step 2:** See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All suites pass.
- [ ] **Step 5:** Commit: `Data screen: live connections and Canva`.

### Task 7: Tag posts

**Files:**
- Create:
  - `web/src/lib/tagging.ts`, `web/src/lib/tagging.test.ts`
  - `scripts/golden/cases/tagging.mjs`, `web/src/lib/golden/tagging.json`
  - `web/src/screens/Data/TagPosts.tsx`, `PostReader.tsx`, `TagPosts.test.tsx`
- Modify:
  - `DataScreen.tsx` (renders `TagPosts` when `useWork.tag` is for this company and there are meta rows)
  - `web/src/api/endpoints.ts` (`suggestThemes`)

**Interfaces:**
- Produces (`tagging.ts`): `TH_STOP`, `thStem`, `thRe`, `tagged`, `tagLangOf`, `suggestTheme(r, T)`, `suggestThemes(c)`, `tagFix(r, v)`, `TAG_PAGE = 100`, `TAG_AI_BATCH = 40`, and `tagRows(c, f, p)` (the filter, sort and slice that `tagView` and `tagAll` share).
- **Screen:** `tagView` (5374) and `tagEnd` (5368).
  - `tagDone('audit')` goes to the Recommendations view, which still shows "not moved yet".
  - `toThemes` goes to `/app/know#k-themes`.
- **AI suggestions** (`tagAi`, 5397):
  - Batches of 40, after the company's save has gone through (`sync.ts` flush).
  - `needs: 'themes'` gives the old message; 429 and 503 are handled.

- [ ] **Step 1:** Golden cases:
  - `suggestTheme` on English and Arabic captions against 3 approved themes
  - `suggestThemes` on the flownest fixtures
  - `tagFix` with a theme and with `''`
  - `tagRows` for each filter
- [ ] **Step 2:** Write the tests.
  - `tagging.test.ts`: `tagging rules match the old page (golden)`.
  - `TagPosts.test.tsx`:
    - `importing an untagged meta file opens Tag posts`
    - `confirming a suggestion marks it Confirmed and moves the progress bar`
    - `Use all suggestions confirms only the rows shown`
    - `a theme no longer approved is refused`
    - `AI suggestions arrive in batches of 40 and are marked as AI`
    - `fewer than 2 themes shows the warning with a link to Company info`
    - `the post reader opens, and closing returns focus`
    - `Arabic labels`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All suites pass.
- [ ] **Step 5:** Commit: `Tag posts`.

### Task 8: Browser check, parity and handoff

**Files:**
- Create: `e2e/data.spec.ts`
- Modify: `IMPLEMENTATION_STATUS.md`, `NEXT_AGENT_PROMPT.md`

- [ ] **Step 1:** Write `e2e/data.spec.ts`. The server runs with `BRANDPILOT_DEMO=1`. The test's path:
  1. register a demo company
  2. Data: Add demo results
  3. the GA4 card shows Added, and the synthetic badge shows
  4. add `sample-data/native/facebook-native.csv` on the Facebook card
  5. Tag posts opens
  6. confirm one suggestion
  7. Back to Data
  8. reload: the rows and the confirmed theme are kept
  9. Remove data on Facebook
  10. switch to Arabic: `dir=rtl` and the Arabic heading
- [ ] **Step 2:** Run `npm run test:e2e`. Expected: every spec passes, including `data.spec.ts`.
- [ ] **Step 3:** Update the parity table row `integ` (EN, AR, 1280, 375, e2e = ✓, owner batch 1) and the handoff files. Note there that Meta/Google/Canva sign-in needs real app keys and was not run in the browser.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Both pass.
- [ ] **Step 5:** Commit: `Data screen: browser check and handoff`.
