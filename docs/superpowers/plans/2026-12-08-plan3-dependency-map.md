# Plan 3 dependency map: the Data screen (view `integ`)

Source: `public/index.html` at 085d853. Line numbers refer to that file unless another file is named. Mapped 2026-12-08.

**Key facts:**
- The screen no longer has an import history, "your data" lists or dataset tiles; they were removed on 2026-11-18. Import history now lives in Settings (`impHist` 5575), which is not part of this plan.
- **Tag posts** lives on this screen, as a sub-view.
- The view has two layers:
  - The base `V.integ` (4848–4858), with constants at 4841–4847.
  - A wrapper (5414–5418). It returns `tagView(c)` when `S.ui.tag && c.data.meta.length`. Otherwise it adds a band and a hidden drop zone to the base view, and appends the "several files" link and `mkCanva(c)`.

## 1. What the user sees (top to bottom)

1. **Page header.**
   - PH7 (5592) overrides the title and lede: "Data" / "Your results, and where to add more."
   - On the right, the `syn(c)` badge (3244), "Synthetic demo data". It shows when an import has origin `fixture` and synthetic data is not already switched on.
2. **Band "Your data"** (5416).
   - The h2 reads "N of 6 sources added" or "Add your first export to unlock Performance".
   - The band's `<p>` and pills are rendered but hidden by CSS 2288. They are not ported.
3. **Drop zone** `label.drop.dz[hidden]` (5417). It is always hidden, so it is dead and not ported. There is no drag-and-drop on this screen.
4. **Demo line** `p.src7-demo[data-demo-results]` (4850). It shows only in demo mode (`c.demo && SRV.cfg.demo===true`):
   - "Add demo results" (`loadBase`) when `c.imports` is empty.
   - For the first campaign that has assets and no `campResult`: "Add demo results for the campaign" (`loadCamp`, data-v=camp.id).
   - Otherwise one of two texts: "Campaign results already added." or "Make a campaign first."
5. **Source cards** `.src7-l` (4851–4856). There is one card per `CONN()` entry (4847, `{k,n,sc,d}`), in this order: ga4, gsc, facebook, instagram, leads, linkedin.
   - **Colour and icon:** SRCC / SRCI (4845). SRCU (4846) is dead.
   - **Badges:**
     - "Reconnect needed" or "Connected", only for live Meta/Google cards.
     - "Added" when the card has rows. Otherwise "Not added yet", unless the card is live.
   - **Google live block** `googleBlock` (3571), on ga4/gsc when connected:
     - a reconnect note, a loading state or an error
     - GA4: the property and key-event line, plus a form (`gaSave`) with a property select (`gaProp`) and a key-event select
     - GSC: the site line, plus a form (`gscSave`)
   - **Meta live line** `p[data-meta-pages]`: page names ("(+ Instagram)" on Facebook), the last sync, and a reconnect note.
   - **"Last update: dt(at)"**, when the card has rows and an import record.
   - **Action row:**
     - "Add a file": `input[type=file][data-c=imp][data-k=kind][data-p=platform]`, accept `.csv,.json,.txt,.xls,.xlsx`.
     - A "⋯" menu (`details.kmenu.src7-m`) holding:
       - Google buttons `googleBtns` (3581): Sync / Disconnect, or Connect.
       - Meta buttons: Sync (`metaSync`, v=platform; "Syncing…" while busy) and "Disconnect Meta (both cards)"; or "Connect Meta" / "Reconnect Meta".
       - "Connect…" (`connect`): an info dialog. Only when the card has scopes and the provider is not set up; Leads has none.
       - "Template" (`tpl`).
       - "Remove data" (`clearData`), when the card has rows.
       - "Tag posts" (`tagOpen`), on a platform card that has an untagged row.
   - **Test hook:** the card attribute `data-meta` / `data-google` = `reauth | on | off | unset | load`.
