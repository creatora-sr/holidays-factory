"""Dependency-free self-check for the Python site.

Start the server first, then run:
    python python-site/selfcheck.py
"""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4173"
PAGES = ("index.html", "destinations.html", "packages.html", "about.html",
         "contact.html", "bookings.html", "game.html", "bus-game.html")

results: list[tuple[str, bool, str]] = []


def record(name: str, ok: bool, detail: str = "") -> None:
    results.append((name, "PASS" if ok else "FAIL", detail))


def skip(name: str, detail: str) -> None:
    """A rate-limited POST is expected after repeated self-check runs."""
    results.append((name, "SKIP", detail))


def limited(status: int) -> bool:
    return status == 429


def request(path: str, method: str = "GET", payload: dict | None = None,
            headers: dict[str, str] | None = None) -> tuple[int, dict | str]:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        BASE + path, data=data, method=method,
        headers={"Content-Type": "application/json", **(headers or {})},
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            raw = response.read()
            if "json" in response.headers.get("Content-Type", ""):
                return response.status, json.loads(raw.decode("utf-8"))
            return response.status, raw.decode("utf-8", errors="replace")
    except urllib.error.HTTPError as error:
        raw = error.read()
        if "json" in error.headers.get("Content-Type", ""):
            return error.code, json.loads(raw.decode("utf-8"))
        return error.code, raw.decode("utf-8", errors="replace")


def main() -> None:
    for page in PAGES:
        status, body = request("/" + page)
        ok = status == 200 and isinstance(body, str) and "py-config.js" in body
        record("page:" + page, ok, f"status={status}, config tag={isinstance(body, str) and 'py-config.js' in body}")

    status, data = request("/api/health")
    record("api:health", status == 200 and data.get("status") == "healthy", str(data))

    status, data = request("/api/destinations")
    record("api:destinations", status == 200 and data.get("count") == 9, str(data)[:120])

    status, data = request("/api/packages?destination=Singapore&type=city")
    record("api:packages-filter", status == 200 and data.get("count") == 1, str(data)[:160])

    status, data = request("/api/services")
    record("api:services", status == 200 and data.get("count") == 8, str(data)[:120])

    # Subscriber checks first so a fresh run stays under 10 POSTs / 10 minutes.
    status, data = request("/api/subscribers", "POST", {"email": "news@example.com"})
    if limited(status):
        skip("api:subscriber-valid", "rate limited — wait 10 minutes or restart the server")
    else:
        record("api:subscriber-valid", status in (200, 201) and data.get("ok") is True, str(data))

    status, data = request("/api/subscribers", "POST", {"email": "news@example.com"})
    if limited(status):
        skip("api:subscriber-duplicate", "rate limited — wait 10 minutes or restart the server")
    else:
        record("api:subscriber-duplicate", status == 200 and data.get("duplicate") is True, str(data))

    good = {"name": "Test Traveller", "email": "test@example.com",
            "destination": "Singapore", "message": "Please plan my trip", "travelers": 2}
    status, data = request("/api/enquiries", "POST", good)
    if limited(status):
        skip("api:enquiry-valid", "rate limited — wait 10 minutes or restart the server")
    else:
        record("api:enquiry-valid", status == 201 and data.get("ok") is True, str(data))

    status, data = request("/api/enquiries", "POST", {"name": "x", "email": "bad"})
    if limited(status):
        skip("api:enquiry-invalid", "rate limited — wait 10 minutes or restart the server")
    else:
        record("api:enquiry-invalid", status == 400 and bool(data.get("errors")), str(data))

    status, data = request("/api/enquiries")
    record("admin:denied", status == 401, str(data))

    # The token is printed by app.py and written to data/admin-token.txt.
    from pathlib import Path
    token_file = Path(__file__).resolve().parent.parent / "data" / "admin-token.txt"
    token = token_file.read_text(encoding="utf-8").strip() if token_file.exists() else ""
    status, data = request("/api/enquiries?limit=2", headers={"X-Admin-Token": token})
    record("admin:allowed", status == 200 and data.get("count", 0) >= 1, str(data)[:120])

    # Username + password login from .env exchanges for the API token.
    env_values: dict[str, str] = {}
    env_path = Path(__file__).resolve().parent.parent / ".env"
    if env_path.exists():
        for line in env_path.read_text(encoding="utf-8").splitlines():
            if "=" in line and not line.strip().startswith("#"):
                key, value = line.split("=", 1)
                env_values[key.strip()] = value.strip()
    username = env_values.get("ADMIN_USERNAME", "admin")
    password = env_values.get("ADMIN_PASSWORD", "")
    status, data = request("/api/admin/login", "POST",
                           {"username": username, "password": password})
    if limited(status):
        skip("admin:login", "rate limited — restart the server")
    else:
        record("admin:login", status == 200 and data.get("ok") is True
               and bool(data.get("token")), f"status={status}")
    status, data = request("/api/admin/login", "POST",
                           {"username": username, "password": "wrong-password"})
    if limited(status):
        skip("admin:login-wrong", "rate limited — restart the server")
    else:
        record("admin:login-wrong", status == 401, f"status={status}")

    status, _ = request("/assets/images/services/hotel-room.jpg")
    record("static:image", status == 200, f"status={status}")

    status, _ = request("/data/holidays_factory.db")
    record("static:private-blocked", status == 404, f"status={status}")

    passed = sum(1 for _, state, _ in results if state == "PASS")
    failed = sum(1 for _, state, _ in results if state == "FAIL")
    skipped = sum(1 for _, state, _ in results if state == "SKIP")
    for name, state, detail in results:
        print(f"{state}  {name}  {detail}")
    print(f"\n{passed} passed, {failed} failed, {skipped} skipped (of {len(results)})")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
