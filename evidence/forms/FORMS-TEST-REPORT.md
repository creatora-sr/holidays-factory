# Forms test report — contact/enquiry, newsletter, booking

**Date:** 2026-11-30
**Site:** Holidays Factory (`D:\atul tourism`), served by `node server/index.js` → `http://127.0.0.1:4173`
**Scope (user request, Hinglish):** *"contact/enquiry form, newsletter, booking — inme information fill krke check ki kaam karte hain ya nahi, kaam karne layak bana do, aur evidence collect kr lo."*
i.e. fill in the contact/enquiry form, newsletter, and booking form; verify whether they work; **make them work**; collect evidence.

---

## 1. TL;DR — result

| Form | Where | Endpoint | Before (pristine `HEAD`) | After (this fix) | Evidence |
|------|-------|----------|--------------------------|------------------|----------|
| Contact / enquiry | `contact.html#enquiryForm` | `POST /api/enquiries` | **Broken**: no request sent, nothing persisted; silently saved to browser `localStorage`, message "Saved on this device (offline mode)…" | **Working**: validated → `201` → saved in SQLite `enquiries`, success message `Enquiry #N`, admin read-back, offline fallback retained | `03-contact-success.png`, `02-contact-validation-errors.png`, `CONTACT-01..10`, `network.log` |
| Newsletter | `#newsletterForm` on every page (`contact.html`, `bookings.html`, `index.html`, …) | `POST /api/subscribers` | **Broken**: no request sent, nothing persisted; localStorage only | **Working**: validated → `201` → saved in SQLite `subscribers`, `duplicate` handling on repeat, toast, admin read-back, offline fallback retained | `04-newsletter-success.png`, `NEWS-01..06`, `network.log` |
| Booking | `bookings.html#bookingForm` | `POST /api/bookings` (new) | **Broken**: no JS handler at all → native browser **GET reload** `bookings.html?currency=…&tripType=…`, nothing saved anywhere | **Working**: `event.preventDefault()`, client+server validation, **new `bookings` table**, `201` → saved in SQLite, success `Booking request #N`, multi-city stops, admin read-back, offline fallback | `07-booking-success.png`, `08-booking-multicity-success.png`, `00-BOOKING-BEFORE-BROKEN.png`, `BOOK-01..17`, `network.log` |

**Automated results (this machine, fresh server):**

- `node tests/forms-check.js` → **36 / 36 PASS** (`forms-results.json`)
- `node tests/api-smoke.js` → **12 / 12 PASS** (`../backend-results.json`)
- `playwright-cli … tests/smoke.js` → **40 / 41 PASS**; only failure is pre-existing `TC-19-tablet` home-page tablet overflow, **reproduced on unmodified `HEAD`** and unrelated to forms. See §5.
- Offline (no backend) → all three forms still work via `localStorage` (`hf_enquiries` / `hf_subscribers` / `hf_bookings`) with explicit offline message. See §4.
- Console clean: 0 console errors, 0 page errors, 0 failed local requests.
- SQLite verified **independently** of the test harness (separate `node:sqlite` read of `data/holidays_factory.db`).

---

## 2. What was actually broken (root cause)

### 2a. Contact + newsletter silently never reached the server
`assets/js/main.js` → `apiPost()`. When **no** `window.HF_API_BASE`, no `window.HF_FORM_ENDPOINT`, no Supabase, it did:

```js
if (!tasks.length) throw new Error("No backend configured");
```

…**without ever trying the same origin**. But `server/index.js` serves the page *and* `/api/*` on the same origin, and `assets/js/config.js` leaves `HF_API_BASE=""`. Result: every submission threw, was caught, and fell back to `localStorage` ("offline mode"). No `POST`, no `201`, no row in SQLite. (The shipped `tests/smoke.js` `TC-14/TC-15` expecting `data-source="api"` could not pass on this build; `evidence/smoke-results-final.json` is stale from an older revision.)