6. **"Add several files at once"** (5418): `input[type=file][multiple][data-c=files]`, accept `.csv,.json,.xls,.xlsx`.
7. **Canva card** `mkCanva` (3898). Its states:
   - checking
   - read error
   - not set up
   - "Connect Canva"
   - connected / needs reconnecting, showing the account name, with Check connection or Connect again, and Disconnect

**Tag posts** `tagView` (5374–5386):
- Header "Tag posts by theme", with "Back to Data".
- `tagEnd` (5368):
  - While posts are left: a progress bar and "Save and finish later".
  - When all are tagged: an "All N posts are tagged" card with theme chips, and buttons for Recommendations and Done.
- A warning when fewer than 2 themes are approved (`toThemes`).
- AI note: "Ask the AI for suggestions" (`tagAi`) when AI is on and posts are untagged; a rules-only note when AI is off.
- Platform tabs (`tagP`) when more than one platform is present.
- Filter tabs Suggested / No suggestion / Tagged / All (`tagF`), and a bulk button (`tagAll` sug|nosug).
- Table of the first `TAG_PAGE=100` rows: date, platform, caption (opens `postModal` 5388), theme select (`tagSet`) with a Confirmed / From the file badge and `tagUndo`, or a suggestion with `tagOk`, then the language select (`tagLang`).
- A "Showing first N of M" note.

## 2. Helpers

**Already ported:**
- `postThemes`, `log` (knowledge.ts)
- `addText`, `SRC_FILE_MAX`, `applyDemo` (sources.ts)
- `isAr` (text.ts)
- `askBox`, `download`, `toast`, `PageHeader`, `Icon`, `Empty`

**Pure logic (to port, with goldens):**

*Fixtures:*
- `FX` (2472–2481)
- `fixtureCSV(co, phase, slug)` (2484–2503), deterministic: seed 7 for flownest, 91 for baytolive, +1000 for `camp`

*Parsing and checks:*
- `SCH` (2506–2509)
- `parseCSV` (2510)
- `detectKind` (2511)
- `realDate` (2513), `latinDigits` (2515), `dateParts` (2516), `numVal` (2517), `impDate` (2518), `hn` (2520)

*Native exports:*
- `platformMap` (2521–2525): the LinkedIn "All posts" export; delegates to metaNative
- `metaNative` (2530–2535): Facebook and Instagram native exports

*Card helpers:*
- `PLK`, `PLN`, `impPl`, `impOn` (2537)

*Import messages:*
- `kindLbl` (2539), `cardNote` (2540), `impPlat` / `impInfo` (2541)
- `ROW_MAX=5000`, `impSig`, `impWhy`, `impNote`, `impStop` (2543–2546)

*Import, metrics and campaign results:*
- `importData` (2547–2569); see §3
- metrics: `dataRange` (2772), `periods` (2773), `isQ` (2774), `agg` (2775), `tracked` (2777), `brk` (2778), `leadBrk` (2779)
- `campResult` (2807–2810), `VERD` (2811), `campAdvice` (2812–2819), `learn` (2820–2823)
- `loadFixtures` (5010)

*Other:*
- `BPSchedule.cleanHour` (public/schedule.js 107)
- Tagging: `TH_STOP`, `thStem`, `thRe` (5358), `tagged`, `tagLangOf` (5359), `suggestTheme` (5360–5363), `suggestThemes` (5364), `tagFix` (5391), `TAG_PAGE=100`, `TAG_AI_BATCH=40` (5365)
- Demo and synthetic-data checks: `demoOn` / `demoUI` (3034–3035), `synOn` / `syn0` / `syn` (3243–3244)

**Rendering:**
- `googleBlock` (3571–3580), `googleBtns` (3581–3583)
- `mkCanva` (3898)
- `tagEnd` (5368), `tagView` (5374), `postModal` (5388)
- `hashHL` (3043)
- the connect dialog, inline in `A.connect` (5262)

