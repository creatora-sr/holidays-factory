# GitHub Pages Deployment — Holidays Factory

## What Pages will host

GitHub Pages serves the **static front end only**:

- `index.html`, `destinations.html`, `packages.html`, `about.html`, `contact.html`
- `assets/css/style.css`, `assets/js/main.js`, all nine local photos, logo/favicon and the bundled Harlow Solid Italic font

It does **not** run `server/index.js`, so `/api/*` is not available on a Pages URL.

## What still works on Pages

- Navigation, responsive layouts, quick planner, package filters, chips and dialog.
- Newsletter and enquiry forms validate locally and fall back to `localStorage` with an explicit *“Saved on this device (offline mode)”* message when the API returns `404` or is unreachable.
- All copy and destination imagery.

## What will not work on Pages

- SQLite persistence, the admin dashboard and `GET /api/health`.
- Cross-device form sync — records stay in the visitor's browser.

For the full experience run locally:

```powershell
node server/index.js
# http://127.0.0.1:4173/
```

## Publishing steps (after the PR is merged)

1. Repository → **Settings** → **Pages**.
2. **Build and deployment** → Source: **Deploy from a branch**.
3. Branch: `main`, folder: `/ (root)` → **Save**.
4. Optional: add an empty `.nojekyll` file at the repository root so all files are copied verbatim.
5. Pages URL: `https://creatora-sr.github.io/holidays-factory/`

## Privacy note

`admin.html` is included in the repository but is useless without the backend. It is noindexed and prompts for a token. If you prefer, delete it from the Pages deployment only (keep it locally) by adding `admin.html` to a `.pagesignore`-style workflow — not required for this demo.
