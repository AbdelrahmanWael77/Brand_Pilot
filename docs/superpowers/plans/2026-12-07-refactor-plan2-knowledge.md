# Refactor Plan 2: Company → Sources and Company info — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the two Company screens: **Sources** (view `onboard`) and **Company info** (view `know`). Port them from the current `public/index.html` (after newDesign) into the React app, with the same behaviour in English and Arabic.

**Architecture:**
- **Pure logic** goes to typed modules in `web/src/lib/`. Logic shared with the server goes to `shared/`. Every ported function is checked against **golden outputs recorded by running the old page's own function in a browser**, so behaviour is copied, not re-derived.
- **Long-running work** goes to a second, non-persisted store (`useWork`), the React equivalent of the old page's `SRV`: website reading, AI reading and brand scans.
- **Server approvals** (newDesign P4) are synced after each successful save, as the old page's `decSync` does.

**Tech Stack:** as Plan 1 (React 19, React Router 7, Zustand, Vite 8, Vitest 5, Playwright via Edge). pdf.js and SheetJS are already in `public/vendor/` and are loaded at runtime.

**Spec:** `docs/superpowers/specs/2026-12-07-react-refactor-design.md` (§5.6 step 2, §5.8 shared logic). Dependency map of the old code (line numbers, handlers, endpoints, state): `docs/superpowers/plans/2026-12-07-plan2-dependency-map.md`. Line numbers below refer to `public/index.html` at dev 3efb6af.

## Global Constraints

- Behaviour, wording (EN and AR) and CSS class names are copied from the current `public/index.html`. `public/` stays frozen.
- Every pure function ported in this plan has a golden test (Task 1 harness). A ported function that differs from its golden output is a bug in the port, never in the golden.
- Company changes happen only inside `useApp.getState().updateCompany(id, recipe)`. Server-side state (approval map, reading progress) never goes into the company blob.
- No new npm packages. pdf.js (`/vendor/pdf.min.mjs`, worker `/vendor/pdf.worker.min.mjs`) and SheetJS (`/vendor/xlsx.full.min.js`) are loaded at runtime from the server.
- The server API does not change. Endpoints used: `PUT /state`, `GET /facts`, `POST /facts/decisions`, `POST /facts/:fid/demo-expire`, `POST /website/pages`, `POST /fetch-url`, `POST /website/brand`, `POST /sources/extract`, `GET /api/ai/status`.
- Dead old code is not ported: `intakeHTML`, `siteNote`, `A.intake`, `A.kCat`, `A.kFilter`, `S.ui.kf`.
- **Decision (needs owner OK at plan review):** performance data files (`.csv`, `.json` exports, `.xls`, `.xlsx`) dropped on Sources are not imported in React yet. The old page imports them through `importData` and `learn`, which also update campaign results. The React app shows "Import performance data on the Data screen" with a link to `/` (the current app), until the Data screen moves in Plan 3. Text, HTML, PDF and image files work as before.
- After every task, update `IMPLEMENTATION_STATUS.md` (parity table rows `onboard` / `know`) and prepend a dated line to `NEXT_AGENT_PROMPT.md`.

## Review Focus

1. **A fact approved and then edited at once.** The decision reaches the server after the save. A decision refused as `no_evidence` leaves the fact pending, with the downgrade notice. Pinned in Task 5.
2. **Arabic documents.** Arabic PDF text with presentation forms comes out as readable Arabic (`pdfLine`), and the rules engine finds facts in Arabic sources. Pinned in Tasks 3 and 8.
3. **A website with many pages and a rate limit mid-read.** A 429 pauses the read for Retry-After seconds (5–900), shows the pause, and then continues. Pinned in Task 9.
4. **A very long paste or file (over 200,000 characters).** The source is cut, marked `cut: true`, and the row says so. Text with more than 2% control or replacement characters is refused with the old message. Pinned in Task 8.
5. **Switching company while a website or AI read is running.** Results land in the company that started the read (`cid`), never in the active one. Pinned in Tasks 9 and 10.

---

### Task 1: Golden harness, shared categories, text helpers

