# Refactor Plan 7C: Content series, "what to post next" and content intelligence — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the AI Content Series workspace to React, with the same behaviour in English and Arabic. Today it lives in `public/series.js` (1212 lines) and `series.css`. The port covers:
- series home
- the series wizard
- the composer: topic → words → creatives
- variants: refine, approve and download, including flag checks and the server approval trail
- style read / measure / kit
- references, about, learning
- the platform preview

It also ports the "what to post next" engine (`public/recs.js`, `BPRecs`) and the content-intelligence helpers it uses from `index.html` (4455–4530).

**Architecture:**
- **Pure modules with goldens:**
  - `lib/recs.ts`: the whole of `recs.js`; the cases from `test/recs.test.js` move to it
  - `lib/nx.ts`: `NXO`, `NXM`, `NXF`, `nxUsed`, `nxRun`, `nxTop`, `nxFmt`, `nxText`, `nxLim`, `nxScope`, `nxMeasure`, `nxGap`, `perfMatch`, `nxIdeas`, `sigProposal`, `serOf`, `psOf`, `libOf`, `sigOf`, `sigDef`
  - `lib/seriesDraft.ts`: the pure parts of `series.js` (`draftOf` and the copy / layout helpers)
- **Canvas drawing** (`draw` 205–283, `cvHTML`, `paintAll`, `measure`, `feather`, `wrap`, `pickLogo`) becomes `ui/SeriesCanvas.tsx`, which draws in an effect.
- The `series.js` module state `SX` becomes a `useSeries` store keyed by company.

**Tech Stack:** as before.

**Spec:** §5.6 step 7. Map: `docs/superpowers/plans/2026-12-09-plan7-studio-map.md` ("Content series", "Content intelligence"). Depends on Plans 7A and 7B (Picture tab, scenes, `kitStyle`).

## Global Constraints

- **Copy as before:** behaviour, wording, classes, goldens and `updateCompany(cid, …)` as in the earlier plans. `series.css` is already in `web/src/styles`; update its header comment.
- **Install replacements.** What `series.js` `install()` replaces (`nxPrep` → `fromRec`, `serLane` → pointer card) is how the React app behaves: "Create this post" opens Series.
- **Automatic AI calls.** `aiUnderstand` and `aiTopics` run on open as before, once per open series. They never repeat on re-render.
- **Approvals stay server-checked.** `flag-ok` and `approve` keep using the server trail: 409 `flags_open` lists the open flags.
- **Handoff.** After every task, update `IMPLEMENTATION_STATUS.md` and `NEXT_AGENT_PROMPT.md`.

## Review Focus

1. **Approving a post with open flags.** The server refuses with 409, the open flags are listed, and nothing is marked approved. Pinned in Task 4.
2. **Leaving a series while a draft, a style read or an illustration runs.** The result lands in its own series draft (`c.sxd[sid]`), not the one now open. Pinned in Tasks 3 and 4.
3. **Arabic series posts on canvas.** Text in each layout wraps right to left, and parts are numbered "— Part N". Pinned in Task 2.
4. **A series with no logo, or with style-read references larger than the 12 MB request.** The old warnings show, and the images are shrunk before sending. Pinned in Task 5.
5. **"What to post next" with sparse data.** The `BPRecs` ranking and its texts match the old page. Pinned in Task 1.

---

### Task 1: The recommendation engine and the content-intelligence helpers

**Files:**
- Create:
  - `web/src/lib/recs.ts`
  - `web/src/lib/nx.ts`
  - goldens `recs` and `nx`
  - tests (porting `test/recs.test.js`)
- Remove: nothing yet. `test/recs.test.js` keeps running against `public/recs.js` until Plan 8.

- [ ] **Step 1:** Golden cases: `BPRecs.recommend` on the fixtures (FlowNest, Bayt Olive, sparse data, no data); each `nx*` text in EN and AR.
- [ ] **Step 2:** Run the tests. They fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `What to post next: engine and texts`.

### Task 2: Series drawing and the pure draft helpers

**Files:**
- Create:
  - `web/src/lib/seriesDraft.ts` (+ golden)
  - `web/src/ui/SeriesCanvas.tsx`, tests
- Golden the draw output as a list of canvas calls recorded from the old page. The recorder wraps `CanvasRenderingContext2D` methods.

