"""REST API routes — health, catalogue, services, enquiries and subscribers."""
from __future__ import annotations

from typing import Any, Callable
from urllib.parse import parse_qs
from http.server import BaseHTTPRequestHandler

import database
import services as services_module
from admin import admin_items
from forms import validate_enquiry, validate_subscriber
from security import client_ip, is_admin, tokens_equal

SendJson = Callable[[int, dict], None]
ReadBody = Callable[[], dict]


def _number(params: dict[str, list[str]], key: str) -> float | None:
    try:
        return float(params.get(key, [""])[0])
    except (TypeError, ValueError):
        return None


def handle(handler: BaseHTTPRequestHandler, method: str, path: str, query_string: str,
           read_body: ReadBody, send_json: SendJson, admin_token: str,
           limiter: Any, admin_username: str = "admin",
           admin_password: str = "") -> bool:
    """Handle one API request. Returns True when the path was an API route."""
    if not path.startswith("/api/"):
        return False

    if method == "OPTIONS":
        send_json(204, {"ok": True})
        return True

    params = parse_qs(query_string, keep_blank_values=True)

    if path == "/api/health" and method == "GET":
        send_json(200, {
            "ok": True,
            "status": "healthy",
            "database": database.database_name(),
            "counts": database.table_counts(),
            "at": database.now_iso(),
        })
        return True

    if path == "/api/destinations" and method == "GET":
        items = database.list_destinations()
        send_json(200, {"ok": True, "count": len(items), "items": items})
        return True

    if path == "/api/packages" and method == "GET":
        items = database.list_packages(
            destination=params.get("destination", [None])[0] or None,
            trip_type=params.get("type", [None])[0] or None,
            max_price=_number(params, "maxPrice"),
            min_days=_number(params, "minDays"),
        )
        send_json(200, {"ok": True, "count": len(items), "items": items})
        return True

    if path == "/api/services" and method == "GET":
        items = services_module.to_json_payload()
        send_json(200, {"ok": True, "count": len(items), "items": items})
        return True

    if path == "/api/admin/login" and method == "POST":
        if limiter.is_limited(client_ip(handler)):
            send_json(429, {"ok": False, "error": "Too many requests. Please try again in 10 minutes."})
            return True
        body = read_body()
        username = str(body.get("username", ""))
        password = str(body.get("password", ""))
        if not tokens_equal(username, admin_username) or not tokens_equal(password, admin_password):
            send_json(401, {"ok": False, "error": "Invalid username or password"})
            return True
        send_json(200, {"ok": True, "username": admin_username, "token": admin_token})
        return True

    if path == "/api/enquiries" and method == "POST":
        if limiter.is_limited(client_ip(handler)):
            send_json(429, {"ok": False, "error": "Too many requests. Please try again in 10 minutes."})
            return True
        record, errors = validate_enquiry(read_body())
        if errors:
            send_json(400, {"ok": False, "errors": errors})
            return True
        new_id = database.add_enquiry(record)
        send_json(201, {"ok": True, "id": new_id, "message": "Enquiry saved"})
        return True

    if path == "/api/enquiries" and method == "GET":
        if not is_admin(handler, admin_token):
            send_json(401, {"ok": False, "error": "Admin token required"})
            return True
        try:
            limit = int(params.get("limit", ["100"])[0])
        except (TypeError, ValueError):
            limit = 100
        items = admin_items("enquiries", email=params.get("email", [None])[0], limit=limit)
        send_json(200, {"ok": True, "count": len(items), "items": items})
        return True

    if path == "/api/subscribers" and method == "POST":
        if limiter.is_limited(client_ip(handler)):
            send_json(429, {"ok": False, "error": "Too many requests. Please try again in 10 minutes."})
            return True
        email, errors = validate_subscriber(read_body())
        if errors:
            send_json(400, {"ok": False, "errors": errors})
            return True
        new_id = database.add_subscriber(email)
        if new_id == 0:
            send_json(200, {"ok": True, "duplicate": True, "message": "Already subscribed"})
        else:
            send_json(201, {"ok": True, "id": new_id, "message": "Subscribed"})
        return True

    if path == "/api/subscribers" and method == "GET":
        if not is_admin(handler, admin_token):
            send_json(401, {"ok": False, "error": "Admin token required"})
            return True
        items = admin_items("subscribers")
        send_json(200, {"ok": True, "count": len(items), "items": items})
        return True

    send_json(404, {"ok": False, "error": "Unknown API route"})
    return True
