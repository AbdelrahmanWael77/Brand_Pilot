# Refactor Plan 7B: Studio editor (Look and Picture), Create content and Canva generation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finish the Campaign Studio. That means porting:
- the editor's **Look** tab: looks, company templates, logo position, colours and contrast, layout and motif
- the editor's **Picture** tab: AI scenes, own picture, AI picture, and the Canva shelf with Canva generation
- **Create content** (the maker): purposes, form, preview, design directions and build
- the **library**: content, templates and pictures
- the **brand kit** cards
- the Canva return to the Studio

**Architecture:**
- **Pure modules with goldens:**
  - `lib/looks.ts`: `DIRS`, `PDIR`, `DKEYS`, `stylesOf`, `dirOf`, `dirList`, `mkCols`, `pickD`, `sameD`, `noLogo`, `keepD`, `headWarn`
  - `lib/maker.ts`: `PUR`, `mkNew`, `mkParts`, `mkPrefill`, `mkMissing`, `mkBuild`, `mkSVG`, `lookSVG`
  - `lib/scenes.ts`: `sceneConcept` and the related helpers
- **Pictures:**
  - picture resizing (`fitImg`, `cvShrink`, `imgAvg`) uses canvas, as the old page did
  - AI pictures and Canva work keep their state in a new `useStudio` store (the old `SRV.cv*`, `img*`, `vc*` and `ah*` keys), with the company id on every entry

**Tech Stack:** as before.

**Spec:** §5.6 step 7. Map: `docs/superpowers/plans/2026-12-09-plan7-studio-map.md`. Depends on Plan 7A.

## Global Constraints

- **Copy as before.** Behaviour, wording, classes, goldens and `updateCompany(cid, …)` are kept as in the earlier plans.
- **Canva polling is copied:**
  - every 4 s for 30 tries, then every 15 s up to 50
  - the busy state is dropped after 2 minutes
  - a poll for a company that is no longer active still writes into that company
- **The Canva return to the Studio.** The OAuth state gets a `studio.` (or `maker.`) prefix the same way Plan 3 added `app.`. This is an additive server change (meta/google/canva tests extended). The return lands on `/studio` with the maker reopened when needed, replacing `sessionStorage.cvBack`. Record the decision in `cerebrum.md`.
- **Picture size limits:**
  - pictures at most 1280 px / 500 KB
  - scenes at most 1024 px / 260 KB
  - logos as in Plan 2
- **The insight post maker** (`inView` 4617–4639) and `nxPrep` (4705–4711) are dead after `series.js` installs. They are **not ported**. Old saved `c.mk.brief` states open the maker home instead. Record that as a ruling.
- **Handoff.** After every task, update `IMPLEMENTATION_STATUS.md` and `NEXT_AGENT_PROMPT.md`.

## Review Focus

1. **Canva generation that takes minutes, while the user moves between campaigns or companies.** The result lands on the asset it was made for, and the busy note clears after 2 minutes. Pinned in Task 4.
2. **A Canva error answered by Canva itself** (credits used up, plan needed, tool changed). The old texts from `CV_ERR` show, and BrandPilot's own design is unchanged. Pinned in Task 4.
3. **An uploaded picture that is too large or not an image.** It is shrunk or refused with the old message, and the asset is unchanged. Pinned in Task 3.
4. **Applying a look to the whole campaign.** Every post changes, and edited wording is kept. Undo is through the version history. Pinned in Task 2.
5. **Arabic posts in each layout.** Text wraps within the frame and the logo sits on the correct side. Pinned in Task 2, through the Plan 7A renderer goldens extended.

---

### Task 1: Brand kit cards and the library

**Files:**
- Create: `web/src/screens/Studio/BrandKit.tsx`, `Library.tsx`, tests
- The colour card reuses the Plan 2 brand editors.

**What it covers:**
- The logo card (3873) and colour card (3880), with the actions `colEdit`, `colReset`, `toBrandF`, `logoUp`, `logoDel`, `logoUse`.
- `libHTML` (4282–4286): content, templates (use, favourite, rename, duplicate, delete) and pictures (zoom, delete).
- Actions: `kitGo`, `mkTab`, `libAll`, `medDel`, `styUse`, `styFav`, `styRen`, `styDup`, `styDel`, `zoomM`.

- [ ] **Step 1:** Tests:
  - `kit cards edit colours and logos`
  - `templates: favourite, rename, duplicate, delete (asks)`
  - `pictures zoom and delete`
  - `empty states`
  - `Arabic`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Brand kit and library`.

### Task 2: The Look tab

**Files:**
- Create: `web/src/lib/looks.ts` (+ golden), `web/src/screens/Studio/LookTab.tsx`, tests

**What it covers (4103–4239):**
- looks grid, look-all, save as template
- logo position grid (`lpos`, `logoPick`)
- colour pickers with contrast (`swPick`, `dcol`)
- layout and motif selects (`design`)
- `dirPick`
- the actions `look`, `lookAll` and `lookSave` (askBox prompt)

- [ ] **Step 1:** Golden cases: `pickD`, `keepD` and `headWarn` on posts in each layout, EN and AR.
- [ ] **Step 2:** Tests:
  - `choose a look, apply to all, edited wording kept` (Review Focus 4)
  - `save a template and use it`
  - `logo position`
  - `low-contrast colours warn`
  - `Arabic layouts` (Review Focus 5)

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Studio: Look tab`.

