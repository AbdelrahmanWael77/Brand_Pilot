# Plan 6 map: AI Director (view `director`) and My tasks (view `auto`)

Source: `public/index.html` at 2be9623. Line numbers refer to that file. Mapped 2026-12-09.

## Wrappers and dead code

The views `V.director` (3766–3778) and `V.auto` (4811–4830) are **not re-wrapped**. These are:

| Wrapped | Where | What it changes |
|---|---|---|
| `QS` (3731) | 4941 | The portfolio question "What does our project experience prove, and which industries should we target?" is put first. |
| `PH7.auto` | 5592–5598 | Replaces the auto title. The page shows **"My tasks" / "Your weekly review and the improvements you accepted."** |
| `A.go` | 5552 | — |
| `A.recCamp` | 5152 → 5730 → 5773 | — |
| `newCampaign` / `genAssets` | 4936 / 4938 | — |

The `Object.assign` blocks with handlers for these views are at 5066 (5150–5185, 5227–5234), 5582 and 5716–5729 (`tk7`, `tk7All`, `tk7Done`, `ansTask`).

**Dead code, not ported:**
- In `V.director`: `ground`, `miss`, `ap`, `rows`, `dp`, `dr`; also `QG` 3743, `dvAsk` 3765, `dvMissing` 3748.
- Actions with no trigger: `A.dvTop`, `A.hbNeeds`.
- In `V.auto`: `tasks0` (4821–4826; it holds the status select, the baseline delta and the "Imported · unverified" badge), and `sec`.

## Director: what the user sees

The view is `div.dv`, with class `solo` when there are no threads.

1. **Thread list** (`nav.dv-list`), only when there are threads: "New chat" (`dthNew`), and a list of recent threads with title, `dvWhen` and turn count, plus `aria-current` (`dthOpen`).
2. **No open thread:**
   - "Ask about your marketing"
   - the composer
   - 4 `ASKQ` pills
   - in demo mode, a "Test the number check" link (`ncDemo`)
3. **Open thread:**
   - **Header:** title, `dvWhen` and count; the `ncDemo` link in demo mode; Rename (`dthEd`, an inline form `dthRen`, at most 80 characters) and Delete (`dthDel` after an askBox).
   - **Chat** (`.chat[aria-live]`): one `dvMsg` (3761) per turn. Each has:
     - the question bubble
     - a badge: "Held back: unverified number", or "Partial answer — data missing", or the class badge
     - Copy (`dvCopy`), and the title through `bd()`
     - the body, built as `ansTasks(ansFmt(ncSplit(a.html)[0]))`
     - `dvTrust(a)`
     - action buttons from `a.acts` (server rules actions: `recTask` / `recCamp` / `recExp` / `go`)
     - `id="dv-last"` on the last turn
   - **While waiting:** a bubble with `data-ai-wait` and `SKEL(3)`, "The AI Marketing Director is answering…", or "Working out the answer…" when AI is off.
   - **"Ask next" chips:** the last answer's `next`, otherwise `QS()` minus the questions already asked (first 3).
4. **Composer:** `form data-s="ask"`, a textarea (at most 1000 characters; Enter sends, Shift+Enter adds a line). The button says "Answering…" while busy.

There is no page header.

## My tasks: what the user sees

`ph` plus `syn(c)`, then:

1. **`tasks7(c)` (5705–5711):**
   - Tabs Active / Completed, with counts.
   - Each row: title and where it came from ("From an answer you pasted" / "From Ask" / "From Recommendations").
   - "Plan it" / "Open plan" (`taskPlan`) on active tasks; "Reopen" on completed ones.
   - A ⋯ menu with Mark as done and Delete (**no confirmation**).
   - 5 rows, then "Show N more".
2. **Weekly review (4817–4820):**
   - "This week", dated, or "No review yet."
   - "Update now" / "Make the first review" (`weekly`); Export (`ex('weekly')`).
   - Blocks: What changed, Do next (`prio` + `opps`, at most 6), Watch out (`issues` + `missing`, at most 6).
   - Folded campaign results.
   - A checkbox `autoT` that updates the review by itself when it is more than 7 days old.
3. **Learning log:** shown when `c.learn` has entries or a campaign has a result. Each entry has the verdict badge, the evidence `ev` / `evA` and the advice; the advice cards have "Add to my tasks" (`advTask`).
4. **Folded checklist** A–F (4812), plus "See activity in Settings" (`seeAct`).

`actHTML` (the activity list) belongs to Settings (Plan 5).

## Logic

**Threads (3732–3740):**
- Shape: `c.threads = [{id, title, at, turns:[{q, a, next, t, imp?}]}]`, newest first.
- Limits: `DTH = {max:20, turns:20, hist:6}`.
- `thOf` migrates `c.chat` into a thread "Earlier questions".
- Each answer `a` is `{src:'ai'|'rules'|'ext'|'none'|'demo', cid, cids?, check, model, trail, title, cls, used, acts, html, text, per, blocked?}`. **The answer HTML is stored in the company state** and synced to the server, so it counts toward the 5 MB limit.