**Server state cached in the page (`SRV`):**
- `metaInfo` (3563), `googleInfo` (3566), `googleOpts` (3567–3570), `canvaInfo` (3895): lazy GETs, cached per company
- Return-message tables: `META_BACK` (3564), `GOOGLE_BACK` (3584), `CANVA_BACK` (3896), `CANVA_ERR` (3897), `canvaFail` (3959)
- `metaReturn` (3586)
- `aiStatus` (3587)
- `synced` (3589)

**Shared with screens not ported yet:**
- `campResult`, `campAdvice`, `learn`, `agg`, `periods`, `tracked`, `dataRange`, `PLK`, `impOn`, `metaInfo`, `googleInfo`, `canvaInfo`, `impInfo`, `impWhy`, `impDate`, `synOn`
- Users: Analytics, Growth, Home, Director, Recommendations, Settings, Studio and the shell

**Dead code (not ported):** SRCU 4846; `U` and `untag` in the wrapper (5414); the hidden `.dz` drop zone (5417).

## 3. Import pipeline

`importData(c, text, origin, fname, kind?)` (2547–2569). It is not pure.

**Inputs:**
- `origin`: `file | fixture | meta-api | google-api`.

**Steps:**
1. **Read the rows.**
   - JSON when the trimmed text starts with `[` or `{`. A non-array becomes `j.rows || j.data || []`. The header is the union of keys, and a missing key becomes `null`.
   - Otherwise `parseCSV`.
2. **Native export check.** If `platformMap(rows)` matches, the rows are replaced and the kind is forced to `meta`. The match also gives a default date order and a platform.
3. **Kind and required columns.**
   - Fewer than 2 rows: "no data rows".
   - Header normalised (trim, lowercase, spaces → `_`), then `kind ||= detectKind(h)`.
   - Missing required columns: an Error with `.other = detectKind(h)`. `A.imp` uses it to retry without the card's kind.
4. **Duplicate and size checks.**
   - Duplicate: the same kind and `impSig(text)` already in `c.imports` → `impStop` (`e.stop = true`).
   - Room: `ROW_MAX (5000) − existing rows`. No room → `impStop`.
5. **Day/month order, decided once per file.**
   - Any first part over 12 → `dmy`.
   - Otherwise, any second part over 12 → `mdy`.
   - Otherwise the native default, or `dmy`, with `dassumed`.
6. **Each row:**
   - Cells are trimmed; null cells are skipped.
   - Dates are converted to ISO. A bad date counts as `why.date`.
   - The time part gives `hour` (0–23). Facebook/Instagram native exports also get `htz='America/Los_Angeles'`.
   - An empty required column counts as `why.required`.
   - Numeric columns: `''` becomes 0, otherwise `numVal`. Not a number counts as `why.number`; below 0 counts as `why.negative`.
   - Meta rows: `delete o.format`; `hour` goes through `cleanHour`, and when that returns undefined both `hour` and `htz` are dropped.
   - `platform` and `status` are lowercased.
7. **Finishing.**
   - No valid rows: an Error built with `impWhy`.
   - Rows over the room are cut and counted as `capped`, then pushed to `c.data[kind]`.
   - **Side effect:** for a meta import from `file` or `meta-api`, with the view `integ` and a row that has no theme, it sets `S.ui.tag = true; S.ui.tagF = null`, so the screen jumps into Tag posts.
   - It unshifts an import record and calls `log(c,'import',…)`.

**Import record:**
`{id,kind,rows,skipped,why:{date,required,number,negative},capped,sig,origin,fname,at,from,to,cols, dord?, dassumed?, plat?, plats?}`

**Row shapes:**
- **meta**
  - Required: `{date, platform, reach, engagements}`.
  - Optional: post_id, theme, language, impressions, link_clicks, spend, campaign, text (≤2000), hour, htz.
  - Extra CSV columns are kept as strings.
  - Tag fields: theme_ok, theme_suggested, theme_why, theme_src (`rules|ai`), theme_conf, theme_ai.
