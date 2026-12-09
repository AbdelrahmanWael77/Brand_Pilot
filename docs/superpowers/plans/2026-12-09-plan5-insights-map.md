# Plan 5 map: Recommendations (`audit`), Results (`analytics`), Leads (`growth`), Settings (`trust`), Track record (`track`)

Source: `public/index.html` at 2be9623. Line numbers refer to that file. Mapped 2026-12-09.

## Wrappers

**Results (`analytics`)**
- The original page is at 4745 ("Performance", with tabs Summary / Compare channels / Facebook / Instagram / LinkedIn / Website / Google search).
- **5573** wraps it and adds `healthCard` (Marketing health) under it.
- **5643** wraps it again and makes the new **Results summary** the default view. `S.ui.r7old` ("More detail") shows a Back button plus the 5573 page.
- Compare channels is reached only through **summary → More detail → tab `cmp`**.

**Leads (`growth`)**
- The original page is at 3781.
- **5659** wraps it and makes the **Leads summary** the default. `S.ui.l7old` shows a Back button plus the old page.

**The other three views**
- `audit` (3711), `trust` (4902) and `track` (5611, `ph + trackHTML`) are not re-wrapped.
- `impHist` (5575) and `langCard` (5625) are defined later in the file than the views that call them.

**Page titles:** `ph` (3247) takes its title from `PH7` (5592).

| View | Title | Lede |
|---|---|---|
| analytics | "Results" | "Your numbers for the chosen period." |
| growth | — | "Where your leads come from…" |
| audit | "Recommendations" | empty |
| trust | "Settings" | — |
| track | its own | its own |

**Other wrappers it relies on:** `A.recCamp` (5152 → 5730 → 5773), `newCampaign` (4936), `genAssets` (4938), `A.go` (5552).

**Dead code (not ported):** `nsRow` 3710, `prioRow` 3317, `healthTile` 3333, `needsHTML` 3238. `cxSource` 4359 is computed but never shown; its only effect is fetching the Meta and Google status.

## Recommendations (`audit`, 3711–3728)

From top to bottom:
1. Header with the period select.
2. "Working out your next steps…" while loading.
3. An empty state: go to `onboard` (or `dash` while the company is still in setup).
4. `needBar(c)` (5601): one line and one button, from `needs()[0]` (3227). `needs` uses `stale` (2932) and `expiredF` (2645).
5. Tabs `S.ui.at`: all / weak (weak + risk + gap) / opp, with counts.
6. A note when the server request failed or is still running.
7. A numbered list of the first 5 recommendations. Each row has:
   - its title
   - the first evidence line, `evClean(ev[0] || action)`
   - the main button `nsMain` (3709): Create campaign, Create experiment, In my tasks, or Add to my tasks
   - a folded "See why", with the action, why, `srvBadge`, `recDL(x, 1)`, `recActs` and `confChip`; it stays open across refreshes (`keepOpen 'ns:'+id`)
8. "Show N more" (`nsMore`).
9. "Not enough data yet" (tab "all" only): the `rule:true` checks with `basis 'insufficient'`, each with `gapHTML(gapOf)` from `GET /gaps` (have / need / unlocks).

**Actions**

| Action | What it does |
|---|---|
| `auditTab` (5140) | Switches the tab. |
| `nsMore` | Shows more rows. |
| `recTask` (5150) | Adds the task (`mkTask`) and records the step (`trackStep`). |
| `recExp` (5153) | Adds an experiment to `c.experiments` and goes to Leads. **Quirk:** the new experiment shows only under "More detail". |
| `recCamp` | Goes to the studio (Plan 7). |
| `go`, `tagOpen` | Navigation. |
| `range` | Changes the period. |

## Results (`analytics`)

**Summary (5643–5656)**
- Three `kpi7` numbers: visits, enquiries and qualified leads, each against the previous period (`dlt7`).
- A daily chart (`seg7('r7m')`: visits / enquiries / qualified; `dayChart(daysOf(P.cur))`).
- A table of GA4 channels named through `chp(CHP7)`. A channel is marked as leaking when it brings at least 20% of the visits and its enquiry rate is under half the average.
- "More detail" (`r7old`).

