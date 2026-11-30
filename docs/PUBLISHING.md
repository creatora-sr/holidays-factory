# Publishing Holidays Factory — complete checklist

Everything below has been done/verified locally where possible; items marked **[MANUAL]** require your accounts/host and cannot be executed from this environment.

## What changed to make it publishable
- Forms engine `apiPost` (`assets/js/main.js`): ordered **same-origin Node → Formspree → Supabase**, first success, **no double-post**; real `400/429` surfaced; offline `localStorage`; `window.HF.apiPost/saveLocal` exposed.
- **Booking fixed**: `#bookingForm` `event.preventDefault()`, client+server validation, **`POST /api/bookings`**, contact fields, multi-city, `form-status`, `novalidate`, offline fallback; **`bookings` table** + admin read + `/api/health` count; **`supabase/setup.sql` `bookings`** + RLS.
- **Same-origin backend** no longer shadowed by Supabase; **CSP `connect-src`** allows Supabase + API origin.
- **Admin coherent**: same-origin Node `/api/admin/login` first → Supabase fallback; **no committed admin password** (`window.HF_ADMIN_PASSWORD=""`); `.env` gitignored; source label honest; cached render; the old "Sign in with your admin credentials…" hint removed; placeholder email.
- **Email everywhere**: `holidaysfactory26@gmail.com` (mailto + displayed) on all pages; admin email; `.env`/`.env.example`.
- **Stale `TC-02 nav===6` test fixed**; `docs` refreshed.

## Verification already collected (`evidence/forms/`)
`forms-results.json` **36/36**; `evidence/backend-results.json` **12/12**; `smoke-after-fix.json`; `network.log`; screenshots; `FORMS-TEST-REPORT.md`. Re-run:
```powershell
node server/index.js
node tests/forms-check.js      # 36
node tests/api-smoke.js        # 12
```

## 1) Source control  **[MANUAL]**
```powershell
cd "D:\atul tourism"
git add -A
git commit -m "Forms working + publish prep: contact/enquiry, newsletter, booking, admin, email, docs"
git push origin main
```
- `.env`, `data/*.db`, `data/admin-token.txt`, `node_modules`, `dist`, scratch are gitignored. **Do not commit secrets.**
- **Pushing `.github/workflows/pages.yml` requires a GitHub token with `workflow` scope.** Current `gh` token has `gist, read:org, repo`. Run `gh auth refresh -h github.com -s workflow` then push. (Code push itself works with `repo`.) `pages.yml` builds a **clean `dist`** (only public site + assets + `.nojekyll`, no `server/`, `.env`, `data`, `evidence`) — safer than enabling Pages from a raw branch root.
- **Rotate** any secret that ever touched the repo (`hodlidays@2026#factory`, old `ADMIN_TOKEN`, Supabase key, etc.). Local `.env` `ADMIN_PASSWORD`/`ADMIN_TOKEN` were rotated; history still contains old values → rotate server-side.

## 2) Secrets / environment  **[MANUAL]**
Set on your host (NOT in repo):
- `ADMIN_USERNAME` (`holidaysfactory26@gmail.com`), `ADMIN_PASSWORD`, `ADMIN_TOKEN`, `HOST`, `PORT`, `ALLOWED_ORIGINS`, `HF_API_BASE`.
- `.env.example` → copy to `.env`. Frontend `window.HF_API_BASE=<api origin>`; **`window.HF_ADMIN_PASSWORD` stays empty**.
- Supabase `HF_SUPABASE_URL` + `sb_publishable…` anon key are "publishable"; **RLS is the protection**; can't be rotated from here. Use a **service-role key only server-side** for admin reads.

## 3) Choose ONE backend per deployment
**A. Node (recommended; verified):** `node server/index.js`, Node ≥24, persistent disk; `.env`; `/api/enquiries`,`/api/subscribers`,`/api/bookings`,`/api/admin/login`,`/api/health`; CSP `connect-src`. Frontend `HF_API_BASE`.
**B. Static + Supabase:** `docs/github-pages.md`. 

## 4) Supabase  **[MANUAL]** (can't run SQL here — no service-role/DB creds)
- Run `supabase/setup.sql` in Supabase SQL Editor (**creates `bookings` now**); verify RLS + `anon` grants.
- Verify `bookings` insert: `curl -X POST <SUPABASE_URL>/rest/v1/bookings -H apikey:… -d '{}'`.
- Consider removing `public read` policies for `enquiries/subscribers/bookings`; read admin via service role.

## 5) GitHub Pages  **[MANUAL]**
- Pages → deploy branch `main` root `/`; `.nojekyll`.
- Static + Supabase path OR Pages frontend + separate Node API (`HF_API_BASE`, `ALLOWED_ORIGINS`, CSP).
- `admin.html` noindexed.

## 6) CSP + origins
`connect-src 'self' <Supabase> <API>`; `script-src 'self'`; no inline scripts. On Pages no CSP. 

## 7) Final smoke on the LIVE URL
`BASE_URL=https://your-domain node tests/api-smoke.js`, `BASE_URL=… node tests/forms-check.js` (adjust paths/token), `playwright-cli … tests/smoke.js`, verify `/api/health`, no console errors, `mailto:holidaysfactory26@gmail.com`, admin login + data, forms persisted, no offline fallback when backend reachable.

---

### What still cannot be completed from THIS sandbox (honest)
- **A real public deployment** — no public Node host / domain / GitHub Pages toggle applied, no Supabase **service-role** to run `setup.sql` live, no secret **rotation** on your accounts. Steps above are ready; **[MANUAL]** items need you. 
- I did **not** fabricate a live public URL or claim live-form verification; local verification + artifacts are in `evidence/forms/`.
