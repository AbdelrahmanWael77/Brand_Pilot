# Refactor roadmap: the remaining plans (written 2026-12-09)

## Done

- **Plan 1:** foundation.
- **Plan 2:** Company screens.
- **Plan 3:** Data screen.
- **Owner review batch 1:** screenshots of sign-in, Company sources, Company info and Data (old page against React), plus the portfolio card fix.

## Order of the frontend plans

Run them in this order. Each one uses the previous one's pieces.

| # | Plan | Screens and pieces | Builds on | Map |
|---|---|---|---|---|
| 4 | [Home, Guide, command menu, Arabic isolation](2026-12-09-refactor-plan4-home.md) | `dash`, the Guide, Ctrl K, `bidiPass`, FlowNest demo setup | Plans 1–3 | [map](2026-12-09-plan4-home-map.md) |
| 5 | [Recommendations, Results, Leads, Settings, Track record](2026-12-09-refactor-plan5-insights.md) | `audit`, `analytics` (with Compare channels), `growth`, `trust`, `track` | 4 (recommendations cache, period, tasks, evidence list) | [map](2026-12-09-plan5-insights-map.md) |
| 6 | [AI Director and My tasks](2026-12-09-refactor-plan6-director.md) | `director`, `auto`, weekly review | 4, 5 (AI mode settings) | [map](2026-12-09-plan6-director-map.md) |
| 7A | [Campaigns, Check & download, Export, Reports](2026-12-09-refactor-plan7a-campaigns.md) | studio campaigns, `qa`, `export`, `reports`, `schedule.js`, demo campaign | 4–6 | [map](2026-12-09-plan7-studio-map.md) |
| 7B | [Studio editor (Look, Picture), Create content, Canva generation](2026-12-09-refactor-plan7b-editor-maker.md) | the rest of `studio` | 7A | same map |
| 7C | [Content series and "what to post next"](2026-12-09-refactor-plan7c-series.md) | `series` (`series.js`), `recs.js`, content intelligence | 7A, 7B | same map |
| 8 | [Shell leftovers and switch-over](2026-12-09-refactor-plan8-switchover.md) | keyboard and a11y leftovers, static files, React at `/`, old page deleted | all of the above, plus owner batch 3 | [map](2026-12-09-plan8-switchover-map.md) |

## Owner reviews (spec §5.6)

- **Batch 2:** after Plans 4–6.
- **Batch 3:** after 7A–7C, before Plan 8 switches over.

`scripts/review-shots.mjs` makes the side-by-side screenshots. Each plan adds its own screens to it.

## Backend track (can run alongside, between frontend plans)

| # | Plan | Map |
|---|---|---|
| 9 | [routes → services → repos, Zod, TypeScript](2026-12-09-refactor-plan9-backend.md) | [map](2026-12-09-plan9-backend-map.md) |

**Conflicts with Plan 9.** These plans also change server files:
- **7B** adds the Canva `studio.` state prefix.
- **8** changes `app.js` and the OAuth returns.

Finish the Plan 9 task for a module before a frontend plan edits that module, or after it. Never interleave them in one branch state.

## Rules for every plan

- Before deleting the old page, record goldens from it (`npm run golden:record <module>`).
- Search the old page for every re-wrap (`const x0=x;x=function…`, `V.x=`, `Object.assign(A,…)`) of the views you port. Plan 2 missed one: the portfolio card.
- Keep `npm test` and `npm run test:e2e` green after every task.
- Update `IMPLEMENTATION_STATUS.md` and `NEXT_AGENT_PROMPT.md` after every task.
- Don't merge into `dev` until the owner says so.
