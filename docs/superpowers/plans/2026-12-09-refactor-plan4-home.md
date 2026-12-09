# Refactor Plan 4: Home, the Guide, the command menu and Arabic isolation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port Home (view `dash`, normal and setup mode) and the two shell pieces every screen still lacks: the **Guide** (header button and panel) and the **command menu** (Search or ask… Ctrl K), including the FlowNest demo setup. Also port the old page's **Arabic isolation pass**, which makes mixed Arabic and Latin text read correctly on every screen.

**Architecture:** Four shared foundations that later plans use:
- **The recommendations cache** (`state/recs.ts`): the old `recsGet` and `audit`.
- **The chosen period**, kept in the app preferences.
- **Tasks**: `lib/tasks.ts` (`mkTask`, `trackStep`).
- **The evidence list**: `ui/Evidence.tsx` (`recDL`, `evCard`, `confChip`).

On top of those come the Guide's step model (`lib/flow.ts`, the old `FLOW`) and the command menu (`shell/CommandMenu.tsx`).

**Tech Stack:** as Plans 1–3.

**Spec:** `docs/superpowers/specs/2026-12-07-react-refactor-design.md` §5.6 step 4. Map: `docs/superpowers/plans/2026-12-09-plan4-home-map.md`. Line numbers refer to `public/index.html` at 2be9623.

## Global Constraints