**Files:**
- Create: `scripts/golden/record.mjs`, `scripts/golden/cases/text.mjs`, `web/src/lib/golden/normalize.ts`, `web/src/lib/golden/text.json`, `shared/categories.ts`, `web/src/lib/text.ts`, `web/src/lib/text.test.ts`
- Modify: `server/extract.js` (import CATS from `shared/categories.ts`), `test/extract.test.js:68-80` (check against `shared/categories.ts` instead of reading `public/index.html`), `package.json` (script `golden:record` = `node scripts/golden/record.mjs`)

**Interfaces:**
- Produces: `scripts/golden/record.mjs <module>`
  - Starts the server on port 3101 (temp DB, `BRANDPILOT_DEMO=1`), opens `http://127.0.0.1:3101/` in Edge, and imports `scripts/golden/cases/<module>.mjs`.
  - That module exports `cases: { fn: string; expr: string }[]`. `expr` is JavaScript evaluated in the old page with its globals (`newCompany`, `applyDemo`, `extract`, …) that returns `{ in: unknown[]; out: unknown }`.
  - The script writes `web/src/lib/golden/<module>.json`.
  - Before every `expr` it seeds `Math.random` (mulberry32, seed 1) and stubs `Date` to `2026-12-07T10:00:00Z`, so ids and dates are stable.
- Produces: `normalize(x: unknown): unknown` in `web/src/lib/golden/normalize.ts`. It replaces every `/^[a-z]{1,2}[0-9a-z]{7}$/` id with `id#n` (n = order of first appearance) and drops `undefined` keys. Every golden test compares through it.
- Produces: `shared/categories.ts` exports
  - `CATS: { id: string; en: string; ar: string }[]`, copied from `CATS` at line 2573
  - `CAT_ORDER: string[]` (2574)
  - `REQ: { cat: string; en: string; ar: string }[]` (2576)
- Produces: `web/src/lib/text.ts` exports
  - `decEnt(s: string): string`
  - `htmlToText(html: string): string`
  - `headCat(heading: string): string | null`
  - `norm(s: string): string`
  - `isAr(s: string): boolean`
  - `isUrl(s: string): boolean`
  - `guessName(title: string, url: string): string`
  - `kCut(text: string): boolean`
  - `kSame(a: string, b: string): boolean`
  - `findQuote(sourceText: string, quote: string): { before: string; mark: string; after: string } | null`. This is the logic of `kCtx` (3523) without the HTML: 280 characters each side.

- [ ] **Step 1:** Write `scripts/golden/record.mjs` and `scripts/golden/cases/text.mjs`. Cases (at least): `decEnt` on `&#039;`, `&rsquo;`, `&amp;quot;` (two passes), `&nbsp;`, plain Arabic; `htmlToText` on a page with `<h1>`, `<h2>`, `<button>`, entities and scripts; `headCat` on 6 headings including one Arabic; `guessName` on 3 titles; `kCut` on 8 texts (English and Arabic joining words, ending punctuation, a digit, short text); `kSame` on 4 pairs; `kCtx` on an exact, a case-different and a 60-character-prefix quote, plus a missing one. Run `npm run golden:record text`. Expected: `web/src/lib/golden/text.json` exists, with one entry per case.
- [ ] **Step 2:** Write `text.test.ts`: `every text helper matches the old page (golden)`. It loops over `text.json` and asserts `normalize(fn(...in))` equals `normalize(out)`. For `findQuote` it compares with the golden `kCtx` HTML after stripping tags: `before + mark + after` equals the text, and `mark` equals the `<mark>` content. Run it and see it fail (module missing).
- [ ] **Step 3:** Implement `web/src/lib/text.ts` and `shared/categories.ts`. Switch `server/extract.js` to import `CATS` from `../shared/categories.ts`. Rewrite the `test/extract.test.js` "categories" test so it asserts the server's category list equals `shared/categories.ts` (ids and English names).
- [ ] **Step 4:** Run `npm test`. Expected: all suites pass, `typecheck` clean.
- [ ] **Step 5:** Commit: `Golden harness; shared categories; text helpers`.

### Task 2: Company load migrations and brand logic