**More detail (4745 plus `healthCard`)**

Tabs `S.ui.pl`: over / cmp / facebook / instagram / linkedin / web / search, plus `perHTML(P)`.

The `over` tab:
- A band: counts up and down, the biggest rise and fall.
- Four stages (seen → visited → got in touch → cost), each with a weekly sparkline (`weeklySeries` 4346).
- "What changed": metrics with at least 10 before and a change above 5%.
- "What it may mean" (`insights` 2837), with `recTask` / `recExp` buttons.
- A weekly trend chart (`lineChart(weeklySeries(c, S.ui.mt))` 4344, switched by `data-c=mt`), with a table view.
- "Where website visits come from" (`tb(brk(channel))`).
- A campaign comparison (`campResult` + `VERD`).

The channel tabs (4778–4807):
- `web`: cards, sparklines, and bars by channel, landing page and device.
- `search`: queries, average position weighted by impressions, an opportunity query (at least 100 impressions, CTR under 2%).
- The three social tabs: posts by theme and language, top 3 posts, and a special empty state for LinkedIn.

The `cmp` tab, `cxView` (4435–4450; the whole compare UI is 4348–4454, about 41 KB):
- `BPCompare.compare(c.data, P.cur, P.prev)` (already in `shared/compare.ts`).
- Cards and finding cards (`cxText`), question cards (`cxQHTML`).
- "See all numbers" (`cxRow`, `cxCell`, `cxRankNote`), "What this comparison cannot tell yet", "Leads from other sources".
- `cmpAsk` (4451) sends a question to the Director. `cmpCamp` (4452) makes a new campaign with channels set and goes to the studio.

`healthCard` (5571) and `health(c, A)` (2794–2803):
- 7 dimensions, with no server twin.
- It reads these audit ids: offer-conflict, page-leak, mobile-gap, cta-mix, cadence, eng-drop, theme-best, src-unknown.
- It also reads `K()` categories, `c.defs`, data shares and `primaryCta` (2769).

## Leads (`growth`)

**Summary (5659–5669)**
- Three `kpi7` numbers: leads, qualified, qualified share.
- A `dayChart` with `seg7('l7m')`.
- A sources table: no quality label under 15 leads; above / below / about average (±15%); the "no source" row is flagged.
- "More detail" (`l7old`).

**More detail (3781–3797)**
- A band (n of 6 stages measured).
- The lead funnel: 6 stages on a square-root scale, with `NEED` texts and "How each stage is counted".
- "What counts as a lead": 3 text boxes (`data-c="def"`, `data-k` lead / qualified / customer, saved to `c.defs`). The server reads `defs.qualified` on save.
- Lead quality by segment and by source (`leadBrk`): ranked bars, faded under 20 leads, cost per lead and per qualified lead (`cur` / `curA` 5477).
- Lead strategy: `recCard` for these audit ids: seg-best, ch-leak, page-leak, mobile-gap, src-lowq, src-unknown, theme-best, seo-q, no-track, no-leads, src-best, cta-mix (at most 6).
- 30/60/90 objectives (`objectives` 2830).
- Experiments:
  - suggested ones (`recExp`)
  - each one with a status select `expSt`, a delete `expDel` and number inputs `expNum` (a/b × n/c)
  - a z-test (`ztest` 3027): significant when p < .05 and both groups have at least 100
  - an "Add your own" form `expAdd` (5184–5185)

## Settings (`trust`, 4898–4911)

From top to bottom:
1. `langCard` (5625).
2. `coNameCard` (4901): `coRen` (5138) refuses an empty name, the same name, or another company's name. It also has `data-c=digits` (latn / arab).
3. "Your data" (static text).
4. Back up or move:
   - `exportAll` downloads `JSON(c)`.
   - `importAll` (a file) creates a new company with a new id and makes it active.
