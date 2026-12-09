# Plan 7 map: Campaign Studio, Create content, Content series, QA, Export, Reports

**Source:** `public/index.html` at 2be9623, plus `public/series.js` (1212 lines, 166 KB), `series.css`, `schedule.js` and `recs.js`. Mapped 2026-12-09.

**Size:** about 480 KB for studio, QA and export; about 690 KB with series. That is why the work is split into Plans 7A, 7B and 7C.

## Wrappers (whole file searched)

**`V.studio` is three layers**
1. The base at 4295–4341.
2. **5422–5423**: `['studio','qa'].forEach` → `campPipe(c, v)`. This adds the step bar Brief › Drafts › Check & download.
3. **5698–5702**: routing.
   - `stv==='new'` → `campNewHTML`.
   - `'list'`, or no campaign and no `c.mk` → `campListHTML`.
   - A campaign with assets and `st==='review'` → `reviewHTML`.
   - Otherwise the base.

**Other views**
- `V.qa`: the base at 4833 (`qa0 + campDL`), wrapped by `campPipe`.
- `V.export` (3285): an alias that sets the view to `qa` and scrolls to `#cdl`.
- `V.series`: set inside `series.js` `install()` (1200).
- `V.reports` (4894): not wrapped.

**Helper wrappers**
| Line | Helper | What it adds |
|---|---|---|
| 4935 | `slotVal` | the `{{proof}}` slot |
| 4936 | `newCampaign` | `proofEn` / `proofAr` from approved portfolio projects, matched by segment |
| 4938 | `genAssets` | a `proof` field on landing pages; proof added to guide and email |
| 4939 | `landingHTML` | a "Relevant experience" section |

**Action overrides and wrappers**
- **5582** replaces `campOpen`: it does not clear `c.mk` and sets `st` to `assets` / `brief`. Possible bug: opening a campaign while `c.mk` is set may stay in the maker. **Verify against the old page.**
- **5730 / 5773** wrap `recCamp`.
- **5731–5734** wrap `campOpen`, `campNew`, `stHome` and `mkOpen` (they set `stv='camp'` and review).
- **5774** wraps `campNew7f`.

**Duplicates and replacements**
- `reviewHTML` is declared at 5684 **and** 5748. The 5748 version wins (EN/AR groups via `rvG` / `rvL`).
- `rv7Fix` at 5724 is overwritten at 5769.
- `series.js` `install()` replaces:
  - `nxPrep`, so "Create this post" opens Series. The insight post maker at 4705–4711 and `inView` (4617) become reachable only from old saved state.
  - `serLane`, with a pointer card.
- `render0` is wrapped at 5607 (adds the `qa-all` class).

## Screens

**Campaign screens (5671–5774)**
- **List** `campListHTML` (5674, wrapped at 5766): `campStatus` (5672), Show more, New campaign, Make a single post, an empty state.
- **New** `campNewHTML` (5680): a form `campNew7f` and up to 3 recommendations (`recCamp`).
- **Review** `reviewHTML` (5748):
  - EN/AR draft groups.
  - Problem notes with Fix / Edit / Remove.
  - Details `cd7`.
  - Bottom bar: Fix first (`rv7Fix`), or Approve and download (`rv7Go` = `stratApprove`, then `ex('zip')`).

**Campaign editor (4296–4341), tab `S.ui.st`**
- **Header:** campaign switcher, New, Edit answers, ⋯ Delete, the stale badge, the idea breadcrumb.
- **`brief`:** a 3-section form (idea with `briefAiBox`, wording EN/AR, channels and URL) and Generate (`gen`). The side panel has Why this campaign, What will be produced and the measurement plan. After Generate, `briefOut` shows a summary and Edit brief.
- **`assets`:**
  - `alist2`, plus the main card: title, status, language switch, format or desktop/mobile, review flag, `assetPreview`.
  - `edSide` with tabs:
    - **Words:** `edWords`, `aiHelpBox`, `vcAsk`.
    - **Look:** looks, look-all, save-template, logo position, colour pickers and contrast, layout and motif.
    - **Picture:** scenes, own picture, AI picture, Canva shelf.
  - `edBar` at the bottom.
- **`plan`:** the calendar (`calStart`, CSV, weeks) and `whenHTML` (time zone, best days and hours).
- **`change`:** the changes form (CTA / offer / message / audience EN+AR, objective, proof, tone, colours, font, logo, term replace) and "Impact of the last change" (`vChanges`).

**Create content: the maker (3972–4024)**
- Home tabs `mkTab`:
  - **create:** start from a recommendation (`recPick` modal) or a blank campaign; the brand strip; the series pointer; the purpose grid (`PUR`, 7 kinds, `mkSVG`).
  - **content / templates / pictures:** the library (`libHTML` 4282–4286).
  - **kit:** the logo card, the colour card and the Canva card.
- The form (3984–4001): languages, fields per purpose, CTA datalist, AI polish (`mkPolish`), link, platforms, missing-fields list; a preview with format and design directions (`DIRS` + company styles).
- `mkBuild` (3852–3867) creates the campaign with `kind` and `form`. It also records a typed CTA or offer as an approved `user` finding.

