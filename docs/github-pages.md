# GitHub Pages Deployment — Holidays Factory

GitHub Pages serves the **static front end only**: all `.html`, `assets/**`, `.nojekyll`. It does **not** run `server/index.js`, so there is **no same-origin `/api/*`** on a Pages URL.

## Two ways to publish

### A) Static site + Supabase backend (works on Pages)

1. **Create Supabase tables/RLS:** run `supabase/setup.sql` in your Supabase SQL Editor. It creates `enquiries`, `subscribers`, **and `bookings`**, grants `anon` insert/select, enables Row Level Security + public policies. **(If your project predates the `bookings` change, re-run `supabase/setup.sql`.)** Consider removing the `public read …` policies and reading admin data via a service-role server instead.
2. **Set frontend config** in `assets/js/config.js`: `HF_SUPABASE_URL`, `HF_SUPABASE_ANON_KEY` (publishable anon key; RLS protects data). **No admin password is committed** (`window.HF_ADMIN_PASSWORD=""`).
3. **Pages:** repo **Settings → Pages → Deploy from a branch → `main` / root `/`**; `.nojekyll` already present. Pages URL e.g. `https://creatora-sr.github.io/holidays-factory/`.
4. **Forms** (`apiPost`, ordered, first success, no double-post): same-origin Node (absent on Pages → skipped) → `HF_FORM_ENDPOINT` (Formspree) → **Supabase**; offline `localStorage` fallback (`hf_enquiries`/`hf_subscribers`/`hf_bookings`).
   - Contact/enquiry → Supabase `enquiries`; newsletter → `subscribers`; **booking → `bookings`** (table from `setup.sql`). 
   - **No CSP is added by Pages**, so Supabase `connect-src` isn't blocked. (If you serve via the Node backend, it adds `connect-src` incl. Supabase.)
5. **Admin:** `admin.html` reads Supabase. Login uses `POST /api/admin/login` when a Node backend exists; otherwise a **static fallback only if a deployment explicitly sets `window.HF_ADMIN_EMAIL` + `window.HF_ADMIN_PASSWORD`** (not committed). **For real admin security use the Node backend (`/api/admin/login` + `X-Admin-Token`).** `admin.html` is noindexed.

### B) Node backend (fully verified here; best for admin + no Supabase)

Host `node server/index.js` (**Node ≥24**, `node:sqlite`, persistent disk). Serve frontend + `/api/*`. See **`docs/PUBLISHING.md`**. On Node you don't need Supabase; set `HF_API_BASE` to your API origin. **This path was verified end-to-end: contact/enquiry + newsletter + booking → SQLite, admin → Node, 36/36 + 12/12.** 

## What works on Pages (static)

- Navigation, responsive layouts, quick planner, package filters/chips/dialog, FAQ.
- Newsletter + enquiry + **booking** validate locally; with Supabase configured they persist; otherwise offline `localStorage` fallback with explicit device-only message.
- All copy + local images; email `holidaysfactory26@gmail.com`.

## What needs a backend

- **Node-only:** SQLite persistence (`node server/index.js`), `/api/admin/login`, `X-Admin-Token`, `GET /api/*`, `/api/health`. 
- **Supabase path** needs `supabase/setup.sql` applied + RLS; admin reads need Supabase policies (or service-role server).

## CSP note
Node backend sends `default-src 'self'; script-src 'self'; connect-src 'self' <Supabase origin> …`. If forms use a separate API origin (`HF_API_BASE`) or Formspree/Supabase on the Node server, ensure `connect-src` allows it. Pages adds no CSP.
