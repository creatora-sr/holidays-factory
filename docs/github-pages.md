# GitHub Pages / Firebase Deployment — Holidays Factory

## Backend = Firebase (no Supabase)

The forms backend is **Firebase Firestore** (project `holidays-factory`), login is **Firebase Authentication**. There is **no Supabase**. Nothing in this app posts to Supabase.

- Forms (`assets/js/main.js apiPost`, ordered, first success, no double-post): **Firebase Firestore first** (`window.HF_FIREBASE_PROJECT_ID` + `HF_FIREBASE_API_KEY`), then **same-origin Node** (`node server/index.js`, used when Firebase not configured), then **Formspree** `HF_FORM_ENDPOINT`; **offline `localStorage`** fallback (`hf_enquiries`/`hf_subscribers`/`hf_bookings`).
- Contact/enquiry → Firestore `enquiries`; newsletter → `subscribers`; **booking → `bookings`**.
- **Firebase web `apiKey` is NOT secret.** Security = **Firestore security rules** (`firebase/firestore.rules`) + **Firebase Auth**.
- `admin.html` → **Firebase Auth `accounts:signInWithPassword`** + Firestore reads (`request.auth`); `X-Admin-Token` when using the Node backend.

## Apply Firestore rules (nothing deleted)
```powershell
firebase use holidays-factory
firebase deploy --only firestore:rules      # firebase/firestore.rules (create-only forms + admin read)
```
Rules `create` public forms; **read/update/delete require `request.auth`**; no `drop`/`delete` in the rules.

## Firebase Auth (one-time, in Firebase console — can't be fully scripted)
1. **Authentication → Get started → Sign-in method → Email/Password → Enable.**
2. **Add admin user** `holidaysfactory26@gmail.com` + a **strong password you keep** (not committed). 
3. (Optional) custom claim / `admins/{uid}` for stricter admin in rules.
4. CSP `connect-src` allows `*.googleapis.com` + `*.firebaseapp.com` (Node backend adds these; static Pages has no CSP).

## Publishing (GitHub Pages or Firebase Hosting)

### GitHub Pages (static + Firebase backend)
Repo **Settings → Pages** → branch `main` root `/`; `.nojekyll`. The repo's `.github/workflows/pages.yml` builds a **clean `dist`**. Or my verified **`gh-pages`** branch (clean site only).
- Frontend `assets/js/config.js`: `HF_FIREBASE_PROJECT_ID=holidays-factory`, `HF_FIREBASE_API_KEY=…`, `HF_FIREBASE_AUTH_DOMAIN`. **No secret committed.** 
- **No `HF_API_BASE`** needed for Firebase-only. 

### Firebase Hosting (static + Firebase backend)
```powershell
firebase use holidays-factory
firebase deploy --only hosting,firestore:rules
```
`firebase.json` `hosting.public="."` + `ignore` (no secrets/evidence). Site + Firestore + Firebase Auth same project.

### OR Node backend (also fully verified)
`node server/index.js` (Node ≥24, SQLite, `/api/*`, `/api/admin/login`, `X-Admin-Token`) + `HF_API_BASE`. **Works without Firebase.** `docs/PUBLISHING.md`.

## Nothing deleted
Publishing + rules are additive; **no `drop table`, `delete`, `truncate`, `rm`, history rewrite, force-push.**
