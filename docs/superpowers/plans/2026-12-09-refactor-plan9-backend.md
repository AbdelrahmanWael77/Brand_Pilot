# Refactor Plan 9: the backend track (routes → services → repos, Zod, TypeScript) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the Express server to three layers in TypeScript, with Zod validation, and keep the HTTP API exactly as it is today. The layers are:
- **routes**: HTTP only
- **services**: the logic
- **repos**: the SQL, scoped to one company

**Architecture:**
- **Routes** parse the request, validate it with Zod, call one service and turn errors into today's `{ error: code }` replies.
- **Services** take plain arguments, never `req` or `res`. They own transactions, through `withTransaction`.
- **Repos** are built once per database, from prepared statements. Every company-scoped query takes `companyId` as its first argument.
- **Files**: `server/routes/*.ts`, `server/services/*.ts`, `server/repos/*.ts` and `server/lib/*.ts`. Modules move one area at a time, in the order the spec agreed.
- **During the move**: an old `.js` file that other code still imports becomes a one-line re-export of its new `.ts` home, until Task 9 removes it.

**Tech Stack:** Node ≥ 22.18 (type stripping), Express 5, `node:sqlite`, Zod 4 (new runtime dependency), `tsc --noEmit`.

**Spec:** `docs/superpowers/specs/2026-12-07-react-refactor-design.md` §5.7, which gives:
- the order: companies → auth → knowledge/extract → data/metrics/audit → director/recs/ai → campaigns/series/campaignImage → integrations
- "the API does not change shape"
- "company scoping is enforced in repos"

Map: `docs/superpowers/plans/2026-12-09-plan9-backend-map.md`.

## Global Constraints

- **The API does not change, byte for byte**:
  - status codes, `error` codes and every reply field
  - Retry-After, `X-Trail-Batch`, the CSP and Content-Disposition headers on reports
  - redirect targets, including the `app.` OAuth state prefix
  - the cookie attributes
- **No new error texts.** Zod messages never reach a reply. A failed schema maps to the existing `invalid_*` code for that route, and where a route checks several fields, in the same order as today.
- **Zod keeps unknown keys** where the code passes objects on: the state blob, the `clean*` inputs. Use `z.looseObject` for those.
- **Check order stays.** Keep each route's order of limiter, AI-configured and validation checks exactly as today. The order decides whether a refused request uses up an allowance.
- **Declaration and mount order stay**:
  - `suggest-brief` before `:cid`
  - `reports/schedule` before `:rid`
  - series, campaign image, visual-copy and ai-help mounted before the companies router
  - the body-parser size chosen by path (5 MB state, 12 MB style-read, 1 MB otherwise)
- **Erasable TypeScript only**:
  - no enums, namespaces or parameter properties
  - explicit `.ts` import paths
  - `import type` for types
- **Repos**:
  - Every repo function that reads or writes company data takes `companyId` and filters on it in SQL.
  - Membership (`memberships`) is read only through `repos/companies.ts`, including in the OAuth callbacks.
- **Logic stays.** Pure logic is not rewritten: `computeAudit`, auditMeta, numcheck, brand, compare. It only gains types. The FlowNest baseline test (`test/flownest-baseline.test.js`) and the golden-backed web tests stay green.
- **Tests**:
  - Existing tests are the safety net. A task updates the test imports it breaks and adds tests for any new seam (repos and lib).
  - `npm test` and `npm run test:e2e` pass after every task.
- **Handoff.** After every task, update `IMPLEMENTATION_STATUS.md` and prepend a dated line to `NEXT_AGENT_PROMPT.md`.

## Review Focus

1. **A request refused by a limiter, by validation, or because AI is not configured.** The status, the `error` code, Retry-After, and whether the allowance was used must be what they were. Pinned in Task 1 (`http.test.ts`) and in each route task with a status/code table test.
2. **Company scoping.** A member of company A asks for company B's id on any moved route and gets 404 `not_found`. The OAuth callbacks still check membership. Pinned in Tasks 2 and 8 (`scoping.test.js`).
3. **`PUT /state` failing halfway.** If a mirror throws, nothing of that save is written (blob, rename, mirrors, settings). Track evaluation runs only after commit. Pinned in Task 2.
4. **A fact decision batch where one item is invalid.** The whole list is validated before anything is applied, and the trail rows are written in the same transaction. Pinned in Task 4.
5. **The old page and the React app during the move.** Both still save, read and sign in through the same endpoints. `npm run test:e2e` and `npm run golden:record text` still run. Pinned in every task's final run.

---

### Task 1: Groundwork — Zod, TypeScript for the server, shared HTTP helpers

**Files:**
- Modify:
  - `package.json` (add `zod` to dependencies)
  - `tsconfig.json` (include `server/**/*.ts`)
