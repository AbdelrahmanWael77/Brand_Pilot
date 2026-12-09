# Plan 4 map: Home (view `dash`), the Guide and the command menu

Source: `public/index.html` at 2be9623. Line numbers refer to that file. Mapped 2026-12-09.

## Wrappers (whole file searched)

**`V.dash`:** base at 3373, wrapped at 5356 by `dash0` (`inSetup(c) ? setupView(c) : dash0(c)`). Nothing else re-wraps Home.

**Actions Home reaches that are wrapped:**
- `A.go`: base 5067, wrapped at 5552 (`S.ui.kEv=null`).
- `A.recCamp`: 5152, then 5730 (sets `stv='camp'`, opens review when there are assets), then 5773 (`rvG=null`, then `campNames`).
- `A.campOpen`: base 4291 is replaced at 5582, then wrapped at 5731.
- `A.campNew`: 5186 → 5732.
- `A.mkOpen`: 4004 → 5734.
- `A.navT`: 5560 (moves focus).

## What the user sees

**Choosing a view:** `inSetup(c)` (5287) is true when there is no approved finding and `!periods(c)`. Then `setupView` (5344–5355) shows; otherwise `dash0` (3373–3375).

`dash0` computes `audit(c)` and `health(c,A_)` but never uses either. Its "First run" hero is practically unreachable. Otherwise it renders `homeHTML`.

**`homeHTML` (3352–3372, class `.h7`):**
1. **Header:**
   - `greet()` (3350) plus `USER.name`. The name is always empty, because `/api/auth/me` returns only `{id, email}`.
   - A sentence: "{In the last N days}, {name} had {X website visits} and {Y enquiries}". Visits show only when there are ga4 rows; enquiries only when `tracked(c)`. Otherwise it reads "Add your results…".
   - The first non-`strong` recommendation title, in coral (`mark.h7-hi`).
   - The period select `data-c="range"` (`rangeSel` 3251), shown only when there is data.
2. **"Your next step" (`.h7-next`):**
   - `x` is the first `recsGet(c).items` entry whose kind is not `strong`.
   - Title from `stepOf(x)` (5632); why from `evClean(x.ev[0])`.
   - The button is the first of these that applies:
     - a campaign for this recommendation already exists → `campOpen`
     - `x.make === 'campaign'` → `recCamp`
     - a task for it already exists → go `auto`
     - otherwise → `recTask`
   - Link "All next steps" → `audit`.
   - `<details>` "See why": `x.action`, `x.why`, `recDL(x, 1)`.
   - Loading: "Working out your next step…" with `SKEL(2)`.
   - Empty: "Add a source…" → `onboard`.
3. **Key numbers (`.h7-nums`):**
   - The goal line from `goalTxt(c)` (uses `objectiveAr` in Arabic).
   - Up to 3 numbers, each with ↑/↓% against the previous period: visits (ga4), enquiries (when tracked), qualified leads (when there are lead rows).
   - "Compared with…" and "All numbers" → `analytics`.
   - Empty: "Add data" → `integ`.
4. **Ask box:** `form data-s="askNext"` (input `q`, at most 1000 characters), plus 3 pills from `ASKQ()` (5590) that call `askQ` and go to the Director.

**`setupView`, by priority:**
- (a) `readTrack(c, true)` is not empty: the site-reading tracker.
- (b) `S.ui.disc`: "Reading your materials…", the 5-step `DISC()` list, and the "how" cards.
- (c) The company has findings: "Here is what BrandPilot found", then:
  - 3 `kpi()` cards: ready (`supF`), need a decision, open questions
  - up to 4 examples
  - buttons `kBulk`, `know`, `onboard`
- (d) Otherwise: "Let's get to know your business", then:
  - `addBox(c, true)` with an optional **Company name** field while the name is the default (`DEFN`)
  - a note about unreadable files
  - the "how" cards

