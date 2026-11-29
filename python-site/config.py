"""Configuration for the Python version of the Holidays Factory site.

Every path, allow-list and header used anywhere else in this package lives
here so there is a single source of truth.
"""
from __future__ import annotations

import os
from pathlib import Path

from envfile import load_dotenv

# The Python app lives in <site>/python-site, so the site root is its parent.
ROOT = Path(__file__).resolve().parent.parent
PYTHON_DIR = Path(__file__).resolve().parent

# Secrets and settings come from the real environment or the gitignored .env.
load_dotenv(ROOT / ".env")
ADMIN_USERNAME = os.environ.get("ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")
DATA_DIR = ROOT / "data"
DB_PATH = DATA_DIR / "holidays_factory.db"
ADMIN_TOKEN_PATH = DATA_DIR / "admin-token.txt"

PORT = int(os.environ.get("PORT", "4173"))
HOST = os.environ.get("HOST", "127.0.0.1")

MAX_BODY = 1024 * 1024  # 1 MiB
RATE_LIMIT = 10
RATE_WINDOW_SECONDS = 10 * 60

# Public HTML pages. Keep this in sync with the navigation in the site.
PUBLIC_PAGES = frozenset({
    "index.html", "destinations.html", "packages.html", "about.html",
    "contact.html", "bookings.html", "admin.html", "game.html",
    "bus-game.html", "favicon.ico", "favicon.png", "favicon.svg",
})

# Root-level images that are allowed in addition to assets/**.
PUBLIC_ROOT_IMAGES = frozenset({"aeroplane.png", "bus.png", "logo.png"})

PUBLIC_ASSET_EXTENSIONS = frozenset({
    ".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp",
    ".ico", ".ttf", ".woff", ".woff2",
})

MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".ico": "image/x-icon",
    ".ttf": "font/ttf",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
}

SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Frame-Options": "DENY",
}

CONTENT_SECURITY_POLICY = "; ".join([
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
])