- **ga4**
  - Required: `{date, channel, sessions}`.
  - Optional: landing_page, device, engaged_sessions, enquiries, campaign.
- **gsc**
  - Required: `{date, query, clicks, impressions}`.
  - Optional: page, position.
- **leads**
  - Required: `{date, status}`.
  - Optional: source, campaign, segment.

**Native mappings:**
- **LinkedIn "All posts":**
  - The header row is in the first 6 rows.
  - reach = impressions; engagements = likes + comments + reposts.
  - Default date order mdy. The "Metrics" sheet raises an error.
- **Facebook:**
  - publish time (Pacific) → date; viewers → reach; views → impressions; interactions → engagements; post → text.
  - Default date order dmy.
- **Instagram:**
  - reach; views → impressions; engagements = likes + comments + shares + saves; description → text.
  - Default date order mdy. A per-day file raises an error.

**`importExcel(c, file)` (5053–5064):**
- Files over 5 MB are refused. Magic bytes must be `PK` or `D0 CF 11 E0`.
- `loadXLSX()` (5052) injects `/vendor/xlsx.full.min.js` (global `XLSX`). The promise is cached and reset on failure.
- `XLSX.read(buf,{type:'array',cellDates:true,dateNF:'yyyy-mm-dd'})`.
- Sheets are tried with "All posts" first. Each sheet goes to `sheet_to_csv({dateNF:'yyyy-mm-dd',rawNumbers:true,blankrows:false})`, then `importData(c,csv,'file',name + (many?' — '+sheet:''))` with no kind, then `learn`.
- It stops at the first sheet that imports, and at an `e.stop`. Otherwise it remembers the first error and tries the next sheet.
- The card's kind is ignored for Excel.

**`learn(c)`:** for each campaign with a `campResult`, it builds `sig = sessions|leads|meta rows`. Unless the same slug and sig are already logged, it unshifts `{at,slug,name,sig,v,ev,evA,adv}` and calls `log(c,'learn',…)`.

**`campResult`:**
- Campaign rows versus rows without a campaign; `null` when there are no campaign rows.
- **Verdict:** with sessions ≥ 200 or leads ≥ 10:
  - by enquiry rate, when enquiries are tracked: `continue` at or above the base rate, `adjust` at or above 0.6× base, otherwise `rework`
  - otherwise by qualified share
- Below those thresholds the verdict is `insufficient`.

**`loadFixtures(c, phase, slug, skip)`:**
- For each non-empty kind except `skip`: `importData(c,t,'fixture','synthetic-<demo>-<phase>-<k>.csv',k)`, then `learn`.
- The legacy `loadDemo` also ran `loadFixtures(c,'base')` when the company had no imports. The React `loadDemo` defers that to this screen.

**`clearData(k)`:**
- **Platform card:**
  - Keep the meta rows of other platforms.
  - Keep a meta import record only while one of its platforms still has rows. Records with no platform info stay while any meta row remains.
- **ga4 / gsc / leads:** empty the dataset and drop its import records.
- Both variants ask with `askBox` first and log the change.

## 4. Actions

**Import and data:**
- `imp(v, el)` (5263, on change):
  - xls/xlsx go to `importExcel`.
  - Otherwise `importData(c,t,'file',name,card kind)`. On an error with `.other`, it retries with no kind and says the file was moved.
  - Then `learn`, and a toast built from `impNote` and `cardNote`. There is no size check for CSV.
- `files` (5103, multiple):
  - csv/json over 5 MB are refused.
  - csv/json go to `importData` (no kind) and `learn`. A JSON file that fails, and is not a stop, is kept as a text source (`addText`).
  - xls/xlsx go to `importExcel`.
- `tpl(k)` (5264): downloads `brandpilot-<platform|kind>-template.csv`.
  - Quirk: the meta example row still has the removed `format` value, so it has 12 values against 11 columns. Copy it as it is.
