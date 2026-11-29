"""Holidays Factory — complete website backend in Python (standard library only).

Run:
    python python-site/app.py            # http://127.0.0.1:4173/
    python python-site/app.py 5000       # custom port
    PORT=5000 python python-site/app.py

No pip packages required: http.server serves the pages and assets, sqlite3
stores enquiries/subscribers and the catalogue, and the modules in this folder
cover every feature of the site (see README.md).
"""
from __future__ import annotations

import json
import os
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

import api
import database
import pages
import security
import static_files
from config import (
    ADMIN_PASSWORD, ADMIN_TOKEN_PATH, ADMIN_USERNAME, CONTENT_SECURITY_POLICY,
    HOST, MAX_BODY, PORT, ROOT, SECURITY_HEADERS,
)
from security import RateLimiter

ADMIN_TOKEN = os.environ.get("ADMIN_TOKEN") or security.generate_admin_token()
LIMITER = RateLimiter()


def write_admin_token() -> None:
    """Publish the per-run token next to the SQLite database."""
    from config import ADMIN_TOKEN_PATH
    ADMIN_TOKEN_PATH.parent.mkdir(parents=True, exist_ok=True)
    ADMIN_TOKEN_PATH.write_text(ADMIN_TOKEN + "\n", encoding="utf-8")
    try:
        ADMIN_TOKEN_PATH.chmod(0o600)
    except OSError:
        pass  # Windows ignores POSIX permissions; the file stays local.


class SiteHandler(BaseHTTPRequestHandler):
    server_version = "HolidaysFactoryPython/1.0"
    protocol_version = "HTTP/1.1"

    # ---------- response helpers ----------
    def send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        extra = {
            "Cache-Control": "no-store",
            "Access-Control-Allow-Headers": "Content-Type, X-Admin-Token",
            "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
            **security.cors_headers(self),
        }
        self._write(status, body, "application/json; charset=utf-8", extra)

    def send_text(self, status: int, text: str, content_type: str = "text/plain; charset=utf-8") -> None:
        self._write(status, text.encode("utf-8"), content_type)

    def _write(self, status: int, body: bytes, content_type: str,
               extra: dict[str, str] | None = None) -> None:
        headers = {
            "Content-Type": content_type,
            "Content-Length": str(len(body)),
            **SECURITY_HEADERS,
            **(extra or {}),
        }
        if content_type.startswith("text/html"):
            headers["Content-Security-Policy"] = CONTENT_SECURITY_POLICY
        self.send_response(status)
        for key, value in headers.items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    # ---------- helpers ----------
    def read_body(self) -> dict:
        """Read at most MAX_BODY bytes and parse JSON; {} for an empty body."""
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length > MAX_BODY:
            raise ValueError("Request body too large")
        raw = self.rfile.read(length) if length else b""
        if not raw:
            return {}
        return json.loads(raw.decode("utf-8"))

    def log_message(self, fmt: str, *args) -> None:
        sys.stderr.write("%s - - [%s] %s\n" % (
            self.address_string(), self.log_date_time_string(), fmt % args
        ))

    # ---------- routes ----------
    def do_OPTIONS(self) -> None:  # noqa: N802 (BaseHTTPRequestHandler API)
        parsed = urlparse(self.path)
        if parsed.path.startswith("/api/"):
            self.send_json(204, {"ok": True})
        else:
            self.send_text(405, "Method not allowed")

    def do_GET(self) -> None:  # noqa: N802
        self.route("GET")

    def do_HEAD(self) -> None:  # noqa: N802
        self.route("HEAD")

    def do_POST(self) -> None:  # noqa: N802
        self.route("POST")

    def route(self, method: str) -> None:
        parsed = urlparse(self.path)
        path = parsed.path
        if path.startswith("/api/"):
            def read_body() -> dict:
                try:
                    return self.read_body()
                except (ValueError, UnicodeDecodeError, json.JSONDecodeError) as error:
                    raise ValueError(str(error)) from error

            try:
                api.handle(self, method, path, parsed.query, read_body,
                           self.send_json, ADMIN_TOKEN, LIMITER,
                           ADMIN_USERNAME, ADMIN_PASSWORD or ADMIN_TOKEN)
            except ValueError as error:
                message = str(error)
                status = 413 if "too large" in message.lower() else 400
                reason = "Request body too large" if status == 413 else "Invalid JSON body"
                self.send_json(status, {"ok": False, "error": reason})
            return

        if method not in ("GET", "HEAD"):
            self.send_text(405, "Method not allowed")
            return

        result = static_files.load(path)
        if result is None:
            self.send_text(404, "Not found")
            return
        self._write(200, result.body, result.content_type)


def main() -> None:
    port = int(sys.argv[1]) if len(sys.argv) > 1 else PORT
    database.setup()
    write_admin_token()
    pages.write_config_asset()
    server = ThreadingHTTPServer((HOST, port), SiteHandler)
    print(f"Python site running at http://{HOST}:{port}/")
    print(f"Root folder: {ROOT}")
    print(f"SQLite database: {database.DB_PATH}")
    print(f"Admin token: {ADMIN_TOKEN}")
    print(f"Admin token file: {ADMIN_TOKEN_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Python site...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