- [ ] **Step 1:** Golden cases: `draftOf` and the drawing calls for each layout, EN and AR, with and without a logo, with part numbers.
- [ ] **Step 2:** Tests:
  - `drawing matches the old page (golden)`
  - `Arabic wraps right to left and numbers the part` (Review Focus 3)

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Series drawing`.

### Task 3: Series home, the wizard and the composer

**Files:**
- Create:
  - `web/src/screens/Series/SeriesHome.tsx`, `SeriesWizard.tsx`, `Composer.tsx`, `Topics.tsx`, `Words.tsx`, `PlatformPreview.tsx`
  - `web/src/state/series.ts`
  - tests
- Modify: `web/src/api/endpoints.ts` (`seriesUnderstand`, `seriesTopics`, `recsDraft`)

**What it covers:**
- `homeView` (428), `setupHTML` (518), `wizHTML` (508), `composerHTML` (561), `topicsHTML` (582), `wordsHTML` (611), `partBar` (649), `pvHTML` (839–887)
- the actions `sxHome`, `sxOpen`, `sxKnowOpen`, `sxKindOpen`, `sxNewT`, `sxWiz`, `sxWizOk`, `sxType7`, `sxSug`, `sxF`, `sxDel`, `sxCreate`, `sxIdea`, `sxUnd`, `sxUndOk`, `sxUndX`, `sxTopics`, `sxPrep`, `sxReset`, `sxFmt`, `sxAsp`, `sxLang`, `sxIn`, `sxAck`, `sxPv*`, `sxRec`, `sxPerf`, `fromRec`
- the automatic understand / topics calls on open

- [ ] **Step 1:** Tests:
  - `new series through the wizard`
  - `understand and topics run once on open`
  - `pick a topic, draft words with facts and warnings`
  - `the draft lands in its own series after switching` (Review Focus 2)
  - `Create this post from a recommendation opens the series`
  - `platform preview`
  - `Arabic`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Series: home, wizard and composer`.

### Task 4: Variants, flags, approval and download

**Files:**
- Create: `web/src/screens/Series/Results.tsx`, `Posts.tsx`, tests
- Modify: `web/src/api/endpoints.ts` (`seriesIllustration`, `seriesFlagOk`, `seriesApprove`)

**What it covers:**
- `resultsHTML` (680), `postsHTML` (702), flags (658–675)
- `aiDraft`, `genVar`, `newVars`, `download`, `sxSave`, `sxApDl`
- the actions `sxGen`, `sxMore`, `sxRe`, `sxRefine`, `sxLay`, `sxPick`, `sxOwnIll`, `sxSave`, `sxDl`, `sxDlK`, `sxDlIll`, `sxZoom*`, `sxView*`, `sxAppr`, `sxUnappr`, `sxDelK`, `sxEdit`, `sxCopyCap`, `sxFix7`, `sxOk7`, `sxPartCap`

- [ ] **Step 1:** Tests:
  - `generate variants, refine, pick, save as a creative`
  - `flag fix and flag-ok through the server`
  - `approve with open flags is refused and lists them` (Review Focus 1)
  - `approve and download the PNG`
  - `an illustration lands in its own series after switching` (Review Focus 2)

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Series: variants and approval`.

### Task 5: Style, references, about and learning

**Files:**
- Create: `web/src/screens/Series/Style.tsx`, `References.tsx`, `About.tsx`, `Learn.tsx`, tests
- Modify: `web/src/api/endpoints.ts` (`seriesStyleRead`, `fetchUrl` for references)

**What it covers:**
- `styleHTML` (707), `refsHTML` (730), `aboutHTML` (761), `learnHTML` (787)
- `prepRef`, `measure`
- the actions `sxRefUp`, `sxRefSel`, `sxRefDel`, `sxRead`, `sxMeasure`, `sxStKit`, `sxStEd`, `sxSt`, `sxStOk` (1175), `sxStX`, `sxAboutEd`, `sxAbout`
- 422 `vision_unavailable`

- [ ] **Step 1:** Tests:
  - `read the style from references, measure, use the kit, approve`
  - `large references are shrunk; no-logo warning` (Review Focus 4)
  - `vision unavailable message`
  - `about and learning`
  - `Arabic`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Series: style, references, about, learning`.

### Task 6: Browser check, parity and handoff

**Files:**
- Create: `e2e/series.spec.ts` (replaces `ui-tests/series-flags`)
- Modify: `scripts/review-shots.mjs`, `IMPLEMENTATION_STATUS.md`, `NEXT_AGENT_PROMPT.md`

- [ ] **Step 1:** Write the spec. AI and images are stubbed. The test's path:
  1. New series.
  2. Topics, then words.
  3. Variants.
  4. Fix a flag.
  5. Approve and download.
  6. Arabic.
  7. Widths 1280 and 375.
- [ ] **Step 2:** Run `npm run test:e2e`. Every spec passes.
- [ ] **Step 3:** Update the parity row `series` and the handoff files.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Both pass.
- [ ] **Step 5:** Commit: `Content series: browser check and handoff`.
