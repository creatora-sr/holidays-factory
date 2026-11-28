# Test Log — Holidays Factory (site + backend + database)

**Run date:** 2026-11-28 · **Browser:** Playwright CLI Chromium · **Server:** `node server/index.js` on `127.0.0.1:4173`
**Database:** `data/holidays_factory.db` (SQLite via Node `node:sqlite`)

## Executive result

| Item | Result | Evidence |
| --- | --- | --- |
| Test cases | 35 / 35 passed | `docs/test-cases.md` |
| Browser smoke assertions | 41 / 41 passed | `evidence/smoke-results.json` |
| API/database/security assertions | 12 / 12 passed | `evidence/backend-results.json` |
| Local-image probe (9 images loaded) | Passed | `evidence/fallback-check.json` |
| Accessibility / keyboard probe | Passed | `evidence/a11y-check.json` |
| Offline fallback probe | Passed | `evidence/offline-check.json` |
| Browser console (normal flow) | 0 errors, 0 warnings | `playwright-cli console` |
| Screenshots | 14 files | `evidence/screenshots/` |

## Timeline

1. **09:40–09:46** — Front end built and verified; favicon 404 found and fixed; 24 front-end cases passed; 13 screenshots captured.
2. **09:54** — Backend implemented: `server/index.js` with SQLite schema, idempotent seeding, REST endpoints, validation, prepared statements and static fallback. Old static-only server stopped.
3. **09:55** — `node tests/api-smoke.js`: 10/10 API/database assertions passed. DB contained 7 destinations, 8 packages, 1 test enquiry, 1 test subscriber.
4. **09:56** — Front end switched to API-first submission with `localStorage` offline fallback (`assets/js/main.js`); browser smoke re-run: 41/41 passed with DB-backed form checks.
5. **09:56–09:57** — Captured `admin-dashboard.png` and refreshed `contact-success.png` (now shows saved enquiry ID); console clean; network log saved.
6. **09:58** — Simulated API outage via `playwright-cli route`; confirmed offline fallback record in `localStorage`; route removed. Expected console error during outage only.
7. **09:59** — Re-ran fallback and a11y probes: both passed.
8. **10:00** — Added graceful shutdown (WAL checkpoint + DB close), restarted the backend, and confirmed records survived: health returned `enquiries: 3, subscribers: 3` after restart (durability check). Console clean on normal flow; browser session closed.
9. **10:15–10:22** — Rebuilt the catalogue for the client's nine specific destinations: place-specific Wikimedia Commons photos downloaded locally, nine destination cards with descriptions + iconic sights, nine matching packages, planner/filter/contact options and DB seed updated. Added `seed_version = 2` migration plus `iconic` schema columns; restart confirmed health `destinations: 9, packages: 9` with existing enquiries/subscribers preserved.
10. **10:22** — `node tests/api-smoke.js`: 10/10 passed against the new catalogue (Singapore city filter, 9 rows with `iconic` values).
11. **10:23–10:24** — `tests/smoke.js`: 41/41 passed with the new destination values; `fallback-check.js`: 9/9 local images loaded; `a11y-check.js`: passed; `playwright-cli console error`: 0 errors/warnings.
12. **10:24** — Refreshed all 14 screenshots via `tests/capture-evidence.js` and regenerated `evidence/home-snapshot.yml`.
13. **10:28–10:31** — Security pass before GitHub publication: token-gated private reads, token gate in `admin.html`, static allowlist, same-origin CORS, POST rate limit, clean `413` handling, strict validation and security headers/CSP. Added `docs/security.md`, `docs/github-pages.md`, `.gitignore` and `.nojekyll`.
14. **10:30** — `node tests/api-smoke.js`: 12/12 passed, including admin token gate (`401` → `200`) and private-file blocking (`/data/*.db`, `/server/index.js` → `404`).
15. **10:31–10:32** — Set the admin token in browser sessionStorage; re-ran `tests/smoke.js` 41/41, fallback 9/9 images, a11y passed, screenshots refreshed with the unlocked admin dashboard; console clean.
16. **10:48–10:50** — Client supplied `logo.png`. Generated optimised `assets/images/logo.webp` (92 KB) and `assets/favicon.png` (9.7 KB); replaced the text/emoji brand in every page header and footer (including admin) and switched all favicon links to the new PNG. Re-ran smoke 41/41, a11y passed, refreshed all 14 screenshots; console clean. Original 2.6 MB source is kept locally but gitignored.
17. **10:52–10:54** — Client requested **Harlow Solid Italic** as the theme font. Bundled the installed `HARLOWSI.TTF` as `assets/fonts/harlow-solid-italic.ttf`, added `@font-face`, and applied it to all headings plus prices/stats. Server allowlist now serves font files. Verified `document.fonts` reports the family as `loaded`; smoke 41/41, a11y passed, screenshots refreshed, console clean.

## Notable observations

- The only console error in normal flow was the pre-fix missing favicon; fixed in the product, not suppressed in tests.
- The earlier blocked-image probe was replaced by a local-image load check now that photos are bundled with the site; the blocked-API probe still produces an expected error and is removed immediately after capture.
- Form success UI now displays the database enquiry ID (`#formStatus[data-source="api"]`).
- No horizontal overflow at 390 / 820 / 1440 px on any page, including admin.
- Admin dashboard now requires a per-run token; details and remaining demo limitations are recorded in `docs/security.md`.

## Reproduction

```powershell
node server/index.js
playwright-cli open http://127.0.0.1:4173/
$token = (Get-Content 'data/admin-token.txt' -Raw).Trim()
playwright-cli sessionstorage-set hf_admin_token $token
playwright-cli --raw run-code --filename=tests/smoke.js | Out-File -Encoding utf8 evidence/smoke-results.json
node tests/api-smoke.js
playwright-cli --raw run-code --filename=tests/fallback-check.js | Out-File -Encoding utf8 evidence/fallback-check.json
playwright-cli --raw run-code --filename=tests/a11y-check.js | Out-File -Encoding utf8 evidence/a11y-check.json
playwright-cli --raw run-code --filename=tests/capture-evidence.js
playwright-cli console error
```

See `tests/playwright-cli-runbook.md` for the browser walkthrough and `README.md` for API details.