### 2b. Booking form had no submission wiring at all
`bookings.html#bookingForm` (`type="submit"` "Book Now") + `assets/js/bookings.js`, which only toggled multi-city UI. **No `submit` listener, no `event.preventDefault()`, no backend.** Native HTML form submission → `GET bookings.html?currency=…&tripType=…&transport=…&departure=…&arrival=…&adults=…&children=…&seniors=…`, page reloads, **nothing saved**, and (because there was no contact info) there was no way to identify the requester. There was also no `/api/bookings` route in `server/index.js`, no `bookings` table, and no success/error status element.

### 2c. (found while testing, pre-existing, left as-is)
- `tests/smoke.js` `TC-02` hardcoded `nav === 6`, but pages have 5/6/8 nav links → **test bug**, fixed openly (see §5).
- `TC-19-tablet` home-page tablet overflow at 820px → **real pre-existing layout issue**, reproduced on pristine `HEAD`, not introduced here, out of scope for the forms task.
- `POST` rate limit `10 / 10 min / IP` across `/api/enquiries`, `/api/subscribers`, `/api/bookings`, `/api/admin/login`. Running several suites back-to-back from one IP returns `429`. Not a bug; note for testing. (My evidence was captured on a fresh server.)

---

## 3. The fix (code changes)

### `assets/js/main.js`
- **`apiPost()`** reworked:
  1. `window.HF_API_BASE` (if set) → backend (unchanged).
  2. **Same-origin fallback (new):** when page is `http(s)` and no `FORM_ENDPOINT`/Supabase/`API_BASE`, `POST` to `/api/*` **on this origin**. Structured API errors (e.g. `400` validation from our server) are surfaced; a missing same-origin backend (`404`/`405`, static hosting, network error) collapses to `"No backend configured"` so callers use offline `localStorage`. (Original `file://` and `Promise.allSettled` multi-provider logic preserved.)
- New shared `postToBackend()`.
- **Exposed** `window.HF.apiPost` and `window.HF.saveLocal` for standalone page scripts (`bookings.js`).
- Contact + newsletter behavior otherwise unchanged (same validation, same `data-source="api|local"`, same toasts, same offline fallback).

### `assets/js/bookings.js`
- Kept multi-city toggle + add-city; added `aria-label`.
- **New `submit` handler** on `#bookingForm`: `event.preventDefault()`; client-side validation (name ≥ 2, valid email) mirroring server; collects `name/email/phone`, `currency`, `tripType`, `transport`, `departure`, `arrival`, `adults`, `children`, `seniors`, and **multi-city `stops`** from the dynamic selects; `POST /api/bookings` via `window.HF.apiPost`; `form-status` success/error (`#bookingStatus`); **offline `localStorage` `hf_bookings` fallback**; disables button while sending; resets form. Reads `window.HF` at event time (script load order safe).

### `bookings.html`
- `novalidate` on `#bookingForm`.
- **Added contact fields** `bookingName` (required), `bookingEmail` (required, email), `bookingPhone` (optional) — a booking needs a requester.
- Added `<div class="form-status" id="bookingStatus" role="status" aria-live="polite">`.

### `server/index.js`
- **`bookings` table** (`id, name, email, phone, currency, trip_type, transport, departure, arrival, adults, children, seniors, stops(JSON), created_at`).
- **`POST /api/bookings`** (rate-limited; `validateBooking`): `currency ∈ INR/USD/EUR/GBP`, `tripType ∈ single/multi`, `transport ∈ flight/bus`, required `departure`/`arrival`, `adults 1–20`, `children 0–20`, `seniors 0–20`, `name ≥ 2`, valid `email`, `phone` optional, `stops` (array/comma string, ≤10) → `400 {ok:false,errors[]}` or `201 {ok:true,id}`. Stored in SQLite.
- **`GET /api/bookings`** admin read-back, `X-Admin-Token` gated (`401`).
- `/api/health` now also reports `counts.bookings`.
- Contact/newsletter endpoints, validation, rate limiting, admin gating untouched.

