# Refactor Plan 6: AI Director and My tasks — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port two screens, with the same behaviour in English and Arabic:

- **The AI Director** (view `director`):
  - saved conversations and how answers are made: the server AI, then the rules if the AI fails, plus the "endpoint" mode
  - the number check marking and its source dialog
  - the demo number-check test
  - the paste-another-AI bridge
- **My tasks** (view `auto`):
  - tasks, with "Plan it" through the Director
  - the weekly review, including its automatic run on open
  - the learning log

**Architecture:**
- **Answer HTML stays the stored format.** Answers are saved in `c.threads` with their HTML (`a.html`), as the old page saves them, so threads stay readable in both apps during the move. The answer builders (`aiAnswer`, `rulesAns`, `extAnswer`, `ncText`, `ncBlocked`, `dvTrust`, `ansFmt`) are ported as functions that return the same HTML strings, with goldens. The screen renders the stored HTML in one place (`AnswerBody`).
- **One question at a time** across all companies, held in `useWork`.
- **The weekly review** gets a range parameter instead of switching the global period.

**Tech Stack:** as Plans 1–5.

**Spec:** `docs/superpowers/specs/2026-12-07-react-refactor-design.md` §5.6 step 6. Map: `docs/superpowers/plans/2026-12-09-plan6-director-map.md`. Line numbers refer to `public/index.html` at 2be9623.

## Global Constraints

- **Copy the old page.** Behaviour, wording, classes and goldens are as in Plan 4. Company changes go only through `updateCompany(cid, …)`.
- **Stored HTML.** It is rendered with `dangerouslySetInnerHTML` only in `AnswerBody`. It is only ever produced by the ported builders, which escape every server and user string as the old `esc()` does.
  - A test feeds `<img onerror>` through the question, the answer, the title and the support texts, and finds no element created.
  - A thread from the old page renders unchanged.
- **The old page's "ask next" questions.** `QS()` puts the portfolio question first, as the 4941 wrapper does.
- **The My tasks title** is "My tasks" / "Your weekly review and the improvements you accepted." (PH7).
- **Old flaws fixed:**
  - The endpoint `fetch` gets a 120 s timeout.
  - The weekly review no longer changes the global period.
  - `c.ext` is capped at 50.
  - `taskDel` keeps its old behaviour (no confirmation), copied as it is.
- **Reads Plan 5's AI mode preferences.**
- **Dead code is not ported** (map: Wrappers and dead code).
- **Handoff.** After every task, update `IMPLEMENTATION_STATUS.md` and `NEXT_AGENT_PROMPT.md`.

## Review Focus

1. **Asking while another question is running, in this or another company.** The toast is the same as the old page's, and no second request is sent. Pinned in Task 2.
2. **The server AI answers 503, 429, or the company is not saved.**
   - 503: silent rules answer, and AI is marked off.
   - 429 or not saved: a rules answer with the muted note.
   - Pinned in Task 2.
3. **An answer with a held-back (unverified) number.** It shows "Held back", the Ask again / Paste another answer buttons, and no unverified number as plain text. Pinned in Task 1.
4. **Old threads.** A company saved by the old page, with `c.chat` and old-format threads, opens with the same text, badges and buttons. Pinned in Task 3.
5. **Weekly review on open.** It runs once, only when `auto.weekly` is on, there is data and the last review is more than 7 days old. It does not run again on re-render. Pinned in Task 5.

---

### Task 1: Answer builders and number-check marking

**Files:**
- Create:
  - `web/src/lib/answers.ts`
  - `scripts/golden/cases/answers.mjs`, `web/src/lib/golden/answers.json`
  - `web/src/lib/answers.test.ts`

**Interfaces:**
- Produces, each returning the old HTML string or object:
  - `aiAnswer(c, r, L, ctx)`, `rulesAns`, `extAnswer`, `extText` (3587–3624, 5283–5284)
  - `ncText`, `ncSum`, `ncReason`, `NCWHY`, `ncBlocked` (3598–3613)
  - `dvTrust` (5578–5581), `ncSplit` (5577), `ansFmt` (3752–3760), `ansTasks` (5714), `dvPerLine` (3686–3691)
  - `evSum`, `supTx`, `aiNeeds`, `srvTx`, `KPI_AR`, `SRV_AR`, `ncNorm`, `ncLab`
  - `QS(L)` with the portfolio question first; `dvWhen`
  - `thOf`, `thNew`, `thAdd`, `DTH` (3732–3740), as pure functions on a company
