# Evaluation Report — Holidays Factory (v1.3: nine destinations + backend + hardened APIs)

**Date:** 2026-11-28 · **Method:** automated `playwright-cli` assertions, zero-dependency API tests, DOM inspection, screenshots at three viewports, requirements traceability audit.

## 1. Scorecard

| # | Criterion | Weight | Score | Evidence | Rationale |
| --- | --- | ---: | ---: | --- | --- |
| 1 | Requirements coverage | 22 | 22 | `docs/requirements.md` ↔ `docs/test-cases.md` | 23 functional + 8 non-functional requirements, all traced; 35/35 cases pass. |
| 2 | Functional correctness (UI) | 18 | 18 | `evidence/smoke-results.json` (41/41) | Planner, filters, chips, dialog, FAQ, validation, mobile menu and responsive layout all pass for the new catalogue. |
| 3 | Visual design & content | 12 | 12 | `evidence/screenshots/home-desktop.png`, `packages-desktop.png` | Coherent navy/teal/coral identity, original hero art, specific copy; only the nine requested places appear, each with a local photo, description and iconic-sights line. |
| 4 | Responsiveness | 13 | 13 | `home-mobile.png`, `home-tablet.png`, `packages-mobile.png`; TC-19 | No overflow at 390 / 820 / 1440 px; grids reflow correctly. |
| 5 | Accessibility basics | 9 | 8 | `evidence/a11y-check.json` | Labels, `aria-current`, `aria-expanded`, live regions, keyboard menu/dialog all verified. One point off: no axe/Lighthouse audit. |
| 6 | Evidence & reproducibility | 10 | 10 | `evidence/`, `tests/playwright-cli-runbook.md` | Machine-readable results (browser + API), screenshots, snapshots, network log, one-command scripts. |
| 7 | Code maintainability | 4 | 3 | `assets/js/*`, `server/index.js`, `styles.css` | Zero dependencies, centralised logic, prepared statements and a versioned catalogue seed. One point off: shared header/footer duplicated across static pages. |
| 8 | Backend & database | 12 | 12 | `evidence/backend-results.json` (12/12), `admin-dashboard.png`, `docs/security.md` | SQLite auto-created + seeded, REST CRUD/validation/dedupe/filters pass, admin token gate works, private files blocked, rate limiting + CSP applied, offline fallback tested. |
| | **Total** | **100** | **98** | | **Excellent — demo-ready with a hardened data layer and client-approved catalogue.** |

## 2. Evaluation layers

### 2.1 Objective checks
- Browser: 41 assertions (`tests/smoke.js`), local-image probe (9 images loaded), a11y/keyboard bundle, offline fallback probe.
- Backend: 12 assertions (`tests/api-smoke.js`) covering health, 9-row catalogues with `iconic` values, filters, enquiry insert/persistence/validation, subscriber dedupe/persistence, 404 handling, admin token gate and private-file blocking.
- Result: **all passed**; console clean on normal runs; all same-origin requests 200.

### 2.2 Functional walkthrough
- Home → planner → pre-filtered packages ✔
- Destination card → deep-linked package filter (URL-encoded names handled) ✔
- Filters → empty state → reset → chips → detail dialog with iconic line ✔
- Contact form → invalid/valid → enquiry saved to SQLite with visible ID ✔
- Newsletter → invalid rejected → valid stored once in SQLite ✔
- API outage simulated → `localStorage` fallback with offline message ✔
- Admin dashboard → token gate → live counts + tables from API ✔
- Mobile hamburger and keyboard operation ✔

### 2.3 Visual review
- Consistent identity across all six public pages plus admin.
- Interaction states captured: filtered grid, dialog, submitted form, open menu, admin dashboard.
- All destination imagery is local and depicts the named place (Singapore skyline, Petronas Towers, Burj Khalifa, Wat Arun, Manali valley, Namgyal Monastery, Shimla hills, Tungnath temple, Dal Lake).

## 3. Known limitations

1. No payments/bookings — backend is a lead-capture demo store.
2. Admin dashboard uses a single shared per-run token (demo-grade); do not treat it as production authentication.
3. Demo prices, phone number and address are placeholders.
4. Accessibility checked structurally, not with an automated axe/Lighthouse audit.
5. Static pages duplicate shared markup; a component-based migration would remove it.
6. Destination photos are third-party (Wikimedia Commons); check attribution before commercial reuse.

## 4. Recommended next steps

1. Replace the shared demo token with real user accounts/RBAC before any public deployment.
2. Add `axe-core` audit and Lighthouse run to the CLI evidence pack.
3. Review Wikimedia Commons licences/attribution for the nine photos before commercial launch.
4. Add email notification when an enquiry is saved (e.g. webhook/serverless function).
5. Migrate static markup to a component build if the site grows.

## 5. Eval artifacts index

| Artifact | Path |
| --- | --- |
| Requirements / test cases | `docs/requirements.md`, `docs/test-cases.md` |
| CLI workflow / scripts | `tests/playwright-cli-runbook.md`, `tests/smoke.js`, `tests/fallback-check.js`, `tests/a11y-check.js`, `tests/capture-evidence.js` |
| Security / deployment | `docs/security.md`, `docs/github-pages.md`, `.gitignore`, `.nojekyll` |
| API test | `tests/api-smoke.js` |
| Machine results | `evidence/smoke-results.json`, `evidence/backend-results.json`, `evidence/fallback-check.json`, `evidence/a11y-check.json`, `evidence/offline-check.json` |
| Logs / snapshots | `evidence/test-log.md`, `evidence/home-snapshot.yml`, `evidence/requests.txt` |
| Screenshots | `evidence/screenshots/*.png` |
| Database | `data/holidays_factory.db` |