### `assets/js/admin.js` (same root cause; verified)
- Admin dashboard had the **same same-origin bug**: with `API_BASE=""`/no Supabase it showed **"Not configured"** + browser-local demo data and static-only login, never calling `/api/*`. Now `sameOriginApi` detection → `POST /api/admin/login` + `GET /api/health`,`/api/enquiries`,`/api/subscribers` on this origin; source label "Node backend". Verified: **48 enquiries / 44 subscribers / 9 packages** rendered from SQLite, no console errors, `09-admin-dashboard.png`. (Login uses `.env` `ADMIN_USERNAME`/`ADMIN_PASSWORD`, e.g. `holidaysfactory26@gmail.com` / `Holidays@2026#Factory`.) The admin token remains server-issued (`POST /api/admin/login` → `X-Admin-Token`; `data/admin-token.txt`).
- The **forms task itself did not require admin**; this is a fix for the same discovered defect so submitted enquiries/newsletter/bookings are visible.

### `tests/smoke.js` (test bug fix, opened here)
- `TC-02` no longer hardcodes `nav === 6`; asserts populated nav + one active link + mail/tel.

---

## 4. What "working" means here (all verified with a real browser + real backend + real SQLite)

**Contact / enquiry (`#enquiryForm`, contact.html)**
- Fields filled: name, email, phone, destination, month, travelers (1–20), message, **consent**.
- Empty submit → **5** inline errors (`name/email/destination/message/consent`), status error, **no API call**, nothing stored (`CONTACT-03/04`, screenshot `02`).
- Invalid email → blocked (`CONTACT-05`).
- Valid + consent → `POST /api/enquiries` → **`201`** → `form-status success`, `data-source="api"`, `Enquiry #N … saved in our system…`, toast, form reset (`CONTACT-06..08`, `03`).
- **Persisted**: row in `enquiries` (`CONTACT-09`) + `GET /api/enquiries?email=…` admin read-back (`CONTACT-10`) + independent SQLite read; `/api/health` `enquiries` count +1 (`META-03`).
- Server re-validates (`400` on name/email/destination/message/travelers; `429` rate-limited; admin `401`).

**Newsletter (`#newsletterForm`)**
- Invalid email → `#newsletterError`, no request (`NEWS-01`).
- Valid → `POST /api/subscribers` → **`201`**, `data-source="api"`, toast "You're on the list!…", reset (`NEWS-02`).
- **Persisted**: `subscribers` row (`NEWS-03`) + admin `GET /api/subscribers` (`NEWS-05`); `/api/health` count +1; independent SQLite read.
- **Duplicate** same email → `200 duplicate:true`, toast "You're already on the list!", still **1** row (`NEWS-04`; server `INSERT OR IGNORE`, email UNIQUE, lowercased).
- Works on **every** page incl. `bookings.html` (`NEWS-06`, `BOOK-05`).
- Server re-validates email `400`; `429` rate-limited; admin `401`.

**Booking (`#bookingForm`, bookings.html)**
- Fields filled: name, email, phone, currency, trip type, transport, departure, arrival, adults, children, seniors, **multi-city stops**.
- **No native reload** (`event.preventDefault`; URL unchanged; `BOOK-07`).
- Empty submit → inline `bookingNameError`/`bookingEmailError`, status error, **no API call** (`BOOK-06/08`); invalid email blocked (`BOOK-09`).
- Valid → `POST /api/bookings` → **`201`**, `form-status success`, `data-source="api"`, `Booking request #N…`, form reset (`BOOK-10/11`, `07`).
- **Persisted**: `bookings` row incl. `stops` JSON (`BOOK-12`, `BOOK-15`; independent SQLite read) + admin `GET /api/bookings` (`BOOK-13`); `/api/health` `bookings` +1 (`META-03`).
- **Multi-city**: `tripType=multi`, `+ Add city`, `trip_type='multi'`, `stops=["Dubai","Bangkok"]` (`BOOK-14/15`, `08`).
- Server re-validation `400` (`BOOK-16`); admin `401` (`BOOK-17`).

