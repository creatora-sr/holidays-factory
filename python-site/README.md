# Holidays Factory — Python website (standard library only)

A complete Python version of the site. No `pip install` needed — it uses only
`http.server`, `sqlite3`, `json`, `secrets`, `hmac` and other standard modules.

## Run

```powershell
cd "D:\atul tourism"
python python-site/app.py
# Site:  http://127.0.0.1:4173/
# Admin: http://127.0.0.1:4173/admin.html
# API:   http://127.0.0.1:4173/api/health
```

Options:

```powershell
python python-site/app.py 5000          # custom port
$env:PORT = 5000; python python-site/app.py
$env:ADMIN_TOKEN = "my-token"; python python-site/app.py
```

The server prints a fresh admin token at startup and writes it to
`data/admin-token.txt`. It uses the same SQLite database as the Node server.

Secrets come from the real environment or a gitignored `.env` file in the site
root. Copy `.env.example` to `.env` and set `ADMIN_USERNAME`, `ADMIN_PASSWORD`,
`ADMIN_TOKEN`, `HOST` and `PORT` there — never commit real keys. `.env` is
loaded by `envfile.py`; existing environment variables take priority. Sign in
on `admin.html` with the username/password; the server exchanges them for the
API token at `POST /api/admin/login`.

## Feature → Python file map

Every part of the site has a Python module:

| Site feature | Python code |
| --- | --- |
| Server, routing, startup, HTTP responses | `app.py` |
| Paths, port, allow-lists, MIME types, CSP/headers | `config.py` |
| Database schema, migration, seed, queries | `database.py` |
| Nine destinations and nine packages | `seed_data.py` |
| REST API (health, destinations, packages, services, enquiries, subscribers) | `api.py` |
| Admin token, rate limit, CORS, validation helpers | `security.py` |
| Admin dashboard data access | `admin.py` |
| Contact enquiry + newsletter validation | `forms.py` |
| All 8 travel services (Flights, Bus, Car, Hotels, Multi-City, Packages, Offers, Bookings) | `services.py` |
| Opening poster / splash advert config | `poster.py` |
| HTML page rendering + generated JS config | `pages.py` |
| Static file serving and path traversal protection | `static_files.py` |
| Regenerate the home service grid from Python data | `generate_static.py` |
| Dependency-free checks against a running server | `selfcheck.py` |

The front-end HTML/CSS/JS lives in the site root (`index.html`, `assets/`) and is
served as-is. Python owns the backend, the data and the service catalogue, and
injects `assets/js/py-config.js` at runtime without modifying the HTML files.

## Regenerate the services section from Python

```powershell
python python-site/generate_static.py            # preview file in python-site/generated/
python python-site/generate_static.py --apply    # patch ../index.html between markers
```

## Verify

With the server running:

```powershell
python python-site/selfcheck.py
```

It checks every page, all API endpoints, admin auth, static assets and the
404 behaviour for private files.

## Notes

- The Python server and `node server/index.js` must not run at the same time on
  the same port — both write `data/admin-token.txt`.
- Changing the catalogue means editing `seed_data.py` and bumping `SEED_VERSION`
  in `database.py`; enquiries and subscribers are preserved.
- This folder is local only. Nothing here is deployed to the live site unless
  you explicitly publish it.