### Task 3: The Picture tab — scenes, own picture, AI picture

**Files:**
- Create:
  - `web/src/lib/scenes.ts` (+ golden)
  - `web/src/state/pictures.ts`
  - `web/src/screens/Studio/PictureTab.tsx`, tests
- Modify: `web/src/api/endpoints.ts` (`assetImage`, `seriesIllustration`)

**What it covers (4026–4101):**
- `sceneStrip`, `aiScene` (3 at once), `sceneMore`, `scenePick`, `sceneAll` (asks)
- `aiImg` with `imgNote`, `aiImgBk`, `imgOff`
- own picture from the library or an upload (`imgUp`, `imgPick`)
- `fitImg`, `dropAiMedia`, `aiMedia`
- `BPSeries.kitStyle` for the scene style: ported here from `series.js` as `kitStyle` in `lib/scenes.ts`

- [ ] **Step 1:** Golden cases: `sceneConcept`, `sceneGroups`, `kitStyle`.
- [ ] **Step 2:** Tests:
  - `three scenes generate and one is picked`
  - `AI picture with a note; daily limit and not-configured messages`
  - `upload too large or not an image is refused or shrunk` (Review Focus 3)
  - `the result lands on the asset that asked after switching`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Studio: Picture tab`.

### Task 4: Canva generation

**Files:**
- Create: `web/src/state/canvaStudio.ts`, `web/src/screens/Studio/CanvaShelf.tsx`, tests
- Modify:
  - `server/canva.js` (the `studio.` / `maker.` state prefix) with its test
  - `web/src/shell/oauthReturn.ts`

**What it covers:**
- `canvaPanel` (3934), `cvCard`, the gallery
- `cvList`, `cvGen`, `cvDo`, `cvRefresh`, `cvExport`, `cvPick`, `cvDel`, `cvAll`
- `cvZoom`, `cvAgain`, `cvUse`, `cvSave`, `cvDown`
- `cvWatch` polling, `CV_ERR` (3897–3904)
- `cvSynced` (saves first)

- [ ] **Step 1:** Tests:
  - `generate, poll, pick, use on the post`
  - `long run keeps polling and clears busy after 2 minutes` (Review Focus 1, fake timers)
  - `Canva errors use the old texts and keep the design` (Review Focus 2)
  - `return from Canva sign-in lands on the Studio`
  - `delete asks first`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Canva generation in the Studio`.

### Task 5: Create content (the maker)

**Files:**
- Create:
  - `web/src/lib/maker.ts` (+ golden)
  - `web/src/screens/Studio/Maker.tsx`, `MakerForm.tsx`, `MakerHome.tsx`, tests
- Modify: `web/src/api/endpoints.ts` (`polish`)

**What it covers:**
- `makerView` (3972–4001): the home tabs and the form (languages, fields per purpose, CTA datalist, polish, link, platforms, missing list, preview, design directions)
- the actions:
  - `mkOpen` (+ 5734), `mkClose`, `stHome` (+ 5733), `mkBack`, `mkKind`, `mkF`, `mkLang`, `mkCh`, `mkDir`, `mkFm`, `mkPl`
  - `mkCreate` (asks before rebuilding), `mkEdit`, `mkPolish`, `mkOpen7`
- `mkBuild` (3852–3867), including recording a typed CTA or offer as an approved user fact

- [ ] **Step 1:** Golden cases: `mkBuild` for each of the 7 purposes, EN, AR and both; `mkMissing`; `mkSVG`.
- [ ] **Step 2:** Tests:
  - `make a single post of each purpose`
  - `polish wording with AI and see warnings`
  - `edit answers rebuilds after asking`
  - `typed CTA becomes an approved fact`
  - `Arabic`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Create content`.

### Task 6: Browser check, parity and handoff

**Files:**
- Create: `e2e/studio-editor.spec.ts` (replaces the Studio parts of `ui-tests/menu` and `p3cp2`)
- Modify: `scripts/review-shots.mjs`, `IMPLEMENTATION_STATUS.md`, `NEXT_AGENT_PROMPT.md`

- [ ] **Step 1:** Write the spec. Images and Canva are stubbed at the server through test environment variables, as `server` tests do. The test's path:
  1. Make a post in Create content.
  2. Change the look and apply it to all.
  3. Upload a picture.
  4. Generate an AI scene (stub).
  5. Canva generate (stub).
  6. Arabic.
  7. Widths 1280 and 375.
- [ ] **Step 2:** Run `npm run test:e2e`. Every spec passes.
- [ ] **Step 3:** Update the parity row `studio` (complete) and the handoff files.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Both pass.
- [ ] **Step 5:** Commit: `Studio editor and Create content: browser check and handoff`.