**Files:**
- Create: `scripts/golden/cases/brand.mjs`, `web/src/lib/golden/brand.json`, `web/src/lib/brand.ts`, `web/src/lib/brand.test.ts`
- Modify: `web/src/state/company.ts` (`normalizeCompany` runs the migrations), `web/src/state/company.test.ts`

**Interfaces:**
- Consumes: `decEnt` (Task 1).
- Produces (`brand.ts`, behaviour as at 2649–2768):
  - `BRAND_DEF`
  - `logoOk(m): boolean`
  - `mediaOf(c: Company): Media[]`
  - `brandLogos(c: Company): Logo[]` (mutates, idempotent)
  - `logoUsed(c, mediaId): boolean`
  - `brandFont(c): string`
  - `FONT_LBL`
  - `applyBrand(c, f): void`
  - `brandOk(c, f): string | null`. Returns the failure message pair key instead of calling `toast`; `null` means ok.
  - `brandTxt(f): string`
  - `brandAdd(c, r: WebsiteBrandResult, url: string, logosPng: Record<string, LogoPng>): void`
  - `bTouch(c, f, evs?): void` (without `R()`)
- Produces (`company.ts`):
  - `normalizeCompany` now also runs, in the old `newCompany` order: the 9.3 `format` removal on `data.meta`, then `brandLogos`, then `deEntCo` (decode entities in `findings[].text/ev` and `sources[].text`)
  - the types `Media`, `Logo`, `Source`, `Finding` (all keys from the dependency map §5), exported

- [ ] **Step 1:** Add cases in `scripts/golden/cases/brand.mjs`:
  - `brandLogos` on: an old single `b.logo`; missing media; 5 logos
  - `applyBrand` with colours, font and logo findings
  - `brandOk` (colours empty, logo missing media, 4 versions)
  - `brandAdd` on a recorded `/website/brand` reply: the FlowNest demo site, or a hand-written reply with colours, neutrals, 2 fonts and 2 logos
  - `deEntCo` on a company with encoded text
  - `newCompany` on a blob with `data.meta[].format`
- [ ] **Step 2:** Record (`npm run golden:record brand`). Write `brand.test.ts` (`brand logic matches the old page (golden)`) and add to `company.test.ts`: `normalizeCompany runs the old load migrations (golden newCompany)`. See both fail.
- [ ] **Step 3:** Implement. Make `brandOk` return a key into a small `BRAND_ERR: Record<string, [en, ar]>` table, copied from the toasts at 2705.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit: `Brand logic and company load migrations`.

### Task 3: The rules engine (finding facts without AI)

**Files:**
- Create: `scripts/golden/cases/extract.mjs`, `web/src/lib/golden/extract.json`, `web/src/lib/extract.ts`, `web/src/lib/extract.test.ts`

**Interfaces:**
- Consumes: Task 1 text helpers and categories.
- Produces: `extract(c: Company): number`. It mutates `c.findings` exactly as the old `extract` (2582–2614) and returns the number of new findings.

- [ ] **Step 1:** Cases:
  - the FlowNest demo company (`applyDemo(newCompany({demo:'flownest'}))`), then `extract(c)`
  - the same company run a second time (dedupe)
  - a website source with headings, buttons, nav words and a brand line with hex colours
  - an Arabic document source with 3 headings
  - a source with a risk word (claim)
  - a company with one trial-length conflict (two sources, different trial days)
  - a company missing 5 essential topics (unknowns)
  - Each case's `out` is `c.findings` after the call, plus the returned count.
- [ ] **Step 2:** Record. Write `extract.test.ts` (`the rules engine matches the old page on every case (golden)`) and see it fail.
- [ ] **Step 3:** Implement `extract.ts`.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit: `Rules engine for finding facts`.

### Task 4: Knowledge rules (approve, scope, lanes, versions, themes)

