# Refactor Plan 7A: Campaigns, Check & download, Export and Reports — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port campaigns end to end in React, apart from the asset editor's look and picture tools, which are Plan 7B. That covers:
- the campaign model, built from a recommendation or by hand
- the campaign screens: list, new and review
- the editor's Brief, Plan and Change tabs, and the Words tab of Assets
- Check & download (QA), including the strategy and numbers gates
- Export (ZIP and single files)
- Reports, including the report schedule

The Plan 4–6 links that point at the studio (`/studio?rec=`, `/studio?compare=`) start working here.

**Architecture:**
- Pure modules with goldens:
  - `lib/campaign.ts`: `TPL`, `fill`, `slotVal` (+ the proof wrapper), `newCampaign` (+ wrapper), `genAssets` (+ wrapper), `applyChanges`, `logEdit`, `diffHTML`, `stale`
  - `lib/qa.ts`: `qa`, `qaRows`, the gates
  - `lib/render.ts`: `bannerSVG`, `landingHTML` (+ wrapper), `emailHTML`
  - `lib/schedule.ts`: the whole of `public/schedule.js`, plus `calendar` and `bestTimes`
  - `lib/exports.ts`: `crc32`, `zip`, `assetFile`, `strategyMD`, `execMD`, the CSV builders
- A server-QA cache (`state/qaCache.ts`) keyed by saved version, as `srvQa` is.
- Pictures are produced by the ported renderers, so downloads stay byte-compatible with the old page.

**Tech Stack:** as before. No ZIP or SVG library: the old stored-ZIP writer and SVG builders are ported.

**Spec:** §5.6 step 7. Map: `docs/superpowers/plans/2026-12-09-plan7-studio-map.md`. Line numbers refer to `public/index.html` at 2be9623.

## Global Constraints

- **Copied as before:** behaviour, wording, classes, goldens, `updateCompany(cid, …)`.
- **The old screen routing is copied.** The three `V.studio` layers become routes:
  - `/studio` → list, or the start screen when there is no campaign
  - `/studio/new`
  - `/studio/:campId/review`
  - `/studio/:campId/:tab` (brief | assets | plan | change)

  `/qa` and `/export` are one screen: `/export` scrolls to `#cdl`. The step bar Brief › Drafts › Check & download (`campPipe`) shows on the studio and QA screens.
- **Duplicates.** `reviewHTML` is the 5748 version and `rv7Fix` the 5769 one.
- **`campOpen` (5582).** Check in the old page whether opening a campaign while `c.mk` is set stays in the maker. Copy what it does, and record a ruling.
- **Plan 7B's tabs.** Until 7B, the Look and Picture tabs show their existing state read-only, with "moves in the next step".
- **The demo campaign.** `demoCamp` (5025–5027) is added to Plan 4's `demoCo` here.
- **Handoff.** After every task, update `IMPLEMENTATION_STATUS.md` and `NEXT_AGENT_PROMPT.md`.

## Review Focus

1. **A campaign with an empty slot (no offer, no CTA).**
   - `⟦slot⟧` shows in the draft.
   - The placeholder check fails.
   - The ZIP is blocked.
   - Pinned in Tasks 1 and 4.
2. **An edit after approval.**
   - The asset goes back to draft and a manual version is logged; edits within 10 minutes merge into one version.
   - Stale assets block the ZIP.
   - Pinned in Tasks 1 and 3.
3. **Approve and download when facts behind the strategy were un-approved since.**
   - The server answers 409 `facts_not_approved`.
   - The gate note names them, and nothing downloads.
   - Pinned in Task 4.
4. **Arabic campaigns.** Arabic drafts, right-to-left previews and the bilingual name. `strategyMD` stays English, as it was. Pinned in Tasks 2 and 5.
5. **The ZIP itself.** It opens in a standard unzipper, its file list matches the old page's for the same campaign, and its CRCs are correct. Pinned in Task 5.

---

### Task 1: The campaign model

**Files:** create `web/src/lib/campaign.ts`, golden `campaign`, and `campaign.test.ts`.

