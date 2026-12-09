# Plan 8 map: shell leftovers and switch-over inventory

Source: `public/index.html` (5,777 lines) at 2be9623. Line numbers refer to that file unless another file is named. Mapped 2026-12-09.

## Blockers

- **The FlowNest demo company can only be made by the old page.** `A.demoCo` (5069) is reachable only from the old command menu. These all depend on it: the 16 ui-tests (via `ui-tests/lib/flownest.mjs`), `scripts/review-shots.mjs`, and the FlowNest baseline and diff scripts. Plan 4 ports `demoCo` without its campaign step; Plan 7 adds `demoCamp`.
- **Goldens can't be recorded once the old page is gone.** `scripts/golden/record.mjs` runs the old page. Every screen plan records its goldens before Plan 8 deletes the page. After that, `web/src/lib/golden/*.json` are frozen fixtures.
- **`/vendor` assets and the favicon are served from `public/`.** That covers fonts, pdf.js and SheetJS. They move to `web/public/` and keep their `/vendor/...` URLs.

## Shell gaps

| Gap | Old code | Status after the earlier plans |
|---|---|---|
| Guide panel and command menu | — | Plan 4 |
| Arabic isolation (`bidiPass`) | — | Plan 4 |
| Weekly auto-summary on open | — | Plan 6 |
| Skip link | `render0` 3284 | Plan 8 |
| Tab keys: arrow, Home, End between tabs, mirrored in Arabic | `a11yPass` 3666–3682 | Plan 8 |
| Sidebar keys: Up/Down, Right/Left open and close groups, mirrored | 5616–5622 | Plan 8 |
| Escape closes the phone menu; focus moves into or out of the menu | 5449, 5560 | Plan 8 |
| `<details>` menus close on an outside click or Escape | 3345 | Plan 8 |
| Palette (`data-pal`, `setPal` 5614) | 5614 | Decide in Plan 8: palette 1 is the default |
| Canva return to the Studio (`cvBack`) | — | Plan 7 |
| One-time cleanup of `brandpilot.v1`, `bp.gdOpen`, `bp.fgMin` and session `cvBack` | — | Optional, at switch-over |

## Files in `public/`

| File | What happens to it |
|---|---|
| `index.html` | Deleted at switch-over. |
| `compare.js` | Deleted. `shared/compare.ts` already replaces it. |
| `recs.js` (`BPRecs`) | Ported in Plan 7 (series and what to post next), then deleted. |
| `schedule.js` | Ported in Plan 7 (`lib/schedule.ts`; the import already has `cleanHour`), then deleted. |
| `series.js` + `series.css` | Ported in Plan 7. The CSS was copied earlier; its header comment needs updating. |
| `favicon.svg` and `vendor/**` (fonts with their licences, `pdf.min.mjs`, the pdf worker, `xlsx.full.min.js`) | Move to `web/public/`, keeping the URLs. `scripts/make-mdlabs-examples.js` reads `public/vendor/xlsx.full.min.js`. |

## Tests and tools that use the old page

**Node tests in `test/`**

| Test | What changes |
|---|---|
| `compare.test.js` | Drop the `public/compare.js` half. |
| `recs.test.js` and `schedule.test.js` | Point at the ported modules. |
| `demo.test.js` 38–67 and `demo-expire.test.js` 50–53 | They search `index.html` text. Replace with web tests. |
| `extract.test.js` 69–82 | Drop the `index.html` CATS comparison. |
| `p2.test.js` (whole file) | Fonts → `legacy.css` and the vendor files at their new place; menu → `nav.ts` / shell tests; guide → the React guide test; the Google Fonts walk → over `web/`; strategy-gate strings → Studio and QA tests. |
| `meta.test.js`, `google.test.js`, `canva.test.js` | Redirects become `/integ?…`. |
| `webServe.test.js` | Rewrite for serving the app at `/`, plus the `/app` redirect. |

`test/fixtures/flownest/*` (the consistency, director-period and flownest-baseline tests) stay as frozen fixtures.

**Other tools**
- `ui-tests/*.ui.mjs` (16): all use `withFlowNest` on the old page. They are rewritten as `e2e/*.spec.ts`; each screen plan takes its own, and the shell-level ones (a11y, menu, questions, no-external-fonts) go to Plan 8. Then `ui-tests/` and `playwright-core` are removed.
- `scripts/golden/*` and `scripts/review-shots.mjs`: retired. `scripts/flownest-baseline.mjs` and the diff scripts are retired or re-pointed.
- `e2e/*` and `playwright.config.ts`: the `/app` prefix is dropped.

## Server

- `app.js` 74–82, `signedInOrBack`: redirects to `/?{name}=signin`. It becomes `/integ?{name}=signin`.
- `app.js` 123: `/favicon.ico` path.
- `app.js` 124–125: `express.static(public)` is replaced by static files from `web/dist` at `/`, an SPA fallback for every path outside `/api`, a 404 for missing `/assets/*`, and the "not built yet" message.
- `app.js` 126–135: the `/app` block becomes a redirect of `/app` and `/app/*` to `/` plus the rest, keeping the query.
- `meta.js`, `google.js`, `canva.js`: the `appState` / `app.` prefix and the `{back:'app'}` body are removed. Callbacks always go to `/integ?{p}=…`. Canva from the Studio needs its own return (Plan 7 decides how).
- Client side:
  - `web/src/state/linkActions.ts`: drop `back`.
  - `vite.config.ts`: `base '/'`; drop the dev proxies for `/vendor` and `/favicon.svg`.
  - `main.tsx`: no `basename`.
  - Delete `shell/NotMovedYet.tsx`.

## Docs

`package.json` scripts (`test:ui`, `golden:record`, `baseline:flownest`), the `scripts/dev.js` banner, `AGENTS.md` 44–46, `TASK_PROMPTS.md` (mark it historical), `docs/developer-summary.md`, the spec (mark switch-over done), `docs/ui-audit/README.md`, and the "ported from public/index.html" header comments, which become "from the old page, removed at switch-over".

## Ordered checklist

1. **Gate:** every screen plan is done and the owner has approved batch 3.
2. Fill the shell gaps.
3. Finish the helper-script ports, and record the last goldens.
4. Move the static files.
5. Serve the React app at `/`.
6. Server: static files, SPA fallback, `/app` redirect.
7. Simplify the OAuth returns.
8. Port and replace the tests.
9. Retire the old-page tooling.
10. Delete the old page.
11. Update the docs.
12. Verify: `npm test`, build, e2e, manual OAuth round trips, `/app` bookmarks, Arabic, no request to old files.
