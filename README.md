# Holidays Factory — Tourism Site + Backend + SQLite

A five-page tourism marketing site for **Holidays Factory** with a **real backend and database**. Front end is plain HTML/CSS/JS; backend is Node.js built-in `http` + `node:sqlite` (Node 24+). No npm dependencies, no build step.

## Quick start

```powershell
cd "D:\atul tourism"
node server/index.js
# Site:  http://127.0.0.1:4173/
# Admin: http://127.0.0.1:4173/admin.html
# API:   http://127.0.0.1:4173/api/health
```

The SQLite database is created automatically at `data/holidays_factory.db` and seeded with the nine requested destinations (4 international + 5 domestic) and nine matching packages. Changing the catalogue bumps `seed_version` in `server/index.js`, which clears and reseeds only the catalogue tables while keeping enquiries/subscribers.

`admin.html` now has a **username + password** login. Copy `.env.example` to `.env` (gitignored) and set `ADMIN_USERNAME` (default `admin`) and `ADMIN_PASSWORD`. Those credentials are exchanged for a per-run token at `POST /api/admin/login`; the token is printed at startup, written to `data/admin-token.txt` and stored in the browser session only. `ADMIN_TOKEN` and `PORT` can also be set in `.env`. Real environment variables override the file. If `ADMIN_PASSWORD` is left empty, the generated token also works as the password.

> `scripts/server.js` is kept as a tiny static-only fallback. Use `server/index.js` for the full experience (forms persist to the database).

## Opening poster / advertisement

Every public page shows an opening poster (splash advertisement) on the first visit of a browser session. Save the artwork as `assets/images/poster.jpg` — `poster.jpeg`, `poster.png` and `poster.webp` are also picked up automatically. Close it with the × button, `Esc`, or a click on the dark backdrop.

- `?poster=1` forces the poster to show again (handy while swapping artwork).
- `?poster=0` skips it.
- The poster shows a call-to-action button (`"View This Holiday &rarr;"`) linking to `packages.html`; override with `window.HF_POSTER = { src, alt, href, cta, ctaLabel, label }`.
- To use a different file, alt text or a click-through link, set `window.HF_POSTER` before `main.js` loads:
  ```html
  <script>window.HF_POSTER = { src: "assets/images/my-ad.jpg", alt: "Diwali offer", href: "packages.html" };</script>
  ```

## REST API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Status, DB filename and table counts |
| GET | `/api/destinations` | Seeded destination catalogue |
| GET | `/api/packages` | Seeded packages; filters: `destination`, `type`, `maxPrice`, `minDays` |
| POST | `/api/enquiries` | Validate + save an enquiry; returns numeric id |
| GET | `/api/enquiries` | **Admin token required** — list enquiries (optional `?email=` and `?limit=`) |
| POST | `/api/subscribers` | Validate + save email (UNIQUE/dedupe) |
| GET | `/api/subscribers` | **Admin token required** — list subscribers |

Send the token as `X-Admin-Token: <token>`. Public POST endpoints are rate-limited to 10 requests per 10 minutes per IP. Static serving is restricted to the public pages and `assets/` files — `data/`, `server/` and other private paths return 404.

Example:

```powershell
curl "http://127.0.0.1:4173/api/packages?destination=Singapore&type=city"
```

## What's in the box