**Files:**
- Create: `scripts/golden/cases/knowledge.mjs`, `web/src/lib/golden/knowledge.json`, `web/src/lib/knowledge.ts`, `web/src/lib/knowledge.test.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces (`knowledge.ts`), each as at the cited line:
  - `approveF(c, f): void` (2646)
  - `supF(f, c): boolean` (3459)
  - `kScope(c, cat?): { ready: Finding[]; plain: Finding[]; claims: Finding[]; skippedUnknown: number; skippedConflict: number }` (3461)
  - `confOpts(c): Finding[]` (3454)
  - `kLane(f, c): 'needs' | 'list'` (3478)
  - `kFold(c, cat): boolean` (3507)
  - `kStat(c, cat): 'pend' | 'ok' | 'miss'` (3487)
  - `kMatch(f, q): boolean` (3484)
  - `kSrcS(c, f): string` (3490)
  - `publishK(c): void` (5028, without `log`'s DOM; it still pushes the `activity` entry)
  - `essentials(c): { have: string[]; missing: string[] }` (from `kSum` 3516)
  - `THEME_MAX`, `themeKey`, `postThemes(c)` (3456)
  - `KCH(): { id: string; en: string; ar: string; cats: string[] }[]` (3475)
  - `knowledgeExport(c, now: string): object` (the `ex knowledge` JSON, 5268)
  - `aiPieces(text): string[]` (5311)
  - `aiAddFacts(c, src, facts, at): number` (5312)
  - `syncDowngrade` moves here as `downgrade(c, ids)` (already `applyDowngrade` in `company.ts`: re-export, do not duplicate)

- [ ] **Step 1:** Cases on the FlowNest company after `extract`:
  - `approveF` on a plain fact, a CTA in each language, a rules brand finding with colours, and a website brand finding
  - `kScope` with and without a category
  - `confOpts` and `kLane` for every finding
  - `kFold`, `kStat` and `essentials` per category
  - `publishK` twice, with a change in between
  - `kMatch` for 3 queries (one Arabic)
  - `aiPieces` on 150,000 characters
  - `aiAddFacts` with an overlapping quote and a new one
  - `knowledgeExport`
- [ ] **Step 2:** Record. Write `knowledge.test.ts` (`knowledge rules match the old page (golden)`) and see it fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit: `Knowledge rules`.

### Task 5: Server-recorded approvals

**Files:**
- Create: `web/src/state/approvals.ts`, `web/src/state/approvals.test.ts`
- Modify: `web/src/api/endpoints.ts` (new calls), `web/src/state/sync.ts` (`onSaved` callback), `web/src/state/store.ts` (wire it; `facts` slice)

**Interfaces:**
- Produces (`endpoints.ts`):
  - `listFacts(id): Promise<{ facts: ServerFact[]; tracked?: boolean }>`
  - `sendDecisions(id, decisions: Decision[]): Promise<{ results: DecisionResult[] }>`
  - `demoExpire(id, fid): Promise<{ fact: ServerFact }>`
  - The types `ServerFact`, `Decision`, `DecisionResult` follow `server/companies.js:554-590`.
- Produces (`sync.ts`): `SyncDeps.onSaved?(id: string): void`, called after each successful PUT.
- Produces (`approvals.ts`):
  - `decisionsFor(c: Company, map: Record<string, ServerFact>, tracked: boolean, today: string): Decision[]`. The rules of `decSync` (2624–2633): `dec` `r` → rejected; `p` with an approval → pending; `ra` while approved → approved, review in 365 days; approved with (`a`, or `user` and unrecorded while tracked) → approved, unless already approved on the server.
  - `srvOk(f, entry: { tracked: boolean; map } | undefined): boolean` (2620)
  - `approvalState(f, entry, demo: boolean): { kind: 'legacy' | 'saving' | 'expired' | 'unrecorded' | 'recorded'; by?: string; at?: string; reviewBy?: string } | null` (from `apprLine0` 2637)
  - `syncApprovals(id): Promise<void>`. Runs `GET /facts` → decisions → `POST /facts/decisions` → clears `dec` for the accepted ones (through `updateCompany`) → `GET /facts` → stores `facts[id] = { tracked, map }`. Guarded against re-entry.
- Produces (store): `facts: Record<string, { tracked: boolean; map: Record<string, ServerFact> }>`. `K(c, cat)` lives in `knowledge.ts`: `K(c, cat, entry)` returns the approved facts that pass `srvOk`.

- [ ] **Step 1:** Write the tests (endpoints mocked).
  - `decisionsFor` (golden): record `decSync`'s decision list in the old page for 6 situations (one per rule plus "already approved on the server").
  - `a save triggers the approval sync and clears sent decisions`
  - `a decision refused as no_evidence keeps the fact pending with its dec`
  - `approving a fact then editing it sends the decision once, after the save` (Review Focus 1)
  - `approvalState covers legacy, saving, expired, unrecorded and recorded`
- [ ] **Step 2:** See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit: `Server-recorded approvals`.

### Task 6: Company info screen: list, review and summary

**Files:**
- Create: `web/src/screens/Know/KnowScreen.tsx`, `KnowSummary.tsx`, `KnowNeeds.tsx`, `KnowToc.tsx`, `KnowSection.tsx`, `KnowBulkBar.tsx`, `BulkDialog.tsx`, `KnowScreen.test.tsx`; `web/src/ui/PageHeader.tsx`, `web/src/ui/Empty.tsx` (the old `ph` / `empty`)
- Modify: `web/src/App.tsx` (route `know` → `KnowScreen`)

**Interfaces:**
- Consumes: Tasks 4–5 and the store.
- UI state that lived in `S.ui` is local React state or URL state:
  - search `kQ` → `?q=`
  - `kPick` → state
  - `kOpen` / `kEmpty` / `kqAll` → state
  - `kEv` → `?f=<id>` (the drawer of Task 7)
- Behaviour, markup and classes as at 3453–3548:
  - header with "Review all N pending"
  - `kSum`: essentials chips, counts, History with Publish, the version list and the JSON export
  - `kNeeds`: conflicts with Keep / Evidence / Reject, and open questions with an answer form
  - `kToc` with search and jump
  - chapters from `KCH()` with `kSec` rows (approve / reject / pick, "Looks cut off" chip, show all, empty topics)
  - "Dismissed" with Back to review
  - the bulk bar
  - `BulkDialog` (the old `kDialog`)
- After approve or reject, focus moves to the next row (old wrapper at 5554).

- [ ] **Step 1:** Write `KnowScreen.test.tsx`:
  - `no findings shows the empty state with a link to Sources`
  - `rows are grouped by chapter and category, with status dots in the contents`
  - `search filters statements and shows "N statements match"`
  - `approve moves focus to the next row and the fact becomes confirmed`
  - `reject moves the fact to Dismissed; Back to review returns it`
  - `Review all with claims opens the dialog; "only source-stated" approves only plain facts`
  - `a conflict is resolved with Keep: the other options are rejected`
  - `an open question answered becomes a confirmed fact entered by the user`
  - `Publish adds a version; the export downloads the knowledge JSON`
  - `"Looks cut off" chip appears on a cut-off statement`
  - `Arabic labels and right-to-left layout`
- [ ] **Step 2:** See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit: `Company info screen`.

### Task 7: Evidence drawer, editing, adding facts, brand finding editors

**Files:**
- Create: `web/src/screens/Know/EvidenceDrawer.tsx`, `FindingCard.tsx`, `ApprovalLine.tsx`, `AddFactForm.tsx`, `BrandFinding.tsx`, `LogoPrep.ts`, `EvidenceDrawer.test.tsx`, `BrandFinding.test.tsx`

**Interfaces:**
- Consumes: Tasks 2, 4, 5, 6.
- `EvidenceDrawer` opens on `?f=<id>`. It traps focus, closes on Escape and returns focus to the opener. It shows `FindingCard` (the old `findCard`, 3467): edit text/category, the primary CTA toggle, an approval line through `approvalState` (Re-approve, and in demo mode "Put past review date" → `demoExpire`), and the source context from `findQuote` with the quote marked.
- `AddFactForm` (old `kAdd`, 5139) has the theme rules (`THEME_MAX`, duplicate check).
- `BrandFinding` (old `brandBody` / `brandBox` 2743–2768): colours (reorder, remove, hex edit, add up to 12), font, logo upload (≤500 KB), and use / version select.
- `LogoPrep.ts`: `logoPng(dataUrl): Promise<string>` and `logoTone(dataUrl): Promise<{ lum: number; tone: string; box: boolean }>`. These are the canvas code at 2663–2671. In tests the canvas is stubbed; behaviour is checked in Task 11's browser test.

- [ ] **Step 1:** Write the tests:
  - `the drawer shows the quote in its source, closes on Escape and returns focus`
  - `editing text and category saves and marks the fact edited`
  - `only one primary call to action per language`
  - `the approval line shows "Approved by X on D · review by D" and Re-approve on an expired fact`
  - `adding a theme over the limit or a duplicate is refused with the old message`
  - `brand colours: reorder, remove, edit hex, add (max 12)`
  - `a logo over 500 KB is refused`
- [ ] **Step 2:** See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit: `Evidence drawer, editing and brand finding editors`.

### Task 8: Sources screen and file reading

**Files:**
- Create: `web/src/screens/Sources/SourcesScreen.tsx`, `AddSourceBox.tsx`, `SourceRows.tsx`, `BrandCard.tsx`, `ProfileForm.tsx`, `SourcesScreen.test.tsx`; `web/src/lib/sources.ts`, `web/src/lib/sources.test.ts`; `web/src/lib/pdf.ts`, `web/src/lib/pdf.test.ts`; `scripts/golden/cases/sources.mjs`, `web/src/lib/golden/sources.json`
- Modify: `web/src/App.tsx` (route `onboard`)

**Interfaces:**
- Produces (`sources.ts`):
  - `addSource(c, title, kind, text): Source | null`, as 4971: HTML to text, cut at 200,000 characters with `cut: true`
  - `addText(c, title, kind, text): { ok: true; source: Source } | { ok: false; why: 'empty' | 'binary' }`, as 5003: the 2% control/replacement-character rule
  - `fileKind(name): 'image' | 'text' | 'html' | 'pdf' | 'data' | 'other'`
  - `textKind(name, isHtml): 'website' | 'portfolio' | 'document'`
  - `SRC_MAX`, `SRC_FILE_MAX`
- Produces (`pdf.ts`):
  - `pdfLine(items): string` (5035, the Arabic presentation-form repair, golden)
  - `readPdf(file): Promise<{ title; kind; text } | { error: 'password' | 'damaged' | 'too_large' }>`. It loads `/vendor/pdf.min.mjs` with `import(/* @vite-ignore */ '/vendor/pdf.min.mjs')`.
- Screen (3377–3451): page header (demo button in demo mode, "Review N in Company info"), the add-source card (paste text or a website address, choose or drop files), the "Reading finished" note, "Your sources (n)" with Read my sources / Add a source, rows with a ⋯ menu (Read again with AI, Remove), creative assets, the brand card, and the Company profile `<details>`.
- Data files (`csv`/`json` export/`xls`/`xlsx`) show the Global Constraints message and are not imported.

- [ ] **Step 1:** Golden cases for `pdfLine` (Arabic presentation forms with Latin and digit runs, Persian letters), `addSource` (HTML, 210,000 characters), `addText` (binary-looking text) and `guessName`. Then the tests:
  - `sources helpers match the old page (golden)`
  - `pasting text adds a document source and finds facts`
  - `a 210,000-character paste is cut and the row says so` (Review Focus 4)
  - `binary-looking text is refused with the old message`
  - `an image under 500 KB goes to creative assets; a larger one is refused`
  - `a data file shows the "Import on the Data screen" message`
  - `remove deletes the source and only its pending findings`
  - `profile edits save; website gets https://; the objective edit clears the Arabic objective`
  - `Arabic labels and right-to-left layout`