**What it covers:** `TPL`, `FNAME`, `CHN`, `utm`, `slotVal` + the 4935 wrapper, `fill`, `slots`, `aTitle`, `KEYMAP`, `BLBL`, `newCampaign` + 4936, `genAssets` + 4938, `applyChanges`, `logEdit`, `diffHTML`, `stale`, `campStatus` (5672), `campName` (5738), `draftKey`, `draftName`.

- [ ] **Step 1:** Golden cases:
  - `newCampaign` + `genAssets` for recommendations of each `make`, with and without approved portfolio projects, EN and AR, each channel set
  - `applyChanges` in each mode
  - `logEdit` within and after 10 minutes
  - `diffHTML` on 5 pairs
- [ ] **Step 2:** Tests:
  - `campaign model matches the old page (golden)`
  - `an empty slot leaves ⟦slot⟧` (Review Focus 1)
  - `an edit after approval returns the asset to draft` (Review Focus 2)

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Campaign model`.

### Task 2: Renderers and the calendar

**Files:** create `web/src/lib/render.ts`, `web/src/lib/schedule.ts` (the whole of `schedule.js`), goldens `render` and `schedule`, and the tests. Port `test/schedule.test.js` cases into `schedule.test.ts`.

**What it covers:** `FONTS`, `FMT`, `wrapT`, `clampL`, `fitCta`, `logoXY`, `logoMark`, `logoFor`, `bannerSVG`, `landingHTML` + 4939, `emailHTML`, `calendar`, `bestTimes`, `audTz`, `tzName`, `DAYN`.

- [ ] **Step 1:** Golden cases:
  - `bannerSVG` for each layout, with a logo, with a scene, EN and AR
  - `landingHTML` with proof
  - `emailHTML`
  - `calendar` for a 2-language campaign in the Cairo and Gulf time zones
  - all of `schedule.js`'s cases
- [ ] **Step 2:** Run the tests. They fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Campaign renderers and calendar`.

### Task 3: Campaign screens: list, new, editor (Brief, Assets → Words, Plan, Change), review

**Files:**
- Create `web/src/screens/Studio/` with:
  - `StudioRoutes.tsx`, `CampaignList.tsx`, `CampaignNew.tsx`, `StepBar.tsx`, `CampaignHeader.tsx`
  - `BriefTab.tsx`, `AssetsTab.tsx` (list, preview, Words), `PlanTab.tsx`, `ChangeTab.tsx`, `Review.tsx`
  - `studioActions.ts`
  - the tests
- Modify:
  - `web/src/api/endpoints.ts`: `suggestBrief`, `aiHelp`, `visualCopy`, `getCampaignQa`, `approveStrategy`
  - `App.tsx`; Home, Recommendations and Results links

**What it covers (actions):**
- Campaign: `recCamp` (with the 5730/5773 wrappers and `campNames`), `recPick`, `campNew` / `campNew7f`, `campOpen` (per the ruling above), `campDel`.
- Brief: `stab`, `campName`, `campTarget`, `briefAi` / `briefUndo`, `brief` / `briefCh`, `gen`.
- Assets: `asset`, `assetGo`, `fm`, `lpw`, `fld` / `fldC`, `aApprove`, `aReview`, `aReset`.
- Changes: `changes`, `ver`, `approveAll`.
- AI help: `ahAsk`, `ahUse`, `ahAll`, `ahDrop`.
- Visual copy: `vcAsk`, `vcUse`, `vcDrop`.
- Plan tab: `tzSet`, `calStart`, `calOpen`.
- Review: the `rv7*` actions.
- `cmpCamp` (from Compare channels).