**Offline fallback (no backend; `/api/*` blocked)** — all three forms still succeed, saved to `localStorage`, explicit offline message, `data-source="local"`; contact `hf_enquiries`, newsletter `hf_subscribers`, booking `hf_bookings`. (Contact/newsletter retained existing behavior; booking matches it. `docs/github-pages.md` behavior preserved.)

**Cleanliness** — 0 console errors, 0 page errors, 0 failed local requests; `tests/fallback-check.js` passes; `tests/api-smoke.js` confirms private files blocked, admin token gate, unknown route 404.

---

## 5. Evidence artifacts (`evidence/forms/`)

**Machine-readable**
- `forms-results.json` — **36/36** assertion report + test data + DB before/after + console/page errors.
- `network.log` — captured `/api/*` POSTs → `201/200`.
- `smoke-after-fix.json` — full browser regression **40/41** (only pre-existing `TC-19-tablet`).
- `../backend-results.json` — API smoke **12/12** (`node tests/api-smoke.js`).
- `00-*` before/after pair on pristine `HEAD` vs fixed build.

**Screenshots**
- `00-BOOKING-BEFORE-BROKEN.png` — pristine: native reload `?currency=USD…`, nothing saved.
- `00-CONTACT-BEFORE-OFFLINE.png` — pristine: offline message, `data-source="local"`, no POST.
- `01-contact-page.png`, `02-contact-validation-errors.png`, `03-contact-success.png`, `04-newsletter-success.png`.
- `05-booking-page.png`, `06-booking-validation-errors.png`, `07-booking-success.png`, `08-booking-multicity-success.png`.
- `contact-filled-before-submit.png`.
- `09-admin-dashboard.png` — admin shows real SQLite data (48 enquiries / 44 subscribers / 9 packages, "Node backend").
- Existing `evidence/screenshots/contact-success.png`, `evidence/screenshots/dialog-bookings.png`, `evidence/screenshots/admin-dashboard.png`.

**Reproduce**
```powershell
cd "D:\atul tourism"
node server/index.js                 # site + API + SQLite on 127.0.0.1:4173
node tests/forms-check.js            # 36 checks + screenshots -> evidence/forms/forms-results.json
node tests/api-smoke.js              # 12 API/DB checks     -> evidence/backend-results.json
# optional full regression:
playwright-cli open http://127.0.0.1:4173/
playwright-cli sessionstorage-set hf_admin_token (Get-Content data/admin-token.txt -Raw).Trim()
playwright-cli --raw run-code --filename=tests/smoke.js
```
Submitted test data uses `*@example.com` `e2e.*` / `*Test*` addresses; rows are in `data/holidays_factory.db` (gitignored). Admin read-backs require `X-Admin-Token` from `data/admin-token.txt` (printed at server start; `.env ADMIN_TOKEN`).

**Admin dashboard:** `admin.html` + `GET /api/enquiries` / `GET /api/subscribers` / `GET /api/bookings` (X-Admin-Token) to see saved submissions.

---

## 6. Notes
- No real email/SMS is sent and no third-party payment is taken; "working" = validated submission **persisted** + confirmation + retrievable by admin (this site has no payment integration; booking is a *request*, consistent with the page's "A travel designer will confirm your booking and pricing" copy).
- `consent` is enforced **client-side** for enquiries (as in original); server still re-validates required fields. Booking name/email are now required (previously absent).
- `dist/` (untracked, not in git) was already absent/regenerable; all changes are in tracked sources. `data/*.db`, `data/admin-token.txt`, `.env` remain gitignored; no secrets added.
- Two **pre-existing** issues left untouched (not part of this task, reproduced on unmodified `HEAD`): `TC-19-tablet` home-page tablet overflow; stale evidence in `evidence/smoke-results-final.json`. The **`TC-02` `nav===6` test bug** was fixed (§3).
