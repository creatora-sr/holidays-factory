# Requirements — Holidays Factory Tourism Marketing Site

**Version:** 1.3 (nine destinations + backend + database + API hardening) · **Date:** 2026-11-28 · **Status:** Approved for build
**Owner:** Holidays Factory (demo engagement) · **Deliverable root:** `D:\atul tourism`

---

## 1. Summary

Build a public-facing tourism marketing website for the fictional brand **Holidays Factory**. The site must present destinations and holiday packages, capture enquiries, and give visitors enough trust signals (pricing clarity, ratings, testimonials, contact options) to get in touch. It is an informational/lead-generation site — not a booking engine.

## 2. Business goals

| ID | Goal | Measure |
| --- | --- | --- |
| BG-01 | Generate qualified holiday enquiries | Enquiry form submits successfully on desktop and mobile |
| BG-02 | Help visitors self-serve trip ideas | Planner and package filters route visitors to relevant packages |
| BG-03 | Establish trust in a new brand | Testimonials, stats, transparent inclusions, reachable contact details on every page |
| BG-04 | Grow a returning audience | Newsletter sign-up available in the footer of every page |

## 3. Users / personas

- **Leisure planner (primary):** compares 2–4 trips, cares about price, duration, inclusions.
- **Last-minute traveller:** wants a short weekend option and a fast enquiry.
- **Mobile browser:** checks the site on a phone, expects a usable menu and forms.

## 4. Scope

### In scope
Five static pages: Home, Destinations, Packages, About, Contact. Catalogue limited to exactly nine destinations requested by the client — International: Singapore, Malaysia, Dubai, Thailand; Domestic: Manali & Kasol, Dharamshala & McLeodGanj, Shimla, Jibi Tungnath, Kashmir. Each destination has a place-specific local image, a short description and a list of iconic sights/experiences. Shared responsive header/footer, newsletter, client-side validation, package filtering, detail dialog, FAQ, Playwright CLI evidence and evaluation artefacts.

### Out of scope
Payments, real bookings, user accounts/CMS, multilingual content, live availability APIs, production-grade auth for the demo admin.

### Added in v1.1 (backend + database)
Node.js HTTP API backed by SQLite (`data/holidays_factory.db`), REST endpoints for enquiries, subscribers, package/destination catalogues, a live admin dashboard, and client forms that persist through the API with an offline `localStorage` fallback.

### Added in v1.2 / v1.3 (catalogue + hardening)
Exactly nine client-approved destinations with local place-specific photos, descriptions and iconic sights; versioned catalogue seed. Private read APIs are token-gated, static files are allowlisted, write APIs are rate-limited, and security headers/CSP are applied before GitHub publication (see `docs/security.md`).

## 5. Functional requirements

| ID | Requirement | Acceptance criteria | Test IDs |
| --- | --- | --- | --- |
| FR-01 | Five pages must exist and be interlinked; active nav item marked with `aria-current="page"` | All five URLs load (HTTP 200) with unique titles; every header link resolves; exactly one active nav link per page | TC-01, TC-02 |
| FR-02 | Home hero with clear value proposition and primary CTAs | H1 visible; CTA links lead to `packages.html` and `destinations.html` | TC-03 |
| FR-03 | Quick trip planner | Destination/month/travelers submitted → navigates to `packages.html` with query parameters; destination preselected on target page; planning note shows month/travelers | TC-04 |
| FR-04 | Destinations catalogue | Exactly nine destination cards (4 international + 5 domestic), each with a relevant local image, description, `Iconic:` line and a link to packages with a `destination` query value | TC-05 |
| FR-05 | Package catalogue | Exactly nine packages (one per destination) rendered with title, price, duration, rating, local image and Details action | TC-06 |
| FR-06 | Filtering by destination, duration and budget | Selecting a filter hides non-matching cards, updates live count, and shows an empty state when zero matches; reset restores all nine | TC-07, TC-08 |
| FR-07 | Style chips (All trips, City breaks, Beach & islands, Mountains, Culture) | One chip active at a time; cards filtered by `data-type` (3 city, 1 beach, 4 mountain, 1 heritage); combines with other filters | TC-09 |
| FR-08 | Package detail dialog | Details opens a native dialog with correct title/price/inclusions; close button and backdrop close it | TC-10 |
| FR-09 | FAQ accordion | Each `<details>` expands/collapses; four items on Packages, three on Contact | TC-11 |
| FR-10 | Enquiry form validation | Name, email, destination, message and consent required; invalid email rejected; inline errors + status shown; valid submit shows success, clears form, stores record in `localStorage.hf_enquiries` | TC-12, TC-13, TC-14 |
| FR-11 | Newsletter sign-up on every page | Invalid email shows inline error; valid email shows toast and stores in `localStorage.hf_subscribers` | TC-15 |
| FR-12 | Mobile navigation | Below 720px, hamburger toggles menu and `aria-expanded`; selecting a link closes menu | TC-16 |
| FR-13 | Contact information | Email (`mailto:`) and phone (`tel:`) links present on every page footer | TC-02 |
| FR-14 | Trust content | Home shows stats and 3 testimonials; About shows story and values | TC-17 |
| FR-15 | Footer year | `#year` renders the current year via JS | TC-18 |
| FR-16 | Health endpoint | `GET /api/health` returns 200 with status, DB filename and table counts | TC-25 |
| FR-17 | Enquiry persistence | `POST /api/enquiries` validates and inserts into SQLite; `GET /api/enquiries` returns saved rows; invalid data returns 400 with field errors. Client form shows the saved enquiry ID and stores via API (localStorage only offline) | TC-14, TC-26, TC-27 |
| FR-18 | Newsletter persistence | `POST /api/subscribers` validates email, inserts once (UNIQUE), dedupes repeats with 200; `GET /api/subscribers` lists records | TC-15, TC-28 |
| FR-19 | Catalogue API | `GET /api/packages` and `GET /api/destinations` serve seeded DB records; package endpoint supports destination/type/maxPrice/minDays filters | TC-29, TC-30 |
| FR-20 | Admin dashboard | `admin.html` shows live counts, enquiries and subscribers from the API with a refresh action and visible error state | TC-31 |
| FR-21 | Offline fallback | If the API is unreachable (e.g. opened via `file://` or GitHub Pages), forms still save locally and show an offline message with `data-source="local"` | TC-32 |
| FR-22 | Admin token gate | `GET /api/enquiries` and `GET /api/subscribers` return `401` without `X-Admin-Token`; `admin.html` prompts for the token and unlocks only with the accepted value | TC-34 |
| FR-23 | Write protection | Public POST endpoints allow at most 10 requests per 10 minutes per IP (`429` beyond); oversized bodies return `413`; strict numeric/field validation | TC-35 |