- [ ] **Step 2:** See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit: `Sources screen and file reading`.

### Task 9: Website reading and brand scan

**Files:**
- Create: `web/src/state/work.ts` (the `useWork` store), `web/src/screens/Sources/ReadTracker.tsx`, `SitePicker.tsx`, `web/src/state/website.ts`, `web/src/state/website.test.ts`
- Modify: `web/src/api/endpoints.ts` (`websitePages`, `fetchUrl`, `websiteBrand`)

**Interfaces:**
- Produces `useWork` (not persisted), with state `{ rd, scanning, site, brandBusy, brandNotes, aiRead, aiWait, aiDone }`, typed after the dependency map §6 and §7. Every entry carries `cid`.
- Produces (`website.ts`), behaviour as at 4970–5008 and 5072–5101:
  - `scan(cid, url)`
  - `readPages(cid, urls)`: 4 at a time; on 429 pause for Retry-After clamped to 5–900 s, then continue; duplicates skipped with `pgKey` / `siteHave`
  - `skip()`, `brandScan(cid, url)`: `logoPrep` from Task 7, then `brandAdd`
  - `siteGoOn(cid)`: brand scan once, then fact finding (Task 10)
- `SitePicker` is the old `sitePick` dialog (select pages, read all, skip). `ReadTracker` is `readTrack` (steps, elapsed seconds).