**Dead code, not ported:** `hkCard` 3340, `healthTile` 3333, `journeyBar` 3222 and `journey()` 5288 (only `journeyBar` uses it), `needsHTML` 3238, `nextStrip` 3198, `wtopHTML0`, `sideHTML0`.

## Logic

- **`recsGet` / `recsLoad` / `recsKey` (2786–2791) and `audit(c) = recsGet(c).items`:**
  - Calls `GET /api/companies/:id/audit?range&lang`.
  - Cached in `SRV.recs[id]`, keyed by the sync state (`SYNC.sent`), range and language.
  - Reply: `{ period, synthetic, items:[{ id, kind:'strong'|'weak'|'risk'|'opp'|'gap', cls, basis, title, why, action, ev[], evidence[], make, step?, exp?, seg?, metric, obj, need, v, e, f, u, score, conf, confidence:{level, why}, rule, engine, period, dataset, rows, sources[], calc[], assumptions[], plat }] }`.
  - Home uses the items without `rule`.
  - The reply carries an `X-Trail-Batch` header.
- **`health` (2794)** is unused on Home (it is for Results). **`insights` (2837)** and **`weeklySummary` (2853)** belong to My tasks.
- **`FLOW(c)` (3176–3196, with `FLOW_DO`, `FLOW_G`, `stepView` 3194, `flowCur` 3196):** 7 steps, each `{k, g, icn, l, views[], why, checks[{l, d, go, opt, a}], n, opt, done, needs[], before[]}`.
  - It reads: findings, data, campaigns, `visits`, `series`, `creatives`, `threads`/`chat`, `weekly`, `tasks`, `exported`, `downloaded`, brand logos.
  - It mutates the company through `serOf` (4461: `c.series=[]`) and `thOf` (3736: migrates `c.chat` into `c.threads`).
- **`recDL` (3312)**, with `evList` 3305, `evCard` 3308–3311, `confChip` 3306 and `confL` 2828: the evidence list.
- **`kpi` (3337)**, **`SKEL` (3249)**, **`rangeSel` (3251)**, **`greet` (3350)**, **`goalTxt` (3351)**, **`ASKQ` (5590)**, **`stepOf` (5632)**, **`evClean` (3304)**.
- **`bd` (2308) and `bidiPass` (3267–3274):** the Arabic isolation of Latin and number runs, applied after every render to every screen. **There is no React equivalent.**

## Actions

**Normal mode**

| Action | Line | What it does |
|---|---|---|
| `range` (change) | 5070 | Sets `S.ui.range` and re-fetches the audit. |
| `go` | 5067 + 5552 | Navigates; also writes **`c.visits[v]=1`** and `S.ui.seen[v]=1` (`FLOW` reads `visits.analytics` and `visits.audit`). |
| `recTask` | 5150 | `mkTask` (4969: adds `{id, status:'accepted', at, src:'rules', base:{er, qr, end}, title, action, metric, rec}` at the front of `c.tasks`), then `trackStep` (4951, `POST /track {recId, kind:'task', ref, range}`), then a toast. |
| `recCamp` / `campOpen` | — | Go to the studio (Plan 7). |
| `askNext` / `askQ` | 5157 / 5154 | Go to the director (Plan 6). |

**Setup mode**
- `addSrc` (3438): optional name; a URL goes to `scan` and **`guessName` auto-naming** (missing in React); text goes to `addText`.
- `files`, the tracker actions and `kBulk` (→ `BulkDialog`) are already ported.
- In setup, the old page runs the **animated** `discover` on Home (`siteGoOn` / `autoDisc` when the view is `dash`). React's `autoDiscover` is silent.

## The Guide (`guideDock` 3202–3220)

**Where it shows:**
- The header button `.gd-fab` (book icon, "Guide", `gdT`, `aria-expanded`), and a panel `.gd-p` as the first child of `<main>`.
- Hidden when: there is no company, on `trust`, on `dash` while in setup, and on the studio while editing a campaign that has assets.
- The panel is open only when `S.ui.gdOpen` (closed by default).