## 6. Non-functional requirements

| ID | Requirement | Acceptance criteria | Test IDs |
| --- | --- | --- | --- |
| NFR-01 | Responsive layout | No horizontal overflow at 390px, 820px, 1440px; cards collapse to one/two/three columns | TC-19 |
| NFR-02 | Accessibility basics | `lang`, descriptive `alt`, visible focus ring, labels for all fields, `aria-live` status regions, keyboard-operable menu/dialog/accordion | TC-20 |
| NFR-03 | Performance | No framework or external JS; lazy-loaded images; first paint under 1.5s on localhost | TC-21 |
| NFR-04 | Console cleanliness | No JS errors or failed same-origin requests during the full flow | TC-22 |
| NFR-05 | Local destination imagery | All nine destination photographs are stored under `assets/images/`, load successfully, and depict the named place; no external image dependency | TC-23 |
| NFR-06 | Deterministic local preview | Site + API run from a zero-dependency Node server on port 4173 | TC-24 |
| NFR-07 | Database durability | SQLite file created automatically at `data/holidays_factory.db`; catalogue seeded idempotently; WAL journaling enabled | TC-25, TC-29 |
| NFR-08 | API safety | JSON body capped at 1 MB (clean `413`), prepared statements, input trimming/length caps, strict traveler validation, same-origin-only CORS, security headers + HTML CSP, 404 for unknown API routes/private files, 405 for unsupported static methods | TC-07, TC-10, TC-35 |

## 7. Content and design requirements

- Brand palette: navy `#0b1f3a`, teal `#0f7c86`, coral `#f26b4e`, cream `#fdf9f3`.
- Typography: "Harlow Solid Italic" serif headings, system sans body text.
- Currency formatting: Indian rupee `₹` with lakh-style grouping (demo data).
- All copy in English, plain and specific; no lorem ipsum.
- Prices/contact details are demo placeholders clearly documented as such.

## 8. Technical constraints

- Front end: static HTML/CSS/vanilla JS; no npm dependencies, no build step.
- Back end: Node.js built-in `http` + `node:sqlite` (Node 24+); no npm dependencies.
- All site logic in `assets/js/main.js`, admin logic in `assets/js/admin.js`, all styling in `assets/css/style.css`.
- Browser automation exclusively via the `playwright-cli` skill commands; API verified with a zero-dependency Node script; evidence committed under `evidence/`.

## 9. Assumptions

- The engagement is a prototype/PR showcase, not a production booking system.
- The backend is a demo data store; the admin dashboard uses a single per-run token (see `docs/security.md`) and is not production-grade authentication.
- Destination photographs are sourced from Wikimedia Commons and stored locally; the downloader is `scripts/download-images.js`.
- Reviewers need Node 24+ for `node:sqlite` (the backend) and `playwright-cli` for the browser evidence.
- Opening HTML files directly via `file://` still works; forms fall back to `localStorage` in that mode.