- [ ] **Step 1:** Write `website.test.ts` (endpoints mocked, fake timers):
  - `scan adds the first page and offers the links to pick`
  - `pages are read 4 at a time and duplicates are skipped`
  - `a 429 pauses for Retry-After (clamped 5–900 s) and then continues` (Review Focus 3)
  - `results go to the company that started the read after a company switch` (Review Focus 5)
  - `the brand scan adds pending colour, font and logo findings`
  - `a blocked or invalid address shows the old error text`
- [ ] **Step 2:** See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit: `Website reading and brand scan`.

### Task 10: Finding facts: rules and AI reading

**Files:**
- Create: `web/src/state/discover.ts`, `web/src/state/discover.test.ts`, `web/src/screens/Know/WorkStatus.tsx` (the old `kWork`), `web/src/screens/Sources/AiNote.tsx` (the old `aiDiscNote`)
- Modify: `web/src/api/endpoints.ts` (`extractFacts`, `aiStatus`)

**Interfaces:**
- Produces (`discover.ts`):
  - `discover(cid)`: the rules engine (Task 3), then the AI if it is on. This replaces the old 5-step ticker with the same steps.
  - `autoDiscover(cid)`: 500 ms debounce
  - `aiRead(cid, sourceIds?)`: 3 workers, pieces from `aiPieces`. A 429 pauses as in Task 9. A 503 marks the AI as off. Any other error stops the run with `err: 'fail'`. Each source gets `aiAt`.
  - `aiAddFacts` (Task 4) adds the facts.

