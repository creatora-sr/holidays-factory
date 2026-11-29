# Playwright CLI Runbook — Holidays Factory

This is the exact browser-verification workflow used to produce `evidence/`. It uses the **`playwright-cli` skill** (globally installed `@playwright/cli`); no test runner or npm install is required.

## 0. Prerequisites

```powershell
cd "D:\atul tourism"
node server/index.js                   # terminal 1 — site + API + SQLite on 127.0.0.1:4173
playwright-cli open http://127.0.0.1:4173/   # terminal 2
```

Useful session controls: `playwright-cli snapshot`, `playwright-cli find "text"`, `playwright-cli resize 1440 900`, `playwright-cli console error`, `playwright-cli requests`, `playwright-cli close`.

## 1. Page-level checks (TC-01, TC-02, TC-18, TC-19)

```powershell
playwright-cli goto http://127.0.0.1:4173/index.html
playwright-cli --raw eval 'document.title'
playwright-cli snapshot --filename=evidence/home-snapshot.yml
playwright-cli goto http://127.0.0.1:4173/destinations.html
playwright-cli goto http://127.0.0.1:4173/packages.html
playwright-cli goto http://127.0.0.1:4173/about.html
playwright-cli goto http://127.0.0.1:4173/contact.html
```

`tests/smoke.js` performs these five checks with titles, `lang`, active nav links, contact links, footer year and overflow in one pass.

## 2. Quick planner (TC-04)

```powershell
playwright-cli goto http://127.0.0.1:4173/
playwright-cli select "#quickDestination" "Singapore"
playwright-cli select "#quickMonth" "December"
playwright-cli fill "#quickTravelers" "3"
playwright-cli click '#quickPlanForm button[type="submit"]'
playwright-cli --raw eval 'location.search'
```

Set the admin token once in the browser session so the smoke suite can verify private API reads:

```powershell
$token = (Get-Content 'data/admin-token.txt' -Raw).Trim()
playwright-cli sessionstorage-set hf_admin_token $token
```

Expected query: `?destination=Singapore&month=December&travelers=3`; target filter is preselected to Singapore.

## 3. Package filtering, dialog and FAQ (TC-06 to TC-11)

```powershell
playwright-cli goto http://127.0.0.1:4173/packages.html
playwright-cli select "#filterDestination" "Kashmir"
playwright-cli snapshot
playwright-cli select "#filterDestination" "Singapore"
playwright-cli select "#filterBudget" "under50"
playwright-cli --raw eval 'document.querySelector("#packageCount").textContent'
playwright-cli click "#resetFilters"
playwright-cli click '.chip[data-type="city"]'
playwright-cli click '.chip[data-type="beach"]'
playwright-cli click "#packageGrid .package-card:not([hidden]) .details-btn"
playwright-cli screenshot --filename=evidence/screenshots/package-dialog.png
playwright-cli click "#dialogClose"
```

## 4. Forms (TC-12 to TC-15)

```powershell
playwright-cli goto http://127.0.0.1:4173/contact.html
playwright-cli click '#enquiryForm button[type="submit"]'   # expect 5 inline errors
playwright-cli fill "#enquiryName" "Test Traveller"
playwright-cli fill "#enquiryEmail" "abc"                   # invalid email case
playwright-cli select "#enquiryDestination" "Singapore"
playwright-cli fill "#enquiryMessage" "Two adults in December"
playwright-cli check "#enquiryConsent"
playwright-cli click '#enquiryForm button[type="submit"]'
playwright-cli fill "#enquiryEmail" "test@example.com"
playwright-cli click '#enquiryForm button[type="submit"]'
playwright-cli screenshot --filename=evidence/screenshots/contact-success.png
playwright-cli goto http://127.0.0.1:4173/admin.html
$password = (Select-String -Path .env -Pattern '^ADMIN_PASSWORD=').Line.Split('=',2)[1]
playwright-cli fill "#adminUser" "admin"             # ADMIN_USERNAME from .env
playwright-cli fill "#adminPassword" $password       # ADMIN_PASSWORD from .env
playwright-cli click "#unlockAdmin"                  # see the saved row in SQLite
playwright-cli requests --static
```

## 5. Responsive and fallback checks (TC-16, TC-19, TC-23)

```powershell
playwright-cli resize 390 844
playwright-cli goto http://127.0.0.1:4173/
playwright-cli click "#navToggle"
playwright-cli screenshot --filename=evidence/screenshots/mobile-menu-open.png
playwright-cli resize 820 1180
playwright-cli goto http://127.0.0.1:4173/
playwright-cli screenshot --filename=evidence/screenshots/home-tablet.png
playwright-cli goto http://127.0.0.1:4173/destinations.html
playwright-cli --raw eval '[...document.querySelectorAll(".dest-card img")].filter(i => i.complete && i.naturalWidth > 0).length'
playwright-cli screenshot --filename=evidence/screenshots/destinations-local-images.png
```

## 6. Backend + database (separate zero-dependency script)

```powershell
node tests/api-smoke.js
# writes evidence/backend-results.json — 12 assertions:
# health, catalogue, filters, destinations, enquiry create/persist/validation,
# subscriber dedupe/persist, unknown route, admin token gate, private files blocked
playwright-cli goto http://127.0.0.1:4173/admin.html
playwright-cli screenshot --filename=evidence/screenshots/admin-dashboard.png
```

## 7. One-command regression suite

```powershell
playwright-cli --raw run-code --filename=tests/smoke.js | Out-File -Encoding utf8 evidence/smoke-results.json
playwright-cli --raw run-code --filename=tests/fallback-check.js | Out-File -Encoding utf8 evidence/fallback-check.json
playwright-cli --raw run-code --filename=tests/a11y-check.js | Out-File -Encoding utf8 evidence/a11y-check.json
playwright-cli --raw run-code --filename=tests/capture-evidence.js
playwright-cli console error
playwright-cli close
```

Latest results: **41/41** browser assertions, **12/12** API/database/security assertions, 9/9 local images loaded, accessibility/keyboard bundle and offline fallback passed; console clean on normal runs.

## Notes on selectors

- Stable IDs (`#quickPlanForm`, `#filterDestination`, `#enquiryForm`, `#dialogClose`) are used instead of snapshot refs where possible, so the runbook survives content edits.
- Use `playwright-cli snapshot` to discover refs when interacting with unfamiliar page states.
- Windows PowerShell: wrap JS in single quotes and keep URLs simple; for multi-parameter URLs use `playwright-cli --% goto "url?a=1&b=2"`.