5. Danger zone (both confirm with askBox):
   - `delCo`: deletes the company; if it was the only one, a new one is created first.
   - `reset`: replaces all companies.
6. Activity, `actHTML` (3082):
   - `GET /trail?limit=200&lang`, cached in `TRL` for 5 s.
   - Grouped by day, with "Show all" (`actAll`).
   - Helpers: `trlRows`, `trlText`, `trlMeta`, `trlHTML`, `TRK` (3076–3081).
7. Advanced (`advT`):
   - `aiPickCard` (3559): `PUT /api/ai/model {id}`.
   - **AI mode**: radios rules / bridge / endpoint (`aiMode`). In endpoint mode, an endpoint URL and `testEp`. These are kept in `S.ai` in `brandpilot.v1`.
   - "Exactly what would be sent": `jsonHL(contextPkg(c,''))`, the first 3000 characters, with its size.
   - `copyPkg`; `claudeIn` / `claudeSave` (the paste-another-AI bridge, owned by Plan 6).
   - From `exParts(c).aiHTML`, **only the knowledge and pkg download rows**. Do not call `exParts` whole: it can start a QA request.
   - `impHist(c)` (5575, import history; uses the ported `impInfo` / `impWhy`).
   - `rsCards` (3066): the real-or-simulated table, filtered by `rsF`.

## Track record (`track`, 5611 + 4945–4966)

- The header and an explanation card.
- A demo note.
- The score (`met` / `of` / `share`), shown once 5 steps are evaluated; otherwise a "waiting" line.
- Up to 12 steps. Each shows:
  - its title and kind
  - the metric (`TMET` + scope via `chp`)
  - before → after (`tVal`), or "Waiting until …"
  - the baseline and review window dates
  - the outcome chip (`TOUT`)
- A paragraph about limits.

`GET /track` returns `{steps, score|null, needed, evaluated, waitingUntil, demo}` and is cached in `TREC` for 5 s.

**Bug:** `trecLoad` (4950) re-renders only on the `audit` view, so this page stays on "Loading…". Fix it in the port.

`trackStep` (4951): `POST /track {recId, kind, ref, range}`; errors are ignored.

## Server endpoints

| Endpoint | Reply / notes |
|---|---|
| `GET /audit?range&lang` | `{period, synthetic, items[]}`, plus the `X-Trail-Batch` header. |
| `GET /gaps?range&lang` | `{range, items:[{id, have, need, unlocks}]}` |
| `GET /track` | (see above) |
| `POST /track` | — |
| `GET /trail?limit&lang` | `{trail:[{id, kind, at, by, engine, promptVersion, dataHash, batch, summary, subject, detail}]}` |
| `GET /api/ai/status` | `{configured, images, provider, model, selected, options}` |
| `PUT /api/ai/model` | — |
| `POST /numcheck` | — |
| `PUT /state` | Saves `digits`, `defs.qualified` and `name`. |
| `POST` / `DELETE /api/companies` | — |

## UI state

- **`S.ui`**: range (default `'28'`), at, nsMore, pl, mt, r7m, r7old, l7m, l7old, adv, rsF, actAll.
- **`S.ai`**: mode, endpoint.
- **Kept in memory**: `SRV.recs`, `SRV.ai*`, `GAPS`, `TREC`, `TRL`, `DEC`, `OPENW`.

## Quirks to decide on

1. A new experiment lands on the Leads summary, so it can't be seen.
2. The insight buttons and Compare channels are reachable only under "More detail".
3. The `trecLoad` refresh bug.
4. The `PH7` titles hide the old page titles.

## Size

| Part | Size |
|---|---|
| Recommendations | about 7.7 KB |
| Results | summary 5.2 KB, old page 28.7 KB, compare UI 41 KB |
| `health`, `insights`, `objectives` | about 11 KB |
| Leads | 3.1 KB + 14.2 KB |
| Settings | 13.7 KB, plus activity 5.6 KB, plus import history 1.9 KB |
| Track record | 7.6 KB |
| Shared recommendation pieces (3296–3320) | 8.1 KB |
| `needs` | 4.4 KB |