- Create:
  - `server/lib/http.ts`, `server/lib/limiter.ts`, `server/lib/tx.ts`, `server/lib/types.ts`, `server/lib/reply.ts`, `server/lib/crypto.ts`
  - `test/lib.http.test.js`
- Modify:
  - `server/auth.js` (re-export `createLimiter` from `lib/limiter.ts`)
  - `server/director.js` (re-export `parseReply` from `lib/reply.ts`)
  - `server/campaignQa.js` (`RISK` from `lib/reply.ts`)
  - `server/meta.js` (`sealer` from `lib/crypto.ts`)

**Interfaces:**
- Produces, in `lib/types.ts`:
  - `type Db = DatabaseSync`
  - `type ReqUser = { id: string; email: string }`
  - `type ReqCompany = { id: string; name: string; role: string }`
  - an Express `Request` augmentation with `user?` and `company?`
- Produces, in `lib/http.ts`:
  - `validate<T>(schema: z.ZodType<T>, code: string, from?: 'body' | 'query'): RequestHandler`, which answers 400 `{ error: code }` and puts the parsed value on `req.valid`
  - `rateLimit(limiter, key: (req) => string): RequestHandler`, with 429 `too_many_attempts` and Retry-After as today
  - `aiReady(ai): RequestHandler`, with 503 `ai_not_configured`
  - `sendError(res, e): void`, which maps `AiError`, `FetchUrlError`, `MetaError`, `GoogleError` and `CanvaError` (status + code, plus extra fields where today's code adds them) and anything else to 500 `server_error`
- Produces `lib/limiter.ts` (`createLimiter`, moved from auth.js, the same behaviour) and `lib/tx.ts`: `withTransaction<T>(db, fn: () => T): T` (BEGIN, COMMIT, ROLLBACK on throw, then rethrow).
- Produces `lib/reply.ts` (`parseReply`, `RISK`) and `lib/crypto.ts` (`sealer`). The old modules re-export them.

- [ ] **Step 1:** Write `test/lib.http.test.js`. It mounts a tiny Express app per case:
  - `validate answers 400 with the route's code, never a Zod message`
  - `rateLimit answers 429 too_many_attempts with Retry-After and counts like createLimiter`
  - `aiReady answers 503 ai_not_configured`
  - `sendError keeps each error class's status and code`
  - `withTransaction rolls back on throw`

  Run `node --test test/lib.http.test.js`. Expected: FAIL (modules missing).
- [ ] **Step 2:** `npm i zod`. Implement the `lib/` files. Move the helpers, leaving re-exports. Add `server/**/*.ts` to `tsconfig.json` `include`.
- [ ] **Step 3:** Run `npm test`. Expected: all pass, `typecheck` clean.
- [ ] **Step 4:** Commit: `Backend groundwork: Zod, server TypeScript, HTTP helpers`.

### Task 2: Companies core and the state blob

**Files:**
- Create:
  - `server/repos/companies.ts` (companies, memberships, company_settings, company_state, app_settings)
  - `server/repos/knowledge.ts`, `server/repos/data.ts`, `server/repos/campaigns.ts` (the mirror statements and readers)
  - `server/services/companies.ts`, `server/services/state.ts`
  - `server/routes/companies.ts`
  - `test/scoping.test.js`
- Modify:
  - `server/companies.js`: the core and state routes move out. The other routes stay here for later tasks and are mounted after `routes/companies.ts`.
  - `server/knowledge.js`, `server/data.js`, `server/campaigns.js`: their mirror and read functions delegate to the repos. `approvedFacts(db, cid)`, `dataRows` and `campaigns(db, cid)` keep their signatures, but use repos built once per db (a `WeakMap<Db, Repos>`).

**Interfaces:**
- Produces `repos/companies.ts`: `companiesRepo(db)` returning:
  - `create(userId, name)`
  - `list(userId)`
  - `get(companyId, userId)`, which returns null for a non-member
  - `membership(companyId, userId)`
  - `remove(companyId, userId)`
  - `readState(companyId)`, `writeState(companyId, json)`
  - `settings(companyId)`, `putSettings(companyId, s)`, `putCurrency(companyId, cur)`
  - `appSetting(key)`, `putAppSetting(key, v)`
- Produces `services/state.ts`: `putState(repos, companyId, userId, body)`. It returns today's reply shape, runs the whole write in `withTransaction`, then `track.seedDemo` / `track.evaluateDue` after commit, with errors swallowed as today.
- Produces `requireCompany` in `routes/companies.ts`, built on `companiesRepo.membership`. Same reply (404 `not_found`) and the same `req.company`.

- [ ] **Step 1:** Write the tests.
  - `test/scoping.test.js`:
    - `a member of A gets 404 for B on every companies route`. It loops over the moved routes.
    - `PUT /state rolls back everything when a mirror throws`. It stubs `data.mirror` to throw and checks that the blob, the name and the mirrors are unchanged (Review Focus 3).
  - Repo unit tests in the same file: `companiesRepo.get returns null for a non-member`.

  See them fail.
- [ ] **Step 2:** Implement the repos, the services and the route. Keep the 5 MB parser regex in app.js.
- [ ] **Step 3:** Run `npm test` and `npm run test:e2e`. Expected: all pass. The existing companies, state, data, campaigns, knowledge, p2 and migration-p4 tests are unchanged.
- [ ] **Step 4:** Commit: `Backend: companies and state in layers`.

### Task 3: Auth

**Files:**
- Create: `server/repos/users.ts`, `server/repos/sessions.ts`, `server/services/auth.ts`, `server/routes/auth.ts`
- Modify: `server/auth.js` (re-exports `createAuth` from `routes/auth.ts` until Task 9)

**Interfaces:**
- Produces `createAuth(db, { limits })` returning `{ router, requireAuth, currentUser }`, unchanged for callers.
- The credentials schema checks `invalid_email` first, then `invalid_password`.
- The login limiter is checked per IP and email, before scrypt, with the dummy hash kept.

- [ ] **Step 1:** Add to `test/auth.test.js`:
  - `error codes and their order are unchanged`, a table of bad bodies → codes
  - `cookie attributes are unchanged`

  These are written against today's code and must pass before the change (characterisation tests).
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test` and `npm run test:e2e`. Expected: all pass, including the ratelimit and deploy tests.
- [ ] **Step 4:** Commit: `Backend: auth in layers`.

### Task 4: Knowledge, sources and website reading

**Files:**
- Create:
  - `server/services/facts.ts` (list, decide with `withTransaction` and the trail write inside it, demoExpire)
  - `server/services/sources.ts` (extract)
  - `server/services/website.ts` (fetch-url, pages, brand)
  - `server/routes/facts.ts`, `server/routes/sources.ts`
- Convert to `.ts` with types only: `extract.js`, `fetchUrl.js`, `website.js`, `brand.js` (old paths re-export).
- Modify: `server/companies.js` (these routes move out).

- [ ] **Step 1:** Add to `test/factApprovals.test.js`: `a decisions batch with one invalid item applies nothing and answers invalid_decisions` (Review Focus 4). It is a characterisation test and must pass on today's code. Add the route-table test for status/code per refusal: the limiter, `invalid_url`, the 500 cap.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. Expected: all pass (knowledge, factApprovals, demo-expire, extract, fetchUrl, website, brand).
- [ ] **Step 4:** Commit: `Backend: facts, sources and website reading in layers`.

### Task 5: Data, metrics, audit, reports, track and trail

**Files:**
- Create:
  - repos: `server/repos/settings.ts`, `server/repos/sources.ts`, `server/repos/trail.ts`, `server/repos/track.ts`, `server/repos/reports.ts`
  - services: `server/services/insights.ts` (metrics, audit + `X-Trail-Batch`, gaps, numcheck), `server/services/reports.ts` (including `runDue`)
  - routes: `server/routes/insights.ts`, `server/routes/reports.ts`, `server/routes/trail.ts`
- Convert with types only: `metrics.js`, `audit.js`, `auditMeta.js`, `plain.js`, `channels.js`, `gaps.js`, `report.js`, `reports.js`, `track.js`, `trackSchema.js`, `trail.js`, `numcheck.js`. Their inline SQL into other tables is replaced by repo calls.
- Modify: `server/index.js` (the hourly `runDue` calls the service).

**Interfaces:**
- One `trailRepo(db)` per database, instead of four `createTrail` instances. The fingerprint reads keep their order.
- `gaps` and `rulesDirector` keep reading raw fact statuses. This is a known inconsistency, recorded in IMPLEMENTATION_STATUS, and not changed here.

- [ ] **Step 1:** Add the characterisation tests:
  - `audit, report (json, md, html headers) and trail list replies are unchanged`, which snapshots replies for the FlowNest baseline company
  - `X-Trail-Batch is set`

  They must pass before the change.
- [ ] **Step 2:** Implement, one module at a time, running `npm run test:node` after each.
- [ ] **Step 3:** Run `npm test` and `npm run test:e2e`. Expected: all pass, flownest-baseline included.
- [ ] **Step 4:** Commit: `Backend: data, insights, reports and trail in layers`.

### Task 6: Director, recommendations and AI

**Files:**
- Create:
  - `server/services/director.ts` (context, ask, rules, trail/answer)
  - `server/services/writing.ts` (recs/draft with its trail row, content/polish, suggest-themes, suggest-brief)
  - `server/routes/director.ts`, `server/routes/writing.ts`, `server/routes/ai.ts` (`/api/ai/status`, `/api/ai/model`, `/api/config`, moved from app.js, with `ai.select` restored at start-up from the app-settings repo)
- Convert: `ai.js`, `imageAi.js`, `director.js`, `rulesDirector.js`, `recs.js`, `themes.js`, `campaignBrief.js`

- [ ] **Step 1:** Add the route-table test `AI routes: limiter, 503 and AiError replies are unchanged` for the six AI routes. Each row is a refusal, with the expected status, code and whether the allowance was used (Review Focus 1). It must pass before the change.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. Expected: all pass (ai, ask, director, director-period, channels, themes, recs, recs-draft, campaignBrief).
- [ ] **Step 4:** Commit: `Backend: director, writing helpers and AI settings in layers`.

### Task 7: Campaigns, series and pictures

**Files:**
- Create:
  - `server/services/campaigns.ts` (list, get, qa, approve-strategy)
  - `server/services/series.ts` (understand, topics, style-read, illustration, flag-ok, approve — the approve logic moves out of companies.js and uses `stateRepo` and `trailRepo`)
  - `server/services/pictures.ts` (campaign image, visual-copy, ai-help)
  - `server/routes/campaigns.ts`, `server/routes/series.ts`, `server/routes/pictures.ts`
- Convert: `campaignQa.js`, `campaignImage.js`, `visualCopy.js`, `postHelp.js`, `series.js`
- Modify: `server/app.js`
  - same mount order
  - the shared `imageLimiter` and the three `visualLimit` limiters built exactly as today
  - the 12 MB parser for style-read

- [ ] **Step 1:** Add the characterisation tests:
  - `series approve: 409 flags_open payload is unchanged`
  - `style-read: ai_failed answers 422 vision_unavailable`
  - the route-table test for the picture routes

  They must pass before the change.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. Expected: all pass (campaigns, campaignQa, campaignImage, visualCopy, postHelp, series, series-approval).
- [ ] **Step 4:** Commit: `Backend: campaigns, series and pictures in layers`.

### Task 8: Integrations — Meta, Google, Canva, Canva Studio

**Files:**
- Create:
  - `server/repos/metaConnections.ts`, `googleConnections.ts`, `canvaConnections.ts`, `canvaAssets.ts`. The tables stay created by these repos, including canva's key migration.
  - `server/services/meta.ts`, `google.ts`, `canva.ts`, `canvaStudio.ts`
  - `server/clients/canvaMcp.ts` (the MCP client and its sessions map)
  - `server/routes/integrations.ts`
- Modify:
  - The OAuth callbacks check membership through `companiesRepo.membership`.
  - `canvaStudio` reads the brand through `stateRepo` and `campaignsRepo`.

- [ ] **Step 1:** Extend `test/scoping.test.js`: `OAuth callbacks refuse a state for a company the user left`, for meta, google and canva. It must pass before the change. The existing integration tests (including the `app.` return) are the rest of the net.
- [ ] **Step 2:** Implement in order: meta, google, canva, canvaStudio. Run that module's test file after each.
- [ ] **Step 3:** Run `npm test` and `npm run test:e2e`. Expected: all pass.
- [ ] **Step 4:** Commit: `Backend: integrations in layers`.

### Task 9: Cleanup and the server entry in TypeScript

**Files:**
- Delete: the re-export shims and what is left of `server/companies.js`.
- Convert: `app.js` → `app.ts`, `index.js` → `index.ts`, `db.js` → `db.ts`.
- Modify the paths in:
  - `package.json` (`start`, `dev:server`)
  - `scripts/dev.js`, `scripts/golden/record.mjs`, `scripts/review-shots.mjs`, `scripts/make-pre-p4-db.mjs`, `scripts/make-sample-data.js`
  - `ui-tests/lib/flownest.mjs`, `playwright.config.ts`
  - the test imports
- Modify: `IMPLEMENTATION_STATUS.md` (the layering is done; known inconsistencies listed), `AGENTS.md` (where new server code goes).

- [ ] **Step 1:** Run `grep -rn "server/[a-zA-Z]*\.js" --include=*.js --include=*.mjs --include=*.ts --include=*.json .` (excluding `node_modules`). Expected after the change: no hits except docs.
- [ ] **Step 2:** Convert and update.
- [ ] **Step 3:** Run `npm test`, `npm run test:e2e`, `npm run golden:record text` and `npm start` (`GET /api/health` = 200). All pass.
- [ ] **Step 4:** Commit: `Backend: TypeScript entry, shims removed`.