- `clearData(k)` (5265)
- `loadBase` (5266): `loadFixtures(c,'base',null, baytolive ? 'gsc' : null)`.
- `loadCamp(id)` (5267): `loadFixtures(c,'camp',slug)`.

**Connections:**
- `connect(k)` (5262): the info dialog.
  - Quirk: it tests `k==='meta'`, but the cards pass `facebook` / `instagram`, so those get the generic note. Copy it as it is.
- **Meta:**
  - `metaStart` (5251): `POST …/meta/start` → `location.assign(url)`; a 503 means not set up.
  - `metaSync(v)` (5253):
    - `POST …/meta/sync {days:90, only}`, then `importData(c, JSON(rows), 'meta-api', '<only>-sync-<today>.json', 'meta')`.
    - A row with the same platform|post_id carries its earlier theme / theme_ok over, and older copies of it are removed.
    - If nothing is left untagged, Tag posts is closed.
    - "Already imported" is reported as "Nothing changed". Errors 409 (reconnect) and 429.
    - It does not call `learn`.
  - `metaOff` (5261): asks first, then `DELETE`.
- **Google:**
  - `googleStart` (5236)
  - `gaProp` (5237): picks a property and fetches its key events.
  - `gaSave` / `gscSave` (5238–5239) → `googleSave` (5240): `PUT …/google`. 409 means reconnect.
  - `googleSync(k)` (5242):
    - `POST …/google/sync {days:90, only:k}`, then `importData(…,'google-api','<k>-sync-<today>.json',k)`.
    - Earlier rows dated within `[from, to]` are removed (the days are replaced).
    - Errors 409, 429 and 403.
  - `googleOff` (5250)
- **Canva:**
  - `canvaConnect` (3961): `sessionStorage.cvBack='integ'`, then `POST …/canva/start` → `location.href`.
  - `canvaCheck` (3962): toast with the account name.
  - `canvaOff` (3963)

**Tagging (5393–5412):**
- Navigation:
  - `tagOpen(v)`: go to integ, then tag mode with no filter and platform v.
  - `tagP`, `tagClose`, `tagF`.
  - `tagDone(v)`: toast; `audit` goes to Recommendations.
  - `toThemes`: go to `know#k-themes`.
- Reading a post: `tagPost(i)` opens `postModal`; closing returns focus.
- Setting themes:
  - `tagSet(v,el)`: accepts only an approved theme, `''`, or the row's current theme; then `tagFix`.
  - `tagOk(i)` confirms the suggestion; `tagUndo(i)` removes the theme.
  - `tagLang`, and `tagAll(sug|nosug)` for the shown rows.
- `tagAi`:
  - Rows: untagged rows with text, preferring those without `theme_ai`.
  - It waits until the server holds the current state (`synced`).
  - Then it sends batches of 40 to `POST …/data/meta/suggest-themes {lang, posts:[{id,text}]}`.
  - A `needs:'themes'` reply means "approve a theme first". 429 and 503 are handled.

## 5. Server endpoints (all exist; under `/api/companies/:id`)

**Data:**
- `PUT /state` (mirrors rows into `data_rows`)
- `GET /data/summary` (unused by the page)
- `POST /data/meta/suggest-themes`

**Meta:**
- `GET /integrations/meta`: `{configured, connected, pages[{id,name,instagram}], connectedAt, expiresAt, lastSyncAt, needsReconnect}`.
- `POST …/meta/start`: `{url}`.
- `DELETE …/meta`
- `POST …/meta/sync`:
  - Body `{days 1..365, only}`.
  - Reply `{rows, from, to, accounts, skipped, capped, days}`.
  - Errors: 404, 400, 429 (+Retry-After), 409 `meta_reauth`, 502.