| Path | Purpose |
| --- | --- |
| `index.html`, `destinations.html`, `packages.html`, `about.html`, `contact.html` | Public site |
| `admin.html` | Live SQLite-backed enquiries/subscribers dashboard |
| `game.html`, `assets/js/game.js`, `assets/css/game.css`, `assets/js/three.min.js` | **Flight Log** — Three.js flight game: fly from New Delhi to six overseas airports, with autopilot or manual controls; completed flights are saved to a browser flight log (localStorage). Linked from the "Play Flight Log" panel on the home page. |
| `assets/css/style.css` | Shared responsive design system |
| `assets/js/main.js` | Navigation, planner, filters, dialog, validated forms (API-first, offline fallback), opening poster |
| `assets/js/admin.js` | Admin dashboard data loading |
| `assets/images/logo.webp`, `assets/favicon.png` | Brand logo used in every header/footer and as the site icon |
| `assets/fonts/harlow-solid-italic.ttf` | Bundled Harlow Solid Italic display font used for headings, prices and stats |
| `assets/images/*.jpg` | Nine local, place-specific destination photos |
| `server/index.js` | Static server + REST API + SQLite schema/seed (versioned catalogue seed) |
| `data/holidays_factory.db` | SQLite database (auto-created) |
| `scripts/server.js` | Static-only fallback server |
| `scripts/download-images.js` | Re-downloads the nine Wikimedia Commons photos |
| `.gitignore` | Keeps the SQLite DB, WAL files and admin token out of Git |
| `docs/security.md` | API hardening summary and deployment guidance |
| `docs/github-pages.md` | GitHub Pages setup and static-only limitations |
| `docs/requirements.md` | Requirements incl. backend (v1.2) |
| `docs/test-cases.md` | 33 test cases with results |
| `docs/evals.md` | Evaluation report (now includes backend) |
| `tests/playwright-cli-runbook.md` | Exact browser automation commands |
| `tests/smoke.js`, `tests/fallback-check.js`, `tests/a11y-check.js`, `tests/capture-evidence.js` | `playwright-cli run-code` scripts |
| `tests/api-smoke.js` | Zero-dependency Node API/database test |
| `tests/game-smoke.js` | Playwright CLI checks for the Flight Log game (load, start, flying HUD, autopilot, log panel, console) |
| `evidence/` | Screenshots, machine results, logs, snapshots |

## Flight Log mini-game

Open `game.html` (or click **Play Flight Log** on the home page). Choose an overseas destination — Dubai, London, Singapore, Bangkok, Kuala Lumpur or Tokyo — and the plane takes off from New Delhi, climbs, cruises, approaches and lands. A successful landing is written to a flight log (browser `localStorage`) which can be viewed or cleared from the menu.

Autopilot is **on by default** — the game flies the whole route for you. To fly it yourself, press **C** (or use the Autopilot button) and use **W/S** for throttle, **A/D** or **←/→** or mouse movement to steer, **Q/E** or the mouse wheel to pitch, and **R** to restart the flight. Three.js is bundled locally in `assets/js/three.min.js` because the server's Content Security Policy only allows same-origin scripts.

## Verification

```powershell
playwright-cli open http://127.0.0.1:4173/
$token = (Get-Content 'data/admin-token.txt' -Raw).Trim()
playwright-cli sessionstorage-set hf_admin_token $token
playwright-cli --raw run-code --filename=tests/smoke.js | Out-File -Encoding utf8 evidence/smoke-results.json
node tests/api-smoke.js
playwright-cli --raw run-code --filename=tests/game-smoke.js
playwright-cli console error
```

Latest results: browser **41/41**, API/database **12/12**, fallback/a11y/offline checks all passed, console clean. See `docs/security.md` and `docs/github-pages.md` before any deployment.

## Notes

- Form submissions go to SQLite via the API. If the API is unreachable, they fall back to `localStorage` with an explicit offline message (`data-source="local"`).
- The admin dashboard requires a per-run token (`X-Admin-Token`) — see `docs/security.md`; still demo-grade, not production auth.
- GitHub Pages can host only the static front end; API calls fall back to `localStorage` there. Use the Node server for the full SQLite experience.
- Prices, phone number and address are illustrative demo content.
- Travel-mode hints: the home planner and package results show 🚌 **Bus** for Indian destinations (Manali & Kasol, Dharamshala & McLeodGanj, Shimla, Jibi Tungnath, Kashmir) and ✈️ **Flight** for international ones. An animated route strip shows the vehicle following a curved SVG path from New Delhi to the selected destination — the bus rolls along a winding road; the plane taxis, climbs with a growing contrail, cruises, then descends to land. The vehicle fades out before resetting, so a new selection never looks teleported.
- Photos are stored locally in `assets/images/` and verified to load; descriptions and iconic sights are written into every destination card and detail dialog.
- Designed for 1440×900, 820×1180 and 390×844.
