# Refactor Plan 5: Recommendations, Results, Leads, Settings, Track record — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port five screens from `public/index.html` to React, with the same behaviour in English and Arabic:
- **Recommendations** (`audit`)
- **Results** (`analytics`): the summary, "More detail", the channel tabs, Compare channels and Marketing health
- **Leads** (`growth`): the summary, "More detail", the funnel, lead quality and experiments
- **Settings** (`trust`)
- **Track record** (`track`)

**Architecture:**
- Uses Plan 4's foundations: `useRecs` / `recsGet`, the saved period, `mkTask` / `trackStep`, `ui/Evidence.tsx`, `RangeSelect`.
- New pure modules, each golden-tested against the old page: `lib/health.ts`, `lib/insights.ts`, `lib/growth.ts`, `lib/compareView.ts` (the old `cx*` wording), `lib/needs.ts`, `lib/charts.ts`.
- Compare channels uses the existing `shared/compare.ts`.

**Tech Stack:** as Plans 1–4.

**Spec:** `docs/superpowers/specs/2026-12-07-react-refactor-design.md` §5.6 step 5. Map: `docs/superpowers/plans/2026-12-09-plan5-insights-map.md`. Line numbers refer to `public/index.html` at 2be9623.

## Global Constraints

- As Plan 4: copied behaviour, wording and classes; goldens for pure functions; changes only through `updateCompany(cid, …)`; screens not moved yet are reached by navigation.
- **The old wrapper structure is copied.** Results and Leads open on their summary. "More detail" shows the old full page, with a Back button. Compare channels sits under More detail → tab `cmp`.
- **Old bug fixed:** the Track record page re-renders when its data arrives (the old `trecLoad` refreshed only on `audit`). Pinned in Task 6.
- **Quirk kept:** a new experiment lands on the Leads summary.
- **AI mode** (rules / bridge / endpoint) and the endpoint URL are kept in the React preferences, as `S.ai` was. Plan 6 reads them.
- **Settings uses only the knowledge and package download rows from `exParts`.** It never calls `exParts` whole, because that can start a QA request.
- **Dead code is not ported:** `nsRow`, `prioRow`, `healthTile`, `needsHTML`, and the unshown `cxSource` (its status fetches are not needed: Plan 3's `useLinks` does that).
- After every task, update `IMPLEMENTATION_STATUS.md` (parity rows) and `NEXT_AGENT_PROMPT.md`.

## Review Focus

1. **Compare channels with one channel below the minimums, or no previous period.** The rank notes, the "cannot tell yet" list and the question cards match the old page word for word. Pinned in Task 3.
2. **The experiment z-test.** It is significant only when p < .05 and both groups have at least 100. Empty or zero inputs never divide by zero. Pinned in Task 4.
3. **Deleting the only company, and Reset.** Both ask first, then create a new company before removing the old one, and land on Home. Pinned in Task 5.
4. **Arabic digits chosen in Settings.** Numbers on Results and Leads switch to Arabic-Indic digits only in Arabic. Pinned in Tasks 2 and 5.
5. **Track record arriving after the page opened.** It shows without another click (the old bug). Pinned in Task 6.

---

### Task 1: Recommendations

**Files:**
- Create:
  - `web/src/lib/needs.ts` (+ golden)
  - `web/src/screens/Audit/AuditScreen.tsx`, `AuditScreen.test.tsx`
- Modify: `web/src/api/endpoints.ts` (`getGaps`), `web/src/App.tsx` (route `audit`)

**Interfaces:**
- Produces `needs(c, entry, L)` (3227, with `stale` 2932 and `expiredF` 2645) and `NeedBar` (5601).
- **Screen** (3711–3728):
  - tabs `at`, the first 5 rows, and Show more
  - the main row button (`nsMain` 3709): Create campaign → `/studio?rec=`, Create experiment → `recExp`, Add to my tasks / In my tasks
  - "See why" stays open across refreshes
  - "Not enough data yet" with the gaps from `GET /gaps`
- Produces `recExp(c, x)` (5153).

- [ ] **Step 1:** Golden cases: `needs` on 5 companies; `recExp`.
- [ ] **Step 2:** Tests:
  - `rows, tabs and Show more`
  - `Add to my tasks records the step and changes to In my tasks`
  - `Create experiment adds it and opens Leads`
  - `Not enough data yet lists the gaps with have / need / unlocks`
  - `loading, error and empty states`
  - `Arabic`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Recommendations`.

### Task 2: Results — summary, More detail, channel tabs, Marketing health

**Files:**
- Create:
  - `web/src/lib/charts.ts` (`weeklySeries` 4346, `daysOf`, the chart data)
  - `web/src/lib/insights.ts` (2837)
  - `web/src/lib/health.ts` (2794, `LV` 2804, `primaryCta` 2769)
  - goldens for each
  - `web/src/screens/Results/ResultsScreen.tsx`, `ResultsSummary.tsx`, `ResultsDetail.tsx`, `ChannelTabs.tsx`, `HealthCard.tsx`, `ResultsScreen.test.tsx`
- Modify: `web/src/App.tsx`

**Interfaces:**
- `ResultsSummary` (5643–5656): `kpi7`, `dlt7`, `dayChart` with `seg7`, the channel table with leak marking (`chp` / `CHP7`).
- `ResultsDetail` (4745–4777): the band, the four stages with sparklines, What changed, What it may mean (with `recTask` / `recExp`), the weekly trend chart with its table view, the visit sources and the campaign comparison.
- `ChannelTabs` (4778–4807).
- `HealthCard` (5571).
- Charts are drawn as the old page draws them (`lineChart` 4344 / `dayChart` SVG markup), not with a library.

- [ ] **Step 1:** Golden cases:
  - `weeklySeries`, `daysOf`, `insights` and `health` on the FlowNest and Bayt Olive fixtures (base + campaign), and an empty company
  - EN and AR; `arab` digits on and off
- [ ] **Step 2:** Tests:
  - `the summary numbers and change`
  - `the leaking channel is marked`
  - `More detail and Back`
  - `each channel tab renders its numbers and empty state`
  - `Marketing health shows 7 dimensions`
  - `Arabic-Indic digits only when chosen` (Review Focus 4)

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Results`.

### Task 3: Compare channels

**Files:**
- Create:
  - `web/src/lib/compareView.ts` (+ golden): `CXN`, `cxM`, `CXT`, `cxMoney` (with `curA` 5477), `cxV`, `CXF`, `cxNeed`, `cxWhyOut`, `cxText` (4363–4383), the question cards' data (`cxQHTML` 4410), the rank notes
  - `web/src/screens/Results/CompareChannels.tsx`, `CompareChannels.test.tsx`
- Modify: `web/src/lib/sources.ts` (`curA`)

**Interfaces:**
- **Screen:** `cxView` (4435–4450) on `BPCompare.compare(c.data, P.cur, P.prev)` from `shared/compare.ts`.
- `cmpAsk(i)` → `/director?q=` (Plan 6 asks it).
- `cmpCamp(k)` → `/studio?compare=k` (Plan 7 makes the campaign).

- [ ] **Step 1:** Golden cases: every `cx*` text builder on 6 compare results (full data, one channel under the minimums, no previous period, LinkedIn only, money in SAR and EGP, Arabic).
- [ ] **Step 2:** Tests:
  - `compare view matches the old page (golden)`
  - `See all numbers table`
  - `cannot-tell-yet list` (Review Focus 1)
  - `Ask about this opens the Director`
  - `Arabic`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Compare channels`.

### Task 4: Leads

**Files:**
- Create:
  - `web/src/lib/growth.ts` (+ golden): the funnel stages and `NEED` texts, the lead quality rows, `objectives` (2830), `ztest` (3027)
  - `web/src/screens/Leads/LeadsScreen.tsx`, `LeadsSummary.tsx`, `LeadsDetail.tsx`, `Experiments.tsx`, `LeadsScreen.test.tsx`

**Interfaces:**
- `LeadsSummary` (5659–5669).
- `LeadsDetail` (3781–3797): the band, the funnel, what counts as a lead (`def` → `c.defs`), lead quality by segment and source with cost per lead, the strategy cards (`recCard` for the listed audit ids), and the objectives.
- `Experiments`: suggested ones, status, numbers, the z-test result, Add your own (`expAdd` / `expSt` / `expNum` / `expDel`, 5184–5185).

- [ ] **Step 1:** Golden cases: the funnel, lead quality and `objectives` on the fixtures; `ztest` on 8 cases (significant, not significant, small n, zeros, equal rates).
- [ ] **Step 2:** Tests:
  - `summary and sources table`
  - `the lead definitions save to the company`
  - `experiments: add, change status, enter numbers, see the result` (Review Focus 2)
  - `strategy cards add tasks`
  - `Arabic`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Leads`.

### Task 5: Settings

**Files:**
- Create:
  - `web/src/screens/Settings/SettingsScreen.tsx`, `Activity.tsx`, `AdvancedAi.tsx`, `ImportHistory.tsx`, `SettingsScreen.test.tsx`
  - `web/src/lib/trail.ts` (+ golden): `trlRows`, `trlText`, `trlMeta`, `TRK` (3076–3081)
  - `web/src/lib/contextPkg.ts` (+ golden; 2834)
- Modify:
  - `web/src/api/endpoints.ts` (`getTrail`, `putAiModel`)
  - `web/src/state/store.ts` (`ai: { mode, endpoint }` in the preferences; `deleteCompany`, `resetAll`, `importCompany`)

**Interfaces:**
- **Screen** (4898–4911):
  - the language card; the company name and digits
  - Your data
  - Back up or move (export the JSON; import as a new company)
  - Danger zone (delete company, reset)
  - Activity (`GET /trail`, grouped by day, Show all)
  - Advanced:
    - the AI model picker
    - AI mode (rules / bridge / endpoint) with the endpoint URL and Test
    - "Exactly what would be sent" (`contextPkg`, `jsonHL`)
    - copy the package; the paste-another-AI button (opens Plan 6's dialog)
    - the knowledge and package downloads
    - Import history (`impHist` 5575)
    - real-or-simulated cards (`rsCards`)

- [ ] **Step 1:** Golden cases: the trail texts on 10 trail rows (each kind); `contextPkg` on the FlowNest fixture.
- [ ] **Step 2:** Tests:
  - `rename refuses empty, same and duplicate names`
  - `digits switch`
  - `export downloads the company; import adds it as a new active company`
  - `delete the only company makes a new one first; reset asks first` (Review Focus 3)
  - `activity groups by day`
  - `AI model change`
  - `AI mode and endpoint are remembered`
  - `import history lists the imports`
  - `Arabic`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Settings`.

### Task 6: Track record

**Files:**
- Create:
  - `web/src/screens/Track/TrackScreen.tsx`, `TrackScreen.test.tsx`
  - `web/src/lib/track.ts` (+ golden): `TMET`, `TOUT`, `tVal`, `tDay` (4945–4966)
- Modify: `web/src/api/endpoints.ts` (`getTrack`)

- [ ] **Step 1:** Tests:
  - `track helpers match the old page (golden)`
  - `steps, score once 5 are evaluated, waiting line`
  - `the page shows the steps when they arrive after opening` (Review Focus 5)
  - `demo note`
  - `Arabic`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Track record`.

### Task 7: Browser check, parity and handoff

**Files:**
- Create: `e2e/insights.spec.ts`
- Modify: `scripts/review-shots.mjs` (the five screens), `IMPLEMENTATION_STATUS.md`, `NEXT_AGENT_PROMPT.md`

- [ ] **Step 1:** Write `e2e/insights.spec.ts` with the demo FlowNest company (Plan 4 `demoCo`). The test's path:
  1. Recommendations: add one to my tasks.
  2. Results: summary, More detail, Compare channels.
  3. Leads: add an experiment and enter numbers.
  4. Settings: rename, digits, activity.
  5. Track record shows the step.
  6. Arabic.
  7. Widths 1280 and 375.
- [ ] **Step 2:** Run `npm run test:e2e`. Every spec passes.
- [ ] **Step 3:** Update the parity rows `audit`, `analytics`, `growth`, `trust`, `track` and the handoff files.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Both pass.
- [ ] **Step 5:** Commit: `Insights screens: browser check and handoff`.
