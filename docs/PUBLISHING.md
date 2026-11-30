# Publishing Holidays Factory — complete checklist

Everything below has been done/verified locally where possible; items marked **[MANUAL]** require your accounts/host and cannot be executed from this environment.

## What changed to make it publishable
- Forms engine `apiPost` (`assets/js/main.js`): ordered **Firebase Firestore . same-origin Node . Formspree**, first success, **no double-post**; real `400/429` surfaced; offline `localStorage`; `window.HF.apiPost/saveLocal` exposed.
- **Booking fixed**: `#bookingForm` `event.preventDefault()`, client+server validation, **`POST /api/bookings`**, contact fields, multi-city, `form-status`, `novalidate`, offline fallback; **`bookings` table** + admin read + `/api/health` count; **`firebase/firestore.rules` `bookings`** + Firebase Auth.
- **Same-origin backend** no longer shadowed; **CSP `connect-src`** allows Firebase/Firestore + API origin.
- **Admin coherent**: same-origin Node `/api/admin/login` first . Firebase Auth fallback; **no committed admin password** (`window.HF_ADMIN_PASSWORD=""`); `.env` gitignored; source label honest; cached render; the old "Sign in with your admin credentials…" hint removed; placeholder email.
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
- **Rotate** any secret that ever touched the repo (`hodlidays@2026#factory`, old `ADMIN_TOKEN`, Firebase key, etc.). Local `.env` `ADMIN_PASSWORD`/`ADMIN_TOKEN` were rotated; history still contains old values → rotate server-side.

## 2) Secrets / environment  **[MANUAL]**
Set on your host (NOT in repo):
- `ADMIN_USERNAME` (`holidaysfactory26@gmail.com`), `ADMIN_PASSWORD`, `ADMIN_TOKEN`, `HOST`, `PORT`, `ALLOWED_ORIGINS`, `HF_API_BASE`.
- `.env.example` → copy to `.env`. Frontend `window.HF_API_BASE=<api origin>`; **`window.HF_ADMIN_PASSWORD` stays empty**.
- Firebase `HF_FIREBASE_PROJECT_ID` + `HF_FIREBASE_API_KEY` (web key NOT secret); **Firestore rules + Firebase Auth** are the protection. **NO Supabase.**

## 3) Choose ONE backend per deployment
**A. Firebase (holidays-factory):** Firestore + Firebase Auth; deploy `firebase/firestore.rules`. **B. Node (also fully verified):** `node server/index.js`, Node ≥24, SQLite, `/api/*`, `.env`. See `docs/github-pages.md`. 


## 4) Firebase  **[MANUAL]** (needs Firebase console once)
- `firebase use holidays-factory && firebase deploy --only firestore:rules`.
- Authentication → Email/Password enable + add admin user (not committed).
- Firebase web `apiKey` is NOT secret; **Firestore rules + Auth** protect data.

## 5) GitHub Pages  **[MANUAL]**
- Pages → deploy branch `main` root `/`; `.nojekyll`.
- Static + Firebase path OR Pages frontend + separate Node API (`HF_API_BASE`, `ALLOWED_ORIGINS`, CSP).
- `admin.html` noindexed.

## 6) CSP + origins
`connect-src 'self' <*.googleapis.com> <*.firebaseapp.com> <API>`; `script-src 'self'`; no inline scripts. On Pages no CSP. 

## 7) Final smoke on the LIVE URL
`BASE_URL=https://your-domain node tests/api-smoke.js`, `BASE_URL=… node tests/forms-check.js` (adjust paths/token), `playwright-cli … tests/smoke.js`, verify `/api/health`, no console errors, `mailto:holidaysfactory26@gmail.com`, admin login + data, forms persisted, no offline fallback when backend reachable.

---

### What still cannot be completed from THIS sandbox (honest)
- **A real public deployment** — no public Node host / domain / GitHub Pages toggle applied, Firebase Auth needs a one-time console enable + admin user, no secret **rotation** on your accounts. Steps above are ready; **[MANUAL]** items need you. 
- I did **not** fabricate a live public URL or claim live-form verification; local verification + artifacts are in `evidence/forms/`.
