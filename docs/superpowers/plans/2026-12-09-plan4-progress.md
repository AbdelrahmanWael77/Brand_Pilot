# Plan 4 progress (copy of the git-ignored ledger, for the next developer)

Source: .superpowers/sdd/2026-12-09-refactor-plan4-home/progress.md, copied 2026-12-09.

- Pre-flight: T1 produces recsGet/useRecs, range prefs, mkTask/trackStep, Evidence UI → consumed by T3 (Home), T5 (FLOW), T6 (cmdk audit group). T2 bidiPass standalone. T4 uses discover visible option. No conflicts.
- Task 1: Ruling: the recommendations cache copies the old recsGet exactly — while a new key loads the previous list stays visible (ok=false), and a request in flight blocks a new one until it ends — instead of the plan's 'old reply never shows' — cost if wrong: one stale list briefly visible, as the old page.
- Task 1: Ruling: the save fingerprint is impSig(body) via a new sync onSent callback (also on markSent, and '' for a new company as the old createCo); Bd/bdRuns (the old bd()) added here because the evidence list needs it; prefs gain range and gdOpen — cost if wrong: none.
- Task 1: complete (commits 650aba0..472392b, tests: npm test → > tsc -p tsconfig.json && tsc -p web/tsconfig.json)
- Task 1+: Ruling (owner asked mid-plan): ESLint with React Hooks rules added before Task 2 and made part of npm test; all 22 findings fixed without changing behaviour (goldens and e2e green) — cost if wrong: none.
- Task 2: Ruling: the isolation pass writes the Unicode isolation marks LRI…PDI into React's own text nodes instead of replacing them with <bdi dir=ltr> elements (which would break React's updates); adjacent text nodes are treated as one text so runs like 'Facebook {n}%' stay whole; English removes the marks — cost if wrong: copied Arabic text carries invisible marks (the old page's did not); tests that read text in Arabic must expect them.
- Task 2: complete (commits d9599aa..a625680, tests: npm test → > eslint web/src)
- Task 3: Ruling: process slip — HomeNormal.tsx was written before its golden test; the test was then written and run against it (it passed on structure and text; the app-level tests failed first for the missing route, then passed). Cost if wrong: none found; the golden compares every Home state against the old HTML.
- Task 3: Ruling: visits are recorded when moving between screens, not for the screen you land on (the old page restored the view without go()); tests that used the Home "not moved yet" card as a landing marker now check main[data-view=dash] — cost if wrong: none.
- Task 3: complete (commits a625680..bd1b97f, tests: npm test → > eslint web/src)
- Task 4: Ruling: "on Home" is a useWork flag (homeOn = company id, set while Home is mounted); autoDiscover and siteGoOn run the visible five-step reading when Home of the active company is on screen, the silent one elsewhere (old view === 'dash' check) — cost if wrong: none.
- Task 4: Ruling: the reading tracker gained readTrackShows(cid, work, home) (shared by Sources and Home) and a home mode that hides the finished state, as readTrack(c, true); the page picker on Home opens by itself like on Sources; the website-named-company toast and the name field follow addSrc 3438–3441 — cost if wrong: none.
- Task 4: complete (commits bd1b97f..f120959, tests: npm test → > eslint web/src)