- **Behaviour, wording and look:** behaviour, wording (EN and AR) and CSS class names are copied from `public/index.html`, which stays frozen. Every pure function ported here has a golden test, recorded from the old page with `npm run golden:record <module>`.
- **Company changes** happen only through `updateCompany(cid, …)`. Server state (the audit cache, the Guide's open state) is never saved in the company.
- **Screens not moved yet:** buttons that lead to them navigate there and show the "not moved yet" card, until their plan wires them:
  - "Create campaign" → `/studio?rec=<id>` (Plan 7)
  - the ask box → `/director?q=<text>` (Plan 6)
  - "All next steps" → `/audit` (Plan 5)
- **Dead old code is not ported:** `journeyBar` / `journey`, `hkCard`, `healthTile`, `needsHTML`, `nextStrip`, the unused `audit` / `health` calls in `dash0`, `fgOpen` / `fgMin`, and `seed()`.
- **Quirks copied as they are:** the greeting has no user name (the server sends none). The Home ask box is kept, although a comment at 5356 says it was removed.
- **Decision (builder's call):** the chosen period (`'7' | '28' | '90' | 'all'`, default `'28'`) and the Guide's open state are kept in the React preferences (`brandpilot.app.v1`), next to `lang` and `active`.
- **Decision (builder's call):** `demoCo` is ported **without** `demoCamp` (making the demo campaign needs the studio's campaign builder). Plan 7 adds it.
- After every task, update `IMPLEMENTATION_STATUS.md` (parity row `dash`) and prepend a dated line to `NEXT_AGENT_PROMPT.md`.

## Review Focus

1. **Switching period or language while the recommendations are loading.** The answer for the old key never shows under the new one. One request per key (company, saved version, period, language). Pinned in Task 1.
2. **A company that has never been saved, or a failed audit request.** Home shows "Working out your next step…" and then the error state, never a blank. It retries after 10 s, as the old page did. Pinned in Task 1.
3. **Arabic text with Latin brand names, URLs and numbers.** They read left to right inside Arabic sentences, on every screen, including ones already ported. Pinned in Task 2.
4. **The command menu.** Ctrl/⌘+K toggles it. `/` opens it only when you are not typing in a field and no dialog is open. Escape and Tab return focus to where you were. Pinned in Task 6.
5. **A brand-new company.** Home is in setup mode. Adding a website or text starts the **visible** five-step reading (the old page ran it on Home), and Home switches to the findings view when reading finishes. Pinned in Task 4.

---

### Task 1: Recommendations cache, period, tasks and the evidence list

**Files:**
- Create:
  - `web/src/state/recs.ts`, `web/src/state/recs.test.ts`
  - `web/src/lib/tasks.ts`, `web/src/lib/tasks.test.ts`
  - `web/src/ui/Evidence.tsx`, `web/src/ui/Evidence.test.tsx`
  - `scripts/golden/cases/home.mjs`, `web/src/lib/golden/home.json`
- Modify:
  - `web/src/api/endpoints.ts` (`getAudit`, `postTrack`)
  - `web/src/i18n/lang.ts` + `web/src/state/store.ts` (`range` in the preferences, `setRange`)
  - `web/src/state/sync.ts` (expose `savedVersion(cid): string`, the body last sent, for the cache key)

**Interfaces:**
- Produces `useRecs` (not persisted) and `recsGet(cid, range, lang): { items, all, ok, loading, err, period }`:
  - The key is `savedVersion(cid)|range|lang`.
  - It fetches once per key and retries after 10 s on error.
  - `items` are the entries without `rule`.
  - It is the old 2786–2792.
- Produces `mkTask(c, x, src): Task` (4969) and `trackStep(cid, recId, kind, ref, range)` (4951; errors ignored).
- Produces, in `ui/Evidence.tsx`: `RecDL`, `EvCard`, `ConfChip` and `evClean` (3304–3313, `confL` 2828), and `Skel` (3249).
- Produces `RangeSelect` (3251).

- [ ] **Step 1:** Golden cases:
  - `mkTask` on a company with and without data
  - `evClean` on 6 evidence strings
  - `recDL` and `evCard` HTML for 3 audit items taken from a FlowNest audit reply (record the HTML; the test compares text and structure)
- [ ] **Step 2:** Tests:
  - `recs: one request per key; the reply for an old key is dropped after a period switch` (Review Focus 1)
  - `recs: an error retries after 10 s; a never-saved company waits` (Review Focus 2)
  - `mkTask and the evidence list match the old page (golden)`
  - `trackStep posts the step and ignores errors`
  - `the period is remembered across reloads`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Home foundations: recommendations cache, period, tasks, evidence list`.

### Task 2: Arabic isolation on every screen

**Files:**
- Create: `web/src/ui/bidi.ts`, `web/src/ui/bidi.test.ts`
- Modify: `web/src/shell/Shell.tsx`, so that after each render of `<main>` in Arabic it runs the pass.

**Interfaces:**
- Produces `bidiPass(root: HTMLElement): void`. It ports `BD`, `BDSKIP` and `bd()` (2306–2309) and `bidiPass` (3267–3274): Latin and number runs inside Arabic text are wrapped in `<bdi dir="ltr">`, and form fields, code and already isolated runs are skipped.
- Shell runs it with a `MutationObserver` on `<main>` while the language is Arabic. It must never touch React-owned text nodes in a way React later re-renders over. Rule: only wrap text nodes inside elements whose children are all text. Otherwise rule and ledger.

- [ ] **Step 1:** Golden cases: `bd()` on 8 strings (brand names, URLs, "14-day", percentages, phone numbers, mixed); `bidiPass` on 4 HTML snippets (recorded as the resulting `innerHTML`).
- [ ] **Step 2:** Tests:
  - `bidi: matches the old page (golden)`
  - `the Company info and Data screens in Arabic isolate Latin runs` (render, then check `bdi[dir=ltr]` around "FlowNest" and "GA4")
  - `editing a field after the pass does not break React` (type into a profile field in Arabic)

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. All pass.
- [ ] **Step 5:** Commit: `Arabic isolation on every screen`.

### Task 3: Home — normal mode

**Files:**
- Create: `web/src/screens/Home/HomeScreen.tsx`, `HomeNormal.tsx`, `HomeScreen.test.tsx`, `web/src/lib/home.ts`
- Modify: `web/src/App.tsx` (route `/` → HomeScreen)

**Interfaces:**
- Produces `greet(hour, L)` (3350), `goalTxt(c, lang)` (3351), `ASKQ(L)` (5590), `stepOf(x, L)` (5632), and `homeSentence(c, P, a, recs, L)`, the header sentence from 3352–3358.
- **Screen:** `homeHTML` (3352–3372). Copy:
  - the next step and its button choice (`campOpen` / `recCamp` / go `auto` / `recTask`)
  - "See why" with `RecDL`
  - the key numbers with ↑/↓%
  - the ask box and pills
  - every empty state
- **Visits:** navigating to any view records `c.visits[view] = 1` (the old `A.go`). This is done in `Shell` on route change, once per view per company.

- [ ] **Step 1:** Golden cases for `greet`, `goalTxt`, `stepOf`, `ASKQ` and `homeSentence` on 4 companies (no data, GA4 only, tracked enquiries, Arabic).
- [ ] **Step 2:** Tests:
  - `Home shows the next step from the audit and adds it to my tasks`
  - `the button is Open the campaign when one exists for that recommendation`
  - `key numbers show the change against the previous period`
  - `changing the period refetches and updates the sentence`
  - `the ask box opens the Director with the question`
  - `loading and empty states`
  - `visiting Results records visits.analytics`
  - `Arabic`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Home: normal mode`.

### Task 4: Home — setup mode

**Files:**
- Create: `web/src/screens/Home/HomeSetup.tsx`, `HomeSetup.test.tsx`
- Modify:
  - `web/src/screens/Sources/SourcesScreen.tsx`: `AddSourceBox` gets a `home` prop that shows the Company name field while the name is the default, and names the company from the website title (`guessName`, the old `addSrc` 3441).
  - `web/src/state/discover.ts`: a `visible` option, so Home runs the animated five-step reading.

**Interfaces:**
- Produces `inSetup(c, entry)` (5287) and `setupView` (5344–5355), with its four states in priority order:
  - reading the website (`ReadTracker`, which hides its finished state on Home)
  - reading materials (the `DISC` list and the "how" cards)
  - findings found (3 `kpi` cards, examples, Approve N source-stated facts → `BulkDialog`)
  - start (`AddSourceBox home`)

- [ ] **Step 1:** Tests:
  - `a new company sees the start state with the company name field`
  - `pasting a website names the company from its title and shows the reading tracker`
  - `pasting text shows the five reading steps, then the findings view` (Review Focus 5)
  - `Approve N source-stated facts opens the review dialog`
  - `once a fact is approved Home leaves setup`
  - `Arabic`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Home: setup mode`.

### Task 5: The Guide

**Files:**
- Create:
  - `web/src/lib/flow.ts`, `web/src/lib/flow.test.ts`
  - `scripts/golden/cases/flow.mjs`, `web/src/lib/golden/flow.json`
  - `web/src/shell/Guide.tsx`, `Guide.test.tsx`
- Modify:
  - `web/src/shell/Shell.tsx` (header button before the search button; panel as the first child of `<main>`)
  - `web/src/state/store.ts` (`gdOpen` in the preferences)

**Interfaces:**
- Produces `FLOW(c, L): Step[]`, `flowCur(c)`, `stepView(step)` and `FLOW_DO` / `FLOW_G` (3171–3196).
  - The `serOf` and `thOf` migrations run through `updateCompany` in an effect, never during render.
  - `c.guideSeen` is written the same way.
- **Screen:** `guideDock` (3202–3220): the button, the panel (header, progress, the three bodies, All steps, and the demo checklist `guideList` / `guideSteps` 3288–3299 in demo mode).
  - Where it is hidden, as in the map.
  - `flowGo` targets: those whose screen has not moved navigate there.
  - `discover` runs the reading.
  - `weekly` goes to `/auto` (Plan 6 runs it).

- [ ] **Step 1:** Golden cases: `FLOW` on 5 companies (empty, sources only, approved facts + data, a campaign, everything done) in EN and AR.
- [ ] **Step 2:** Tests:
  - `flow matches the old page (golden)`
  - `the Guide button toggles the panel and remembers it`
  - `the panel shows this screen's step, its checklist and the main button`
  - `hidden on Settings and on Home during setup`
  - `the demo checklist shows only in demo mode`
  - `focus moves into the panel and back`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `The Guide`.

### Task 6: The command menu and the FlowNest demo company

**Files:**
- Create:
  - `web/src/shell/CommandMenu.tsx`, `CommandMenu.test.tsx`
  - `web/src/state/demoCompany.ts`, `demoCompany.test.ts`
  - `scripts/golden/cases/demoReady.mjs`, `web/src/lib/golden/demoReady.json`
- Modify: `web/src/shell/Shell.tsx` (the `.cmdb` button with the platform key hint)

**Interfaces:**
- **Screen:** `ckItems(q)` (5504–5517) and `ckOpen` / `ckClose` / `ckRun` / the keys (5519–5536).
  - Groups: Go to (from `NAV` / `NAV_FOOT`), Demo, Actions, Companies, Campaigns, Audit findings, Knowledge (→ `/know` with the fact flashed), and "Ask the Director: “q”".
  - Same word matching, same order, at most 40.
  - It renders as a portal on `<body>` with the old markup (`.ck-ov`, `.ck`, `#ckq`, `#ckl`).
- Produces `demoCo(): Promise<string>` (5069), without `demoCamp`. It creates "FlowNest" on the server, applies `loadDemo`, then `demoReady(c)` (~5011–5030): read the sources, quote facts word for word, settle the trial conflict on 14 days, reject the two forbidden claims, approve the plain facts, publish.

- [ ] **Step 1:** Golden: `demoReady` on the FlowNest company after `loadDemo` (record the company's findings, versions and activity).
- [ ] **Step 2:** Tests:
  - `Ctrl+K and ⌘K toggle; / opens only outside fields and dialogs; Escape returns focus` (Review Focus 4)
  - `typing filters every group with all words; Enter runs; arrows move`
  - `Ask the Director: q opens the Director with the question`
  - `in demo mode, Create FlowNest demo company makes a ready company (golden)`
  - `Arabic labels`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Command menu and the FlowNest demo company`.

### Task 7: Browser check, parity and handoff

**Files:**
- Create: `e2e/home.spec.ts`
- Modify:
  - `scripts/review-shots.mjs`: add Home (setup and normal) and the Guide and command menu open. Make FlowNest through React's `demoCo` once it matches.
  - `IMPLEMENTATION_STATUS.md`, `NEXT_AGENT_PROMPT.md`

- [ ] **Step 1:** Write `e2e/home.spec.ts` (server with `BRANDPILOT_DEMO=1` in its own config project). The test's path:
  1. Register.
  2. Home is in setup mode.
  3. Paste text; the five steps run, then the findings view.
  4. Ctrl+K → "Create FlowNest demo company".
  5. Home shows the next step and the numbers.
  6. Add it to my tasks.
  7. Open the Guide.
  8. Switch to Arabic: `dir=rtl` and a `bdi` around "FlowNest".
  9. No sideways scrolling at 1280 and 375 pixels.
- [ ] **Step 2:** Run `npm run test:e2e`. Every spec passes.
- [ ] **Step 3:** Update the parity row `dash` and the handoff files.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Both pass.
- [ ] **Step 5:** Commit: `Home: browser check and handoff`.
