"""Security helpers: admin token, rate limit, CORS and input validation."""
from __future__ import annotations

import hmac
import re
import secrets
import threading
import time
from http.server import BaseHTTPRequestHandler

from config import RATE_LIMIT, RATE_WINDOW_SECONDS

EMAIL_PATTERN = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
ORIGIN_PATTERN = re.compile(r"^http://(127\.0\.0\.1|localhost):\d+$")


def generate_admin_token() -> str:
    """A fresh 36-character token each run, like crypto.randomBytes(18)."""
    return secrets.token_hex(18)


def tokens_equal(supplied: str, expected: str) -> bool:
    """Constant-time comparison so the token cannot be guessed by timing."""
    return hmac.compare_digest(supplied.encode("utf-8"), expected.encode("utf-8"))


def valid_email(value: str) -> bool:
    return bool(EMAIL_PATTERN.match(value))


def clean(value: object, max_length: int = 2000) -> str:
    """Trim and cap user text before it reaches SQLite or a response."""
    return str(value if value is not None else "").strip()[:max_length]


class RateLimiter:
    """Fixed-window limiter: N public POSTs per IP per time window."""

    def __init__(self, limit: int = RATE_LIMIT, window: int = RATE_WINDOW_SECONDS) -> None:
        self.limit = limit
        self.window = window
        self._buckets: dict[str, tuple[int, float]] = {}
        self._lock = threading.Lock()

    def is_limited(self, ip: str) -> bool:
        now = time.monotonic()
        with self._lock:
            count, reset_at = self._buckets.get(ip, (0, 0.0))
            if now >= reset_at:
                count, reset_at = 0, now + self.window
            count += 1
            self._buckets[ip] = (count, reset_at)
            return count > self.limit


def cors_headers(handler: BaseHTTPRequestHandler) -> dict[str, str]:
    """Mirror the Node server: only localhost origins get CORS access."""
    origin = str(handler.headers.get("Origin", ""))
    if ORIGIN_PATTERN.match(origin):
        return {"Access-Control-Allow-Origin": origin, "Vary": "Origin"}
    return {}


def client_ip(handler: BaseHTTPRequestHandler) -> str:
    """The peer address, used as the rate-limit bucket key."""
    return handler.client_address[0] if handler.client_address else "unknown"


def is_admin(handler: BaseHTTPRequestHandler, admin_token: str) -> bool:
    supplied = str(handler.headers.get("X-Admin-Token", ""))
    return tokens_equal(supplied, admin_token)
