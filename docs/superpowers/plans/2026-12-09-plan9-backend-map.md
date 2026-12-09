# Plan 9 map: the Express backend, for layering (routes → services → repos), Zod and TypeScript

Mapped 2026-12-09 from `server/` at 2be9623.

## Project facts

- **Zod** is not installed yet. It is added as a runtime dependency.
- **Root `tsconfig.json`**:
  - Settings: NodeNext, `strict`, `noEmit`, `allowImportingTsExtensions`, `erasableSyntaxOnly`, `verbatimModuleSyntax`.
  - It includes only `shared/**/*.ts`. `server/**/*.ts` must be added.
  - `allowJs` / `checkJs` are off, so `.js` files stay unchecked during the move.
  - `web/tsconfig.json` includes `../shared`, so server types must not leak into `shared/`.
- **Node** is ≥ 22.18, where type stripping is on by default. `shared/*.ts` is already imported by `data.js`, `channels.js` and `extract.js`.
- **`npm test`** runs `test:node` (`node --test "test/**/*.test.js"`), then `test:web` (vitest), then `typecheck` (both tsconfigs).
- **Code outside `server/` that imports server paths.** Renames break these:
  - `scripts/dev.js`, `scripts/golden/record.mjs`, `scripts/review-shots.mjs` and `playwright.config.ts` use `server/index.js`.
  - `scripts/make-pre-p4-db.mjs` and `ui-tests/lib/flownest.mjs` use `app.js` and `db.js`.
  - `scripts/make-sample-data.js` uses `data.js`.
  - The `package.json` scripts `start` and `dev:server` use `server/index.js`.
- **Tests**: 48 files, about 450 tests. Most are HTTP tests through `createApp({ db: openDb(':memory:'), …stubs })`. Many also import pure helpers by name, so every `.js → .ts` rename must update those test imports, or leave a re-export shim.

## Composition

### app.js (147 lines)

**Middleware**
- Security headers.
- A JSON body parser chosen by path:
  - 5 MB for `/api/companies/:id/state`
  - 12 MB for `/series/style-read`
  - 1 MB everywhere else
- `trust proxy`.

**What it builds**
- The `auth`, `companies`, `meta`, `google`, `canva` and `canvaStudio` modules.
- One shared `imageLimiter`.
- Three separate `visualLimit` limiters: one each for series, visualCopy and postHelp.

**Routes it owns**
- `GET /api/health`
- `GET /api/ai/status`
- `GET /api/config` → `{demo}`
- `PUT /api/ai/model` → error `unknown_model`. It writes `app_settings` with inline SQL, and the same table is read at start-up to call `ai.select`.
- `GET /api/integrations/status`
- Static files, the `/app` single-page fallback, and `/api` 404 `{error:'not_found'}`.
- A final error handler: `server_error` / `too_large` / `bad_request`.

**Mount order**
- These are mounted **before** `companies.router`: the integration routers, campaign image, the series router (mounted at `/api/companies` with `requireAuth` only; each route adds `requireCompany`), visual-copy and ai-help.
- OAuth callbacks go through `signedInOrBack(name)`, which sends `302 /?<name>=signin` when there is no session.

### index.js (35 lines)

`listen`, plus an hourly `reports.runDue` from its own `createReports` instance.

### db.js (181 lines)

- `SCHEMA` creates these tables: users, sessions, companies, memberships, company_state, sources, facts, data_rows, data_mirror, campaigns, campaign_assets, campaign_mirror, app_settings, company_settings, fact_approvals, reports, report_schedules.
- `ADDED_COLUMNS` migrations add:
  - `company_settings`: digits, qualified_def, approvals_since
  - `campaigns`: fact_ids
- It also runs `TRAIL_SCHEMA` (trail, trail_marks and triggers) and `TRACK_SCHEMA` (track_steps).
- **Integration modules create their own tables inside their factories**:
  - meta: meta_states, meta_connections
  - google: google_states, google_connections
  - canva: canva_states, canva_connections. It also migrates its primary key at run time.
  - canvaStudio: canva_assets, canva_logos

## Modules by area

The abbreviation **rc** means `requireCompany`.

### Companies area

**companies.js (639 lines) is the hub.**
- `createCompanies(db, {fetchUrl, fetchLimit, ai, askLimit, reportLimit, extractLimit, demo})` returns `{router, requireCompany}`.
- It holds about 45 routes from six areas in one closure, and imports almost every module.
- `requireCompany` is the only membership check. It answers 404 `not_found` otherwise, and sets `req.company = {id, name, role}`.

Its routes, all under `/api/companies` with `requireAuth`:

**Companies and state**
- `POST /` (201 `{company}`, `invalid_name` 1–120)
- `GET /`
- `GET /:id`
- `DELETE /:id` (403 `forbidden` unless owner)
- `GET /:id/state`
- `PUT /:id/state`
  - Errors: `invalid_state`, `invalid_name`.
  - One transaction: write the blob, rename, `knowledge.mirror`, `data.mirror`, `campaigns.mirror`, `putCurrency`, `putSettings`.
  - After commit: `track.seedDemo` (demo only) and `track.evaluateDue`, with errors swallowed.
  - Reply: `{ok, updatedAt, knowledge:{sources,facts,skipped,downgraded}, data:{rows,skipped}, campaigns:{campaigns,assets,skipped}}`.

**Campaigns**
- `GET /:id/campaigns`
- `GET /:id/campaigns/:cid`
- `GET /:id/campaigns/:cid/qa`
- `POST /:id/campaigns/:cid/approve-strategy` (409 `facts_not_approved` with `{factIds}`; 201 `{trailId}`)

**Reports**
- `GET /:id/report?range&format&lang` returns JSON, Markdown (as an attachment) or HTML (with CSP headers).
- `POST /:id/reports` (reportLimiter; 429 `too_many_attempts` with Retry-After)
- `GET /:id/reports`
- `GET|PUT /:id/reports/schedule` — must be declared before `/:rid`.
- `GET /:id/reports/:rid?format=`

**Data, audit and the trail**
- `GET /:id/data/summary`
- `GET /:id/metrics?range`
- `GET /:id/audit?lang&range` sets an `X-Trail-Batch` header. Recording it runs the audit a second time, in the other language.
- `POST /:id/track` (`invalid_step`)
- `GET /:id/track`
- `GET /:id/trail?lang&limit&kind&batch`
- `GET /:id/gaps`

**Director and number checks**
- `POST /:id/director/rules`
- `POST /:id/numcheck`
- `POST /:id/numcheck/demo` (404 unless demo; 409 `no_data`)
- `POST /:id/trail/answer` (`use_director_rules`)
- `GET /:id/director/context`
- `POST /:id/director/ask` (askLimiter; 503 `ai_not_configured`; AiError mapped through `e.status` / `e.code`)

**Series approvals**
- `POST /:id/series/:sid/flag-ok`
- `POST /:id/series/:sid/approve` (409 `flags_open` with `{flags, open}`)
- Both parse `company_state` JSON and query `trail` directly.

**AI helpers** (askLimiter)
- `POST /:id/data/meta/suggest-themes`
- `POST /:id/campaigns/suggest-brief`
- `POST /:id/recs/draft` (with `sid`, it also writes a `series_draft_check` trail row)
- `POST /:id/content/polish`
- `POST /:id/sources/extract` (extractLimiter)

**Facts**
- `GET /:id/facts?status`
- `POST /:id/facts/:fid/demo-expire`
- `POST /:id/facts/decisions` (at most 500; the transaction is in the route)

**Website reading** (fetchLimiter; `invalid_url`; FetchUrlError)
- `POST /:id/fetch-url`
- `POST /:id/website/pages`
- `POST /:id/website/brand`

**Related modules**
- **knowledge.js (240 lines)**
  - `createKnowledge(db)` returns `{mirror, listFacts, decide, tracked, demoExpire, approvedFacts}`.
  - The module-level `approvedFacts(db, cid)` builds a fresh instance on every call. It is used by about 11 modules.
  - `decide` relies on the caller's transaction.
- **data.js (142 lines)**: `cleanRow`, `createData`, and `dataRows(db, cid, kind)` (a fresh instance on every call). Schemas come from shared.
- **campaigns.js (203 lines)**: the `clean*` helpers, `createCampaigns` returning `{mirror, list, get}`, and `campaigns(db, cid)` (N+1 queries).

### auth.js (182 lines)

- `createLimiter` is an in-memory fixed window, used by app, companies, meta, google, canva and canvaStudio.
- `createAuth` returns `{router, requireAuth, currentUser}`.
- Routes:
  - `POST /api/auth/register` (`invalid_email`, `invalid_password`, 409 `email_taken`)
  - `POST /api/auth/login` (limited per IP and email, checked before scrypt; 401 `invalid_credentials`)
  - `POST /api/auth/logout`
  - `GET /api/auth/me`
- Sessions are stored as SHA-256 hashes; the cookie is `bp_session`.
- A missing session answers 401 `unauthenticated`.

### Knowledge and extract area

- **extract.js (104 lines)**: makes AI calls. It imports `parseReply` from director and `RISK` from campaignQa.
- **fetchUrl.js (202 lines)**: guards against server-side request forgery with DNS pinning.
- **website.js (196 lines)**
- **brand.js (462 lines)**

### Data, metrics and audit area

- **metrics.js (134 lines)**
- **audit.js (580 lines)**
  - The pure `computeAudit` is about 440 lines.
  - Inline SQL reads `company_settings` and `sources`.