**Google:**
- `GET /integrations/google`: `{configured, connected, gaProperty, gaPropertyName, keyEvent, gscSite, connectedAt, lastSyncAt, needsReconnect}`.
- `POST …/start`
- `GET …/options[?property=]`: `{properties, sites, keyEvents?}`.
- `PUT …`: body `{gaProperty, keyEvent, gscSite}`.
- `DELETE …`
- `POST …/sync`:
  - Body `{days, only}`.
  - Reply `{kind, rows, from, to, requested, capped, enquiries?}`.
  - Errors: 409 `choose_property` / `choose_site` / reauth, 429, 403.

**Canva:**
- `GET /integrations/canva`: `{configured, connected, name, scopes, connectedAt, needsReconnect}`.
- `POST …/start`
- `POST …/check`: `{ok, name}`.
- `DELETE …`

**Other:**
- `GET /api/ai/status`
- `GET /api/config`

**OAuth return:** the provider redirects to the callback, which answers 302 to `/?meta|google|canva=<code>` (the **legacy page**: meta.js 251, google.js 233, canva.js 191, app.js 76).
- On boot, `metaReturn` (3586):
  - reads the code and removes it from the address
  - resets the cached info
  - goes to integ (for Canva, to `sessionStorage.cvBack`)
  - shows a toast from the `*_BACK` tables
- The React app has no handler for this. The OAuth `state` is a random base64url string, stored hashed.

## 6. Company fields

- **Read:** `c.data.*`, `c.imports`, `c.campaigns`, `c.learn`, `c.demo`, `c.findings` (themes), `c.defs` and currency (`campAdvice`), `c.digits`.
- **Written:** `c.data[kind]`, `c.imports`, `c.learn`, `c.activity` (≤80), and the meta row tag fields.

## 7. Server duplicates

| Client (index.html) | Server |
|---|---|
| `SCH` | `server/data.js SCHEMAS` 14–28 ("keep in step") |
| `realDate` | `data.js isRealDate` 34 |
| Row checks inside `importData` | `data.js cleanRow` 42–80 |
| `cleanHour` | `data.js` 50 / 54 |
| `dataRange`, `periods`, `agg`, `isQ` | `metrics.js` 30 / 43 / 54 / 27 |
| `brk` | `audit.js` 95 |
| `metaNative` | `meta.js fbRow` / `igRow` |

Notes on how the pairs differ:
- **Row checks:** the server requires real numbers, cuts text at 500 characters and drops non-schema keys.
- **Metrics:** the server marks missing optional sums as `not_measured`. The client and server versions are not identical.
- **metaNative vs fbRow / igRow:** different by design.

## 8. UI state

- **`S.ui`:** tag, tagF, tagP, range (via `agg`), kf.
- **`SRV`:** cfg.demo, meta / metaBusy, google / googleBusy / gopt / gpick, canva / canvaBusy, ai / aiInfo, tagBusy, postBack.
- **`SYNC.sent`:** gates the integration GETs.
- **`sessionStorage.cvBack`.**
- **Dialogs:** the connect info dialog and `postModal`.
- **`askBox` confirms:** clearData (both variants), metaOff, googleOff, canvaOff.
- There is no template dialog and no import-report dialog (results are toasts only).

## 9. Size

About 120k characters. The largest parts are tagging (~18.6k), the import pipeline (~18k) and the sync handlers (~14.7k).

**Test files** in `sample-data/` (and `native/`): meta, facebook, instagram, linkedin, ga4, gsc and leads, in `.csv` and `.json`, plus Facebook and Instagram native exports.

## 10. Boundaries

**Other screens use this screen's output:**
- Analytics and Growth
- Home (`needs` → tagOpen; journey)
- Recommendations (`recPickTag`, learning log)
- Director
- Reports and Export (synthetic note)
- Settings (`impHist`)
- the shell (`demoBar` / `synOn`)

**This screen depends on:**
- `postThemes` and `know#k-themes` (both ported)
- Recommendations (`tagDone('audit')`), not ported yet
- AI status
- saving (`synced`)
- Studio, which shares the Canva state