- `ctx` carries `audit items`, `period`, `lang` and `arab`. These are what the old page read from globals.

- [ ] **Step 1:** Golden cases:
  - Every builder on recorded server replies: an AI answer with support, an unsupported answer, an insufficient one, a rules answer with actions, a blocked one, an external one, and the demo number-check reply. EN and AR.
  - `thOf` migrating `c.chat`.
- [ ] **Step 2:** Tests:
  - `answer builders match the old page (golden)`
  - `every server and user string is escaped` (`<img onerror>` in question, answer, title, support)
  - `a blocked answer shows no unverified number` (Review Focus 3)

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `Director answers: builders and number-check marking`.

### Task 2: Asking

**Files:**
- Create: `web/src/state/ask.ts`, `ask.test.ts`
- Modify: `web/src/api/endpoints.ts` (`directorAsk` with 150 s timeout, `directorRules`, `numcheck`, `numcheckDemo`, `trailAnswer`)

**Interfaces:**
- Produces `ask(cid, q, opts?: { thread?: string }): Promise<void>`. It is the old `A.ask` (5158–5170), in this order:
  1. One at a time: `useWork.asking`.
  2. Create or reuse the thread; take the history (6 turns, each cut to 1200 characters).
  3. `saveNow()`.
  4. The server AI, or endpoint mode (`fetch` with the context package, 120 s timeout), or rules.
  5. The fallbacks exactly as in the map.
  6. `thAdd` through `updateCompany(cid, …)`.
  7. An external answer is posted to `/trail/answer` without waiting.
- Produces `askQ(q)`: a new thread when the Director is not on screen, then `ask` (5154).

- [ ] **Step 1:** Tests (endpoints mocked):
  - `the server AI answer is stored as a thread turn with its HTML, check and trail id`
  - `503 falls back to rules silently and marks AI off; 429 and not-saved add the muted note` (Review Focus 2)
  - `one question at a time, also across companies` (Review Focus 1)
  - `endpoint mode posts the context package and times out after 120 s`
  - `a network error gives No answer right now`
  - `the answer lands in the company that asked after a switch`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Director: asking`.

### Task 3: The Director screen

**Files:**
- Create:
  - `web/src/screens/Director/DirectorScreen.tsx`, `ThreadList.tsx`, `Turn.tsx`, `AnswerBody.tsx`, `NumberSource.tsx`, `DirectorScreen.test.tsx`
- Modify:
  - `web/src/App.tsx` (route `director`; `?q=` asks once and then clears the query)
  - `web/src/screens/Home/HomeNormal.tsx` and the command menu: Plan 4's `/director?q=` links now ask

**Interfaces:**
- **Screen** (3766–3778):
  - the thread list (New chat, Recent with `aria-current`)
  - the start page (4 `ASKQ` pills, and the demo "Test the number check")
  - the open thread: header with Rename and Delete (askBox); turns with Copy and the action buttons (`recTask` via Plan 4, `recCamp` → `/studio?rec=`, `recExp` via Plan 5, `go`)
  - the waiting bubble; Ask next chips; the composer (Enter sends, Shift+Enter adds a line)
- `NumberSource` is the `numSrc` modal (3102) with `ncGo`.
- The demo test is `ncDemo` (3108).
- The thread id is kept in the URL (`/director/:thread`), which replaces the old `S.ui.dth` history.

- [ ] **Step 1:** Tests:
  - `New chat, ask, the answer shows with its trust line and Ask next`
  - `rename and delete (asks first)`
  - `an old thread from the old page renders the same` (Review Focus 4: a fixture recorded from the old page)
  - `a verified number opens its source`
  - `?q= asks once`
  - `the demo number check makes a test thread`
  - `Back and Forward move between threads`
  - `Arabic`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Director screen`.