- **auditMeta.js (408 lines)** and **plain.js (34 lines)**: pure.
- **channels.js (55 lines)**: pure; uses shared/compare.
- **gaps.js (68 lines)**: inline SQL on facts using the raw status, which ignores the server approvals (P4).
- **report.js (278 lines)**: inline SQL on `companies` and `company_settings`.
- **reports.js (148 lines)**: `runDue`; writes the trail.
- **track.js (257 lines)** and **trackSchema.js**: read `data_rows` and `users`.
- **trail.js (156 lines)**
  - Append-only triggers.
  - Its fingerprint reads `data_mirror`, `fact_approvals`, `facts` and `users`.
  - It is instantiated in four places.

### Director, recs and AI area

- **ai.js (223 lines)**: Anthropic SDK, OpenAI and OpenRouter. `select` is process-wide and saved in `app_settings`.
- **imageAi.js (85 lines)**: Cloudflare FLUX.
- **director.js (292 lines)**
  - `parseReply` is used by six modules.
  - Inline SQL reads `companies.name` and `company_settings.currency`.
- **rulesDirector.js (164 lines)**: inline SQL on facts (raw status) and campaigns.
- **numcheck.js (489 lines)**
- **recs.js (220 lines)**
- **themes.js (99 lines)**
- **campaignBrief.js (86 lines)**

### Campaigns, series and images area

- **campaignQa.js (135 lines)**: `RISK` is used by three modules.
- **campaignImage.js (101 lines)**: `POST …/campaigns/:cid/assets/:aid/image`.
- **visualCopy.js (117 lines)**: `…/visual-copy`.
- **postHelp.js (178 lines)**: `…/ai-help`.
- **series.js (422 lines)**
  - It mutates the router passed in to it.
  - Routes: `understand`, `topics`, `style-read` (12 MB; `ai_failed` is returned as 422 `vision_unavailable`), `illustration`.

### Integrations

- **meta.js (386 lines)**
  - `sealer` (token encryption) is used by google and canva.
  - The callback checks membership itself.
  - `POST /sync` stores nothing; the browser imports the rows.
- **google.js (384 lines)**: the same shape, plus `options` and a choice that is validated live.
- **canva.js (272 lines)**
  - Keyed per company and per user.
  - An in-memory `refreshing` map lets one token refresh run per connection.
- **canvaStudio.js (730 lines)**
  - An MCP JSON-RPC client with an in-memory `sessions` map.
  - It reads `company_state` JSON directly (`brandOf`).
  - A router-level guard answers 503 or 409.
  - Error bodies like `{error, said, asset}`.

## Rate limiters

| Limiter | Limit | Scope / used by |
|---|---|---|
| login | — | per IP and email |
| register | — | per IP |
| fetch | 60 per 10 min | — |
| ask | 20 per 10 min | five AI routes |
| extract | 60 | — |
| report | 30 | — |
| image | 20 | shared by campaign image and series illustration |
| visual | 30 | three separate instances |
| meta sync | 6 | — |
| google sync | 10 | — |
| canva check | 20 | — |
| canvaStudio generate | 12 | — |

All limiters are in memory.

## Coupling problems

1. **Company scoping** lives in route middleware and in the OAuth callbacks' own SQL. Repos trust the caller.
2. **Inline SQL into other modules' tables**:
   - audit, director and report read `company_settings`, `sources` and `companies`.
   - gaps and rulesDirector read facts using the raw status.
   - rulesDirector reads `campaigns`.
   - track reads `data_rows` and `users`.
   - trail reads `data_mirror`, `fact_approvals`, `facts` and `users`.
   - companies reads `trail` and `company_state`.
   - canvaStudio reads `company_state`.
   - app reads `app_settings`.
3. **The state blob is parsed outside companies**: series approve and canvaStudio `brandOf`.
4. **Transactions are owned by route handlers** (`PUT /state`, facts/decisions).
5. **Statements are re-prepared on every call**: `approvedFacts`, `dataRows`, `campaigns()`, and four trail instances.
6. **companies.js is a catch-all.**
7. **Shared helpers live in odd places**: `parseReply` (director), `RISK` (campaignQa), `sealer` (meta), `createLimiter` (auth), `visualOnly` / `colorName` (campaignImage).
8. **Repeated route boilerplate**: the limiter, the 503, and error mapping. The order of the limiter and `configured` checks differs per module, and that decides whether a refused request uses up an allowance. Keep each module's order.
9. **In-memory state**: the limiter maps, the canva `refreshing` map, the canvaStudio `sessions` map, and `ai.select`.
10. **Mount and declaration order matters**: `suggest-brief` before `:cid`, `reports/schedule` before `:rid`, series before `companies.router`.
11. **Integration tables are created in their modules**, and canva migrates its primary key at run time.