- [ ] **Step 1:** Write `discover.test.ts`:
  - `Read my sources runs the rules engine and reports the number of new findings`
  - `AI reading splits long text and adds facts with by: ai`
  - `a 503 turns AI reading off without losing rules findings`
  - `AI results land in the company that started the read` (Review Focus 5)
  - `adding a source starts fact finding after 500 ms`
- [ ] **Step 2:** See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit: `Finding facts with rules and AI`.

### Task 11: Browser check, parity and handoff

**Files:**
- Create: `e2e/knowledge.spec.ts`
- Modify: `IMPLEMENTATION_STATUS.md`, `NEXT_AGENT_PROMPT.md`

- [ ] **Step 1:** Write `e2e/knowledge.spec.ts`. The server runs with `BRANDPILOT_DEMO=1`. Path:
  1. register
  2. Sources → "Load synthetic demo materials"
  3. Read my sources
  4. Company info shows findings
  5. approve one, reject one, Back to review
  6. open the evidence drawer (the quote is marked)
  7. Publish
  8. reload: the approval is kept and the approval line reads "Approved by … on …"
  9. switch to Arabic: `dir=rtl`, headings in Arabic
  10. Sources → paste a text → a new source row
  11. upload a small PNG logo on a brand finding → the logo shows
- [ ] **Step 2:** Run `npm run test:e2e`. Expected: 2 passed.
- [ ] **Step 3:** Update the parity table rows `onboard` and `know` (EN, AR, 1280, 375, e2e = ✓, Owner batch 1), and the handoff files.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Both pass.
- [ ] **Step 5:** Commit: `Company screens: browser check and handoff`.