- [ ] **Step 1:** Tests:
  - `create from a recommendation: brief, generate, drafts in EN and AR`
  - `blank campaign`
  - `edit a field, approve, edit again → back to draft` (Review Focus 2)
  - `AI help and visual copy suggest and apply` (endpoints mocked)
  - `plan tab calendar and time zone`
  - `changes form makes a version with its impact`
  - `review groups EN/AR and Fix first`
  - `delete asks first`
  - `/studio?rec= and ?compare= start the campaign`
  - `Arabic`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Campaign screens`.

### Task 4: Check & download (QA) and the gates

**Files:**
- Create:
  - `web/src/lib/qa.ts` (+ golden)
  - `web/src/state/qaCache.ts`
  - `web/src/screens/Studio/QaScreen.tsx`, `Gates.tsx`, `NumbersGate.tsx`, and their tests

**What it covers:** `qa` (2915–2932), `hex6`, `lum`, `contrast`, `dcol`, `qaRows` (3636, with `QA_AR`), `draftLine`, `srvQaMD`, `campFacts`, `factGate0` / `factGate`, `copyGate`, `stratOk`, `GATE`, `STRAT`, `stratApprove` (5154–5157), `ncFact` / `ncFactSave` / `ncDrop` (3093–3101).

- [ ] **Step 1:** Golden cases: `qa` and `qaRows` on campaigns that pass, have placeholders, unapproved CTAs, low contrast, off-palette colours, bad links, an un-reviewed flag, or offer numbers.
- [ ] **Step 2:** Tests:
  - `browser and server checks merge (server wins)`
  - `Approve all is blocked until every check passes`
  - `the strategy gate: approve, then a 409 facts_not_approved names the facts` (Review Focus 3)
  - `the numbers gate: confirm a number as a fact, or drop it`
  - `version history`
  - `Arabic`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Check & download and the approval gates`.

### Task 5: Export

**Files:**
- Create:
  - `web/src/lib/exports.ts` (+ golden)
  - `web/src/screens/Studio/ExportSection.tsx`, tests
- Modify:
  - `web/src/lib/download.ts` (Blob support, as the old `dl`)
  - the `aDl` and `aPng` actions (SVG → canvas → PNG)

**What it covers:** `crcT`, `crc32`, `zip`, `assetFile`, `strategyMD`, `execMD`, and `A.ex` (5268–5275) for zip, strategy, calendar, utm, campjson, exec and audit. The ZIP takes a fresh server QA. Export records `c.exported` and `c.downloaded`.

- [ ] **Step 1:** Golden cases: the file list and the text files of the ZIP for 2 campaigns; `crc32` on 5 inputs; `execMD`.
- [ ] **Step 2:** Tests:
  - `the ZIP lists the old files and its CRCs check` (Review Focus 5: unzip in the test with a tiny reader)
  - `blocked while stale or the strategy is not approved`
  - `single files download`
  - `PNG of a post`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Export`.

### Task 6: Reports

**Files:**
- Create: `web/src/screens/Reports/ReportsScreen.tsx`, `ReportHistory.tsx`, tests
- Modify: `web/src/api/endpoints.ts` (the report endpoints)

**What it covers:**
- `repCard` (4872), `repHist` (4869)
- `REP_K`, `repV`, `repC`
- the actions `repRange`, `repPreview`, `repPrint`, `repSave`, `repSched`, `repOpen`, `repGet`, `repDl` (5140–5149)
- `exParts.coHTML`

- [ ] **Step 1:** Tests:
  - `preview, download MD, printable opens the HTML`
  - `save adds to the history`
  - `schedule off / weekly / monthly shows the next date`
  - `a saved report opens`
  - `429 shows the old message`
  - `Arabic`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Reports`.

### Task 7: The demo campaign, browser check, parity and handoff

**Files:**
- Modify: `web/src/state/demoCompany.ts` (`demoCamp`)
- Create: `e2e/campaigns.spec.ts` (replaces `ui-tests/strategy-gate`, `strategy-server`, `questions` and `trail`)
- Modify: `scripts/review-shots.mjs`, `IMPLEMENTATION_STATUS.md`, `NEXT_AGENT_PROMPT.md`

- [ ] **Step 1:** Write `e2e/campaigns.spec.ts`. The test's path:
  1. Make FlowNest with `demoCo`; it now has its campaign.
  2. Open a recommendation and create a campaign.
  3. Fill in the brief and generate.
  4. Edit and approve the drafts.
  5. Approve the strategy.
  6. Download the ZIP and check its file names.
  7. Reports: preview and save.
  8. Arabic.
  9. Widths 1280 and 375.
- [ ] **Step 2:** Run `npm run test:e2e`. Every spec passes.
- [ ] **Step 3:** Update the parity rows `studio` (campaigns), `qa`, `export` and `reports`, and the handoff files.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Both pass.
- [ ] **Step 5:** Commit: `Campaigns: browser check and handoff`.