### Task 4: The paste-another-AI bridge

**Files:**
- Create: `web/src/screens/Director/PasteAnswer.tsx`, `PasteAnswer.test.tsx`
- Modify: `web/src/screens/Settings/AdvancedAi.tsx` (the buttons now open the dialog and copy the package)

**Interfaces:**
- `claudeIn` / `claudeSave` / `copyPkg` (5178–5182): paste JSON, then `POST /numcheck {texts, source:'import'}`, then `extAnswer` or `ncBlocked`, then a thread turn with `imp:true`, and the tasks (`src:'claude'`, `extTask`).
- `c.ext` is capped at 50.

- [ ] **Step 1:** Tests:
  - `a pasted answer is checked, stored as a thread and its tasks added`
  - `invalid JSON shows the old message`
  - `a blocked pasted answer offers Paste another answer`
  - `copy package falls back to a download`

  See them fail.
- [ ] **Step 2:** Implement.
- [ ] **Step 3:** Run `npm test`. All pass.
- [ ] **Step 4:** Commit: `Director: paste another AI's answer`.

### Task 5: My tasks — tasks, weekly review, learning log

**Files:**
- Create:
  - `web/src/lib/weekly.ts` (+ golden): `weekPlan` (2826), `weeklySummary(c, items7, items, L, arab)` (2853; the two audit lists are passed in, so the global period is never changed)
  - `web/src/screens/Tasks/TasksScreen.tsx`, `TaskList.tsx`, `WeeklyReview.tsx`, `LearningLog.tsx`, `TasksScreen.test.tsx`
  - `web/src/shell/weeklyOnOpen.ts`
- Modify: `web/src/App.tsx` (route `auto`; run `weeklyOnOpen` once after start-up for the active company)

**Interfaces:**
- **Screen** (4811–4830):
  - `tasks7` (5705–5711): Active / Completed, Plan it / Open plan (`taskPlan` 5234 through `ask`), Mark as done, Delete, Show N more
  - the weekly review: Update now, Export `.md` (`ex('weekly')` 5268/5275), the three blocks, folded campaign results, the auto checkbox
  - the learning log (`learn` and `campAdvice` from `results.ts`; Add to my tasks)
  - the folded A–F checklist; See activity → `/trust#act-h`
- `weekly` (5227): an identical review replaces the newest one, at most 12 are kept, `auto.last` is set, it is logged, then a toast.

- [ ] **Step 1:** Golden cases: `weeklySummary` on the FlowNest fixture (7-day and 28-day audit replies recorded), EN and AR; `weekPlan`.
- [ ] **Step 2:** Tests:
  - `tasks: tabs, done and reopen, delete, show more`
  - `Plan it asks the Director and links the thread; Open plan opens it`
  - `Update now adds a review; the same review replaces the newest; at most 12`
  - `export downloads the markdown`
  - `the review runs on open only when due` (Review Focus 5)
  - `learning log and Add to my tasks`
  - `Arabic`

  See them fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run `npm test`. All pass.
- [ ] **Step 5:** Commit: `My tasks`.

### Task 6: Browser check, parity and handoff

**Files:**
- Create: `e2e/director.spec.ts`
- Modify: `scripts/review-shots.mjs`, `IMPLEMENTATION_STATUS.md`, `NEXT_AGENT_PROMPT.md`

- [ ] **Step 1:** Write `e2e/director.spec.ts`. The server runs without AI keys, so the rules answer it.
  1. Make FlowNest with `demoCo`.
  2. Ask from Home.
  3. The Director shows the rules answer with the number check.
  4. Open a number's source.
  5. Add the suggested task.
  6. My tasks: Plan it, then make the weekly review.
  7. Reload: the thread and review are kept.
  8. Arabic.
  9. Widths 1280 and 375.
- [ ] **Step 2:** Run `npm run test:e2e`. Every spec passes.
- [ ] **Step 3:** Update the parity rows `director` and `auto` and the handoff files.
- [ ] **Step 4:** Run `npm test` and `npm run test:e2e`. Both pass.
- [ ] **Step 5:** Commit: `Director and My tasks: browser check and handoff`.