**Answer building (3587–3624):**
- `aiAnswer`, `rulesAns`, `extAnswer` (5284), `ncText` / `ncSum` / `ncReason` / `ncBlocked` (number-check marking), `evSum` / `supTx` / `aiNeeds` / `srvTx` / `KPI_AR` / `SRV_AR`.
- `dvTrust` (5578), `ncSplit` (5577), `ansFmt` (3752), `ansTasks` (5714), `dvPer` / `dvPerLine` (3685).

**`A.ask` (5158–5170), step by step:**
1. One question at a time, across every company (`SRV.asking`).
2. The thread is `curTh || thNew`. History: the last 6 turns, each at most 1200 characters.
3. **Server AI path** (when the mode is not "endpoint" and `aiOn()`):
   - `synced(c)` first; status 0 if the company is not saved
   - `POST director/ask {question, lang, range, history}`, then `aiAnswer`
   - 503: AI is marked off and the answer silently falls back to rules
   - 429, 0 or anything else: the rules answer with a muted note
4. **"Endpoint" mode:** `fetch(S.ai.endpoint)` with `contextPkg`, then `extAnswer`. It has no timeout.
5. **Rules fallback:** `POST director/rules`, then `rulesAns`. A network error gives `{src:'none'}` "No answer right now".
6. **When done:** `per = dvPer`, then `thAdd`. External answers are also sent to `POST trail/answer` (fire and forget).

**`taskPlan` (5234):**
- Opens the plan thread if it exists.
- Otherwise it asks a plan question; this relies on `thNew` running synchronously. The thread is named "Plan: …", the task's `plan` is set to the thread id, and the status becomes `doing`.

**`mkTask` (4969), `trackStep` (4951):** shared with Home (Plan 4).

**`weeklySummary` (2853):**
- Returns `{at, range, changes, opps, issues, prio, camps, missing}`, built from `insights` (2837–2852) and `weekPlan` (2826).
- **Quirk:** it temporarily sets `S.ui.range='7'`, which triggers an extra 7-day audit fetch.
- The texts are frozen in the language of the moment.

**`A.weekly` (5227):**
- An identical result replaces the newest review; otherwise it is added at the front. At most 12 are kept.
- Sets `c.auto.last`, logs it, shows a toast.
- **The boot hook (5441)** runs it once on open when `c.auto.weekly` is on, there is data, and the last review is more than 7 days old.

**Number checks:**
- `numSrc` (3102): a modal with the number's source, period and "Open its screen" (`ncGo`).
- `ncDemo` (3108, demo only): `POST numcheck/demo`, then a thread "Test answer with deliberate errors".

**The other-AI bridge:** `claudeIn`, `claudeSave`, `copyPkg` (5178–5182) turn a pasted JSON into `POST numcheck {texts, source:'import'}`, then `extAnswer` and a thread turn with `imp:true`. The buttons live in Settings and in `ncBlocked`.

**`contextPkg` (2834):** a JSON package for "endpoint" mode, the copy button and Settings. The server twin `GET /director/context` is not called.

## Server endpoints

- `POST /:id/director/ask`
  - Body: question at most 1000 characters, lang, range 7/28/90/all, history.
  - Reply: `{answer, support[], insufficient, unsupported, synthetic, model, claims, next[≤3], check, trailId}`. An empty context replies `{answer:null, needs, needItems}`.
  - Errors: 429 (askLimiter, 20 per 10 minutes, **checked before the 503**), 503 `ai_not_configured`, 502 / 504 / 422 for AI errors. AI calls time out after 120 s.
- `POST /:id/director/rules`: `{title, cls, text, used, actions[{l, a, v}], support, insufficient, engine, range, check, trailId}`.
- `POST /:id/numcheck`: `{checks, blocked, reason, range, trailId}`.
- `POST /:id/numcheck/demo`: 404 outside demo mode; 409 `no_data`.
- `POST /:id/trail/answer`: 201 `{trailId}`.
- `GET /:id/audit`, `POST /:id/track`.

## Fields

- **threads, chat:** migrated by `thOf`.
- **tasks:** `{id, status, at, src, base, title, action, metric, rec?, plan?}`.
- **weekly** (at most 12), **auto** `{weekly, last}`.
- **learn**, **experiments** (written by `recExp`), **ext** (grows without limit), **activity**.

## UI state

- `S.ui.dth`, `dthEd`, `range`, `tk7`, `tk7All`. History stores `dth`.
- `SRV.asking`, `SRV.ai*`.
- Modals: `numSrc`, `claudeIn`. An askBox confirms `dthDel`.

## Size

Director about 15k characters, answer building 11.5k, ask handlers 7.8k, My tasks 10.2k (2.5k of it dead), weekly and insights 7.7k.