**The panel contains:**
- A header: "Your guide · done of 7 steps done", a progress bar, and a close button.
- One of three bodies:
  - all done
  - "Where you left off" (`flowCur`, with Continue)
  - the step for this screen: "Step n · group", why, a prerequisite warning, one main button, the checklist (`flowGo`), and "Skip to next"
- `<details>` "All steps" (`gdAll`).
- In demo mode, the demo checklist (`guideList` / `guideSteps` 3288–3299, `gdDl`).

**State:**
- During render it **writes `c.guideSeen`** and `S.ui.gdNew`.
- `gdT` (5229) toggles the panel, writes `bp.gdOpen` (read only by the dead `seed()`; the real persistence is `S.ui` in `brandpilot.v1`), and moves focus.

**`flowGo` (5228) targets:**
- `kit` → studio
- `discover`
- `newSeries`, `openSeries` → series
- `mkOpen` → studio
- `weekly` → `A.weekly` and My tasks
- the same view → focus its first field
- otherwise → go to that view

## The command menu (cmdk, 5501–5536)

**Header button:** `.cmdb` with a search icon, "Search or ask…", and a `<kbd>` hint (⌘ on Mac, otherwise Ctrl, plus K). It has `aria-keyshortcuts="Control+K Meta+K /"`.

**Opening and closing:**
- `ckOpen` (5523) adds `#cmdk` to `<body>`: overlay `.ck-ov`, dialog `.ck`, combobox `#ckq`, listbox `#ckl`, and a key-hint footer.
- Keys: Ctrl/⌘+K toggles; `/` opens it when you are not typing and no modal is open; ↑ / ↓ / Enter / Esc / Tab work inside it.

**What it lists, `ckItems(q)` (5504–5517), by group:**
- Go to (from `nav()`, an old list: use `NAV` / `NAV_FOOT` instead)
- **Demo: "Create FlowNest demo company"**, `A.demoCo` 5069, only in demo mode
- Actions: `campNew`, Import, Add source, New company, language
- Companies
- Campaigns (`campOpen`)
- Audit findings (→ audit)
- Knowledge (→ know, then `ckFlash`)
- "Ask the Director: “q”"

**Search rules:** every word must match; prefix matches come first; at most 40 results. With an empty query it shows Go to, Actions, Companies and Campaigns.

**`demoCo` (5069):**
- `createCo('FlowNest')` with `demo:'flownest'`
- `A.loadDemo`, which adds the sources and base fixtures (already in React's `loadDemo`)
- `demoReady(c)` (P7, ~5011–5030): reads the sources, turns lines quoted word for word from the website into facts, settles the 7- vs 14-day trial conflict on 14 days, rejects the two claims the brand guide forbids, approves the plain facts, and publishes
- `demoCamp(c)`, which makes a campaign (studio logic)

Many test and review tools depend on `demoCo`: the 16 ui-tests, `review-shots`, and the FlowNest scripts.

## Fields

- **Read:** name, objective, `objectiveAr`, sources, findings, data, campaigns (`rec`), tasks (`rec`), website, demo, imports.
- **Read by `FLOW`:** visits, series, creatives, threads, weekly, exported, downloaded, brand logos, media, mk, activeCamp, guideSeen, learn, experiments.
- **Written:** tasks, visits, guideSeen, name, website (setup); series and threads (the `FLOW` migrations).

## UI state

- `S.ui.range` (default `'28'`) is kept in `brandpilot.v1`. React keeps only `{lang, active}` in `brandpilot.app.v1`.
- `gdOpen`, `gdEd`, `gdAll`, `gdDl`.
- `SRV.recs`, `SRV.cn`.

## Size

- Home itself: about 19k characters.
- `FLOW`: 7.5k. `guideDock`: 5.0k. The command menu: 6.6k.
- All the CSS (`.h7*`, `.hero`, `.su3`, `.gd-*`, `.ck*`, `.cmdb`) is already in `legacy.css`.