**QA, "Check & download" (4832–4839)**
- Empty state.
- `qaStatus` (5603), with the `qaAll` toggle.
- "Content validation" rows: browser and server checks merged by `qaRows` (3636), with affected chips → `assetGo`.
- Approve all, gated by the checks.
- Version history (`ver`, `vChanges`).
- Then `campDL`: the `exParts.campHTML` export section.

**Export (`exParts` 4885–4892)**
- `campHTML`:
  - The schedule.
  - The gates: numbers (`ncFact` / `ncDrop`), facts, strategy (`stratApprove`), stale, failing checks.
  - ZIP (disabled when stale or the strategy isn't approved).
  - Separate files.
- `coHTML`: the exec and audit Markdown (used by Reports).
- `aiHTML`: used by Settings (Plan 5).

**Reports (4894)**
- `repCard` (4872): period tabs, Preview, Download MD, Printable, Save.
- `repHist` (4869): schedule off / weekly / monthly, next due date, saved reports.
- The KPI table (`REP_K`, `repV`, `repC`), findings, gaps.
- State is kept in `SRV.rep` (memory only).

**Content series (`series.js`)**
- `homeView` (428): new series, series cards with canvas fans, the recommendation, latest posts, the preview modal.
- `seriesView` (548):
  - The wizard (`wizHTML`).
  - The composer: topic → words → creatives; `topicsHTML`, `wordsHTML`, `partBar`, flags.
  - `resultsHTML`: variants, pick, refine, layout, approve and download.
  - `postsHTML`.
  - Folded settings: style read / measure / kit, references, about, learn.
- On open it runs `aiUnderstand` and `aiTopics` automatically.
- Uses from `index.html`: `serOf`, `libOf`, `nxRun` (`BPRecs`), `nxText`, `nxBadge`, `nxMissHTML`, `nxPostsHTML`, `nxMeasure`, `nxFmt`, `NXO`, `CHN`, `brandLogos`, `synced`, `askBox`, and others.
- `index.html` calls `BPSeries.kitStyle` in `sceneGen` (4062).

## Logic

**Campaign building and editing**
- `newCampaign` / `genAssets` (2874–2884, plus the wrappers):
  - 3 posts per social channel per language.
  - A landing page, an email when that channel is chosen, and a guide.
  - Fields filled from `fill` / `slotVal` / `TPL` (2856–2872), with a `⟦slot⟧` placeholder when a value is missing.
- `applyChanges` (2890–2910): modes auto / merged / review / design / term; returns a version.
- `logEdit` (2911): manual edits within 10 minutes merge into one version.
- `diffHTML` (2913): a word-level difference.
- `stale` (2932).

**Brand QA `qa` (2915–2932):** 10 checks — `cta-used`, `cta-approved`, `offer-numbers`, `claims`, `placeholders`, `language`, `contrast`, `palette`, `links`, `review`.
- The server twin is `campaignQa.js`. It skips `contrast` and `palette`, and adds `offer-approved`, `recommendation` and `numbers`.
- `srvQa` (3629) caches the server answer by saved version and retries after 10 s.

**Gates:** `campFacts`, `factGate`, `copyGate`, `stratOk`, `GATE`, `STRAT` (3692–3708); `stratApprove` (5154–5157); the numbers gate (3093–3108).

**Rendering**
- `bannerSVG` (2949–2986, 16 KB): layouts left / center / poster / frame / split, scene, full Canva design.
- `landingHTML`, `emailHTML`, `assetPreview` (landing pages in an iframe `srcdoc`), `mkSVG`, `lookSVG`.
- `aPng` (5213): SVG → canvas → PNG.

**Calendar:** `calendar` (3010–3012) and `bestTimes` (2999) with `BPSchedule` from `schedule.js` (`workDays`, `region`, `PEAK`, `hourIn`, `bestTimes`, `localToday`, `place`, `cleanHour`).

**Exports**
- `crc32` / `zip` (3015–3020): a ZIP writer with no compression.
- `assetFile`, `strategyMD` (English only), `execMD`.
- `A.ex` (5268–5275) builds the ZIP:
  - per-asset SVG (square and story), caption, HTML and MD
  - `strategy.md`, `content-calendar.csv`, `utm-links.csv`
  - `brand-qa-report.md` (with a fresh server QA)
  - `campaign.json`, `README.txt`
- Single downloads: strategy, calendar, utm, campaign JSON, exec, audit, knowledge, package, weekly.

**Looks:** `DIRS` (8), company styles `c.styles` (at most 24); `pickD`, `look`, `lookAll`, `lookSave`, `swPick`, `logoPick` (4103–4239, 43 KB).

**Pictures**
- `aiImg`: `POST .../assets/:aid/image`.
- `aiScene` (3 at once) and `sceneAll`: `POST .../series/illustration`.
- `fitImg`: at most 1280 px / 500 KB; scenes 1024 px / 260 KB (4026–4101).

**Canva studio (3894–3963, 4240–4278):** list, generate, poll (every 4 s × 30, then every 15 s up to 50), pick, export, use, save, download.

**AI helpers:** brief suggestion, ai-help, visual-copy, polish, recs draft.

**Series** (`series.js`): `draftOf`, `aiDraft`, `genVar`, `newVars`, `download`, `sxSave`, `sxApDl`, `sxStOk`, `fromRec`; drawing on canvas (`draw` 205–283).

**Content intelligence (4455–4743):** the `nx*` recommendation texts, `BPRecs` (`recs.js`), `clHTML` (no longer shown; `clGo` sends to Series), `sigProposal`.

**Reports:** `repLoad`, save, schedule, open, get (4860–4884, 5140–5149).

## Server endpoints

**Campaign and content**
| Endpoint | Body → reply | Notes |
|---|---|---|
| `GET /campaigns/:cid/qa` | → `{checks[{id, pass, affected, detail, basis?, numbers?}], failed}` | — |
| `POST /campaigns/:cid/approve-strategy` | `{name, factIds}` → 201 `{trailId}` | 409 `facts_not_approved` |
| `POST /campaigns/suggest-brief` | `{name}` → `{brief, warnings}` | — |
| `POST /campaigns/:cid/assets/:aid/image` | `{note?}` → `{image, prompt, model}` | 409 `not_a_post`, 503 `images_not_configured`, 429, `images_daily` |
| `POST …/visual-copy` | → `{headline, sub, model}` | 409 `no_headline` / `offer_headline` / `short_already`, 422 with `reason` |
| `POST …/ai-help` | → `{fields, tips, dropped, model}` | — |
| `POST /content/polish` | → `{fields, caption, warnings}` | — |
| `POST /recs/draft` | → `{draft, facts, warnings, model}` | — |

**Canva** (`/canva`)
- `GET /assets?campaign=`
- `POST /generate {campaignId, assetId, kind, lang, note}` → `{asset}`. Errors carry `said` / `asset`.
- `POST /assets/:aid/refresh`, `/pick`, `/export`, `/image {i}` → `{dataUrl}`
- `DELETE /assets/:aid`
- Server time limits: calls 90 s, quick calls 20 s.

**Series**
- `POST /series/understand`, `/topics`, `/style-read` (422 `vision_unavailable`), `/illustration` (images time out after 60 s).
- `POST /series/:sid/flag-ok`, `/approve` (409 `flags_open`).

**Reports**
- `GET /report?range&lang&format`
- `POST /reports` (429)
- `GET /reports`
- `GET` / `PUT /reports/schedule`
- `GET /reports/:rid?format`

**Limits (per 10 minutes):** ask 20, visual 30, image 20 (shared), Canva generate 12, reports 30.

## Fields

**`c.campaigns[]`:** `{id, name, nameEn?, nameAr?, slug, at, rec, recTitle, approved, approvedAt?, stratTrail?, factIds[], kind?, form?, idea?, aiBrief?, target, start?, assets[], versions[], brief{…}}`

**Asset:** `{id, type, lang, channel, n, slide?, slides?, status, flag, touched?, design{…}, scenes?, sceneUse?, fields{k:{tpl, v, edited, by?}}}`

**Version:** `{n, at, note, rec?, manual?, changes[{aid, f, before, after, mode}]}`

**Other company fields:** `activeCamp`, `mk`, `styles`, `media` (`by: ai|canva`, `scene`, `canva{designId, editUrl}`, `lib`, `series`), `tz`, `exported`, `downloaded`, `series[]`, `postSeries`, `library[]`, `recSkip`, `recTopic`, `creatives[]`, `sxd{sid: draft}`.

The server mirror keeps only part of a campaign: at most 50 campaigns, 60 assets and 30 fields, and a campaign whose slug fails the slug rule is dropped from the mirror.

## UI state

- **Studio:** `st`, `stv`, `aid`, `fm`, `lpw`, `ed`, `edOpen`, `imgNote`, `mkTab`, `libAll`, `bEdit`, `ver`, `qaAll`, `toDl`, `cl7All`, `cd7`, `rvG`, `rvL`, the `nx*` keys, `clT`, `mkLane`.
- **Series:** `sx`, `sxZ`, `sxP`, `sxNew`, `sxWiz`, `sxWhy`, `sxAbout`, `sxPostsOpen`, plus the in-memory `SX`.
- **In memory:** many `SRV.*` keys (`cv*`, `img*`, `vc*`, `ah*`, `briefAi`, `qa`, `rep`…), `STRAT`, `cvWatch`.
- **Session:** `sessionStorage.cvBack` (integ / maker / studio).

## Tests that use these screens

- **Node tests:**
  - `p2.test.js`: exact source strings, including the strategy gate.
  - `schedule.test.js`, `recs.test.js`: run in a sandbox.
- **ui-tests:** `strategy-gate`, `strategy-server`, `questions`, `p3cp2`, `fact-approvals`, `series-flags`, `menu`, `trail`, `track`, `a11y`, `no-external-fonts`.
- **Server twin tests:** campaigns, campaignQa, campaignBrief, campaignImage, canva, canvaStudio, series, series-approval, recs-draft, visualCopy, postHelp, report, reports.
