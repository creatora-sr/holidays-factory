# Security & API Hardening — Holidays Factory

**Status:** applied before the GitHub publication (2026-11-28). This is demo-grade hardening, not a substitute for production auth, TLS, WAF or secrets management.

## What was fixed

| Area | Before | After |
| --- | --- | --- |
| Private reads | `GET /api/enquiries` and `GET /api/subscribers` were public | Require `X-Admin-Token`; unauthenticated requests get `401` |
| Admin page | Open to anyone | Token gate in `admin.html`; token kept in `sessionStorage` only |
| Admin token | Did not exist | Random 36-hex token generated per server start, printed to console and written to `data/admin-token.txt` (`0600`, gitignored). `ADMIN_TOKEN` env overrides it |
| Static files | Any file under the project root could be downloaded (including `data/*.db`, `server/index.js`, `docs/`) | Strict allowlist: five public pages, `admin.html`, `favicon.ico` and `assets/{css,js,svg,png,jpg,jpeg,webp,ico,ttf,woff,woff2}` only. Everything else returns `404` |
| CORS | `Access-Control-Allow-Origin: *` | Restricted to same-origin/localhost origins; no wildcard |
| Write abuse | No limit | 10 POST requests per 10 minutes per IP for enquiries/subscribers, otherwise `429` |
| Body handling | Oversized body destroyed the socket | Capped at 1 MB with a clean `413`; no socket teardown |
| Validation | `travelers: "abc"` silently became `2` | Strict numeric validation (integer 1–20); field length caps |
| Headers | Basic JSON headers | `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` and HTML CSP (`default-src 'self'`, no inline scripts, no external origins) |
| Errors | Internal messages leaked | Generic `500 Internal server error` |

## Verified

- `tests/api-smoke.js` — **12/12**, including:
  - API-11: unauthenticated `GET /api/enquiries` → `401`; with token → `200`
  - API-12: `/data/holidays_factory.db` and `/server/index.js` → `404`
- `tests/smoke.js` — **41/41** with token-aware persistence checks.
- `playwright-cli console error` — zero errors.

## Deployment notes

1. Never commit `data/*.db`, WAL files or `data/admin-token.txt` (already in `.gitignore`).
2. Keep real secrets in `.env` (gitignored) or the process environment; `.env.example` is the committed template and contains no values. Real environment variables override `.env`.
3. The admin login uses `ADMIN_USERNAME` + `ADMIN_PASSWORD` from `.env`; the login endpoint returns the short-lived `ADMIN_TOKEN` used by the private API reads.
4. Set a strong `ADMIN_TOKEN` before exposing the Node server; the generated token is only a local demo convenience.
5. Put TLS in front of the server (reverse proxy) if used outside localhost.
6. GitHub Pages serves static files only — the API is unavailable there, so forms use the documented `localStorage` fallback. Do not publish `admin.html` on Pages expecting it to work.
7. The contact phone/email and prices are demo placeholders.

## Remaining limitations

- The token is a single shared demo secret, not per-user accounts/RBAC.
- Rate limiting is in-memory and per-process; it resets on restart and is not shared across instances.
- There is no CAPTCHA, email verification or spam filtering.
