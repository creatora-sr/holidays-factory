# Test Cases — Holidays Factory

**Version:** 1.3 (security hardening added) · **Date:** 2026-11-28
Traceability: each case maps to a requirement in `docs/requirements.md`.
Type: **A** = automated with `playwright-cli`, **M** = manual visual check.
Result column is filled from the live run recorded in `evidence/test-log.md`.

| ID | Type | Requirement | Scenario / steps | Expected result | Result |
| --- | --- | --- | --- | --- | --- |
| TC-01 | A | FR-01 | Open each of the five pages via `playwright-cli goto`; read title, URL and `document.documentElement.lang` | HTTP 200, unique descriptive `<title>`, `lang="en"` on each page | Pass |
| TC-02 | A | FR-01, FR-13 | On each page, inspect `#primaryNav` links and footer `mailto:`/`tel:` links | 5 nav links, exactly one with `aria-current="page"`; both contact links present | Pass |
| TC-03 | A | FR-02 | On Home, snapshot the hero and follow both hero CTAs | H1 "Go where the good stories are."; CTA URLs are `packages.html` and `destinations.html` | Pass |
| TC-04 | A | FR-03 | Fill `#quickDestination=Singapore`, `#quickMonth=December`, `#quickTravelers=3`, submit `#quickPlanForm` | URL contains `destination=Singapore&month=December&travelers=3`; `#filterDestination` = Singapore; `#plannerNote` mentions December and 3 | Pass |
| TC-05 | A | FR-04 | Open `destinations.html`, count `.dest-card`, read each link href and `Iconic:` line | Exactly 9 cards (4 international + 5 domestic), 9 links to `packages.html?destination=...`, every card has a description and iconic line | Pass |
| TC-06 | A | FR-05 | Open `packages.html`, count `#packageGrid .package-card` | 9 cards (one per requested destination), each with price, duration, rating, local image and `.details-btn` | Pass |
| TC-07 | A | FR-06 | Set `#filterDestination=Kashmir` | 1 visible card (Kashmir Paradise); `#packageCount` = "1 holiday found" | Pass |
| TC-08 | A | FR-06 | With destination = Singapore set `#filterBudget=under50` | 0 visible cards; `#noPackages` visible; count = "0 holidays found". Click `#resetFilters` → 9 cards again | Pass |
| TC-09 | A | FR-07 | Click chip "City breaks", then chip "Beach & islands" | City → 3 visible (Singapore, Malaysia, Dubai); Beach → 1 visible (Thailand); active class moves with the click | Pass |
| TC-10 | A | FR-08 | Click first `.details-btn`; read `#packageDialog`; click `#dialogClose`; repeat with backdrop click | Dialog opens with title "Singapore City Break", price "₹72,000 / person", iconic line and 5 inclusions; closes via button and backdrop | Pass |
| TC-11 | A | FR-09 | On Packages and Contact, click each `<details summary>` | Panels expand; all 4 + 3 summaries present and keyboard focusable | Pass |
| TC-12 | A | FR-10 | On Contact, submit `#enquiryForm` with all fields empty | 4 inline errors + consent error; `#formStatus` shows error class/message; no localStorage record written | Pass |
| TC-13 | A | FR-10 | Fill name, invalid email `abc`, destination, message, consent; submit | Email field invalid with message; status error; form not reset | Pass |
| TC-14 | A | FR-10, FR-17 | Fill valid name/email/destination/message and consent; submit | Success status with `#formStatus[data-source="api"]` and enquiry ID; form reset; matching record returned by `GET /api/enquiries?email=...` | Pass |
| TC-15 | A | FR-11, FR-18 | On each page, enter `bad-email` in `#newsletterEmail` and submit; then enter a fresh valid address and submit | First: inline error, no API record. Second: `#newsletterForm[data-source="api"]`, toast shown, form cleared, record returned by `GET /api/subscribers` | Pass |
| TC-16 | A | FR-12 | Resize to 390×844; click `#navToggle`; snapshot; click a nav link | Menu hidden initially, visible after toggle, `aria-expanded="true"`, closes on link click and navigates | Pass |
| TC-17 | M | FR-14 | Visual review Home stats/testimonials and About story/values | 3 stats on Home, 3 testimonials referencing the new destinations, story text and 3 value cards on About | Pass |
| TC-18 | A | FR-15 | Read `#year` text on all pages | Equals `new Date().getFullYear()` (2026) | Pass |
| TC-19 | A/M | NFR-01 | At 390, 820 and 1440 px, evaluate `document.documentElement.scrollWidth <= innerWidth` and screenshot | No horizontal overflow; layouts adapt (1 / 2 / 3 columns) | Pass |
| TC-20 | A/M | NFR-02 | Tab through menu, dialog, form; inspect labels and `aria-live` regions | All controls reachable by keyboard; labels present; focus visible; status regions announce | Pass |
| TC-21 | M | NFR-03 | Check network requests and load timing on Home | Only local HTML/CSS/JS and locally stored destination photos; no framework scripts | Pass |
| TC-22 | A | NFR-04 | Run `playwright-cli console error` after full flow | Zero JavaScript errors and zero failed same-origin requests | Pass |
| TC-23 | A | NFR-05 | Reload `destinations.html` and inspect every `.dest-card img` | 9 images, 9 fully loaded (`naturalWidth > 0`), all `src` starting with `assets/images/`, no overflow | Pass |
| TC-24 | A | NFR-06 | Start `node server/index.js`, request `/`, `/packages.html`, `/assets/css/style.css` | All return HTTP 200 with correct content types | Pass |
| TC-25 | A | FR-16, NFR-07 | `GET /api/health` | 200, `status: "healthy"`, DB filename and counts (destinations = 9, packages = 9) | Pass |
| TC-26 | A | FR-17 | `POST /api/enquiries` with a unique valid record, then `GET /api/enquiries?email=...` | 201 with numeric id; record present in SQLite with matching name/travelers | Pass |
| TC-27 | A | FR-17 | `POST /api/enquiries` with short name/invalid email/missing destination/short message | 400 with at least 3 field errors; nothing inserted | Pass |
| TC-28 | A | FR-18 | Post the same subscriber twice, then list subscribers | First 201, second 200 with `duplicate: true`; exactly one record for that email | Pass |
| TC-29 | A | FR-19, NFR-07 | `GET /api/destinations` after server restart | 9 seeded rows with `iconic` values; seeding is idempotent (no duplicates, old catalogue removed via `seed_version = 2`) | Pass |
| TC-30 | A | FR-19 | `GET /api/packages?destination=Singapore&type=city&maxPrice=80000` | 200 with exactly 1 matching Singapore city package under ₹80,000 | Pass |
| TC-31 | A/M | FR-20, FR-22 | Open `admin.html` at 1440px, enter the admin token from `data/admin-token.txt`; screenshot | Gate unlocks; live counts, enquiry and subscriber tables populate from API; refresh button works; no console errors | Pass |
| TC-32 | A | FR-21 | Simulate API outage with `playwright-cli route "http://127.0.0.1:4173/api/**" --status=503`, submit newsletter | Fallback saves to `localStorage.hf_subscribers` (`offline@example.com`) with device-only toast; route removed after check | Pass |
| TC-33 | A | NFR-07 | Restart `node server/index.js` and call `GET /api/health` | Previously saved records still present; WAL checkpoint on graceful shutdown | Pass |
| TC-34 | A | FR-22 | Call `GET /api/enquiries` without and with `X-Admin-Token`; open `admin.html` and enter the token | Without token → `401`; with token → `200`; admin gate unlocks and tables populate from API | Pass |
| TC-35 | A/M | FR-23, NFR-08 | Request `/data/holidays_factory.db` and `/server/index.js`; send oversized/invalid bodies; inspect response headers | Private paths → `404`; oversized body → `413`; invalid travelers rejected; CSP + `nosniff` headers present; rate limit returns `429` after 10 POSTs/10 min | Pass |

## Execution summary (2026-11-28)

- **35 / 35 cases passed** (24 front-end + 11 backend/security) in the live Playwright CLI + API runs.
- Browser smoke suite: **41 / 41 assertions passed** — `evidence/smoke-results.json`.
- Backend/database suite: **12 / 12 assertions passed** — `evidence/backend-results.json`.
- Local-image check: **passed** — `evidence/fallback-check.json`; a11y/keyboard: **passed** — `evidence/a11y-check.json`; offline fallback: **passed** — `evidence/offline-check.json`.
- Screenshots: `evidence/screenshots/` (14 files, desktop/tablet/mobile, interaction states and admin dashboard).

## Execution notes

- The automated checks use `playwright-cli` (see `tests/playwright-cli-runbook.md`). Refs are taken from `playwright-cli snapshot` output at runtime; stable IDs and CSS selectors are used in scripts.
- `localStorage` is cleared before form cases to keep results deterministic.
- Screenshots are written to `evidence/screenshots/`; command output summaries go to `evidence/test-log.md`.
- Evaluations and scoring are in `docs/evals.md`.
