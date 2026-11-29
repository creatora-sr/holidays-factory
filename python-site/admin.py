"""Admin dashboard data access, protected by the per-run token."""
from __future__ import annotations

import database


def admin_items(kind: str, email: str | None = None, limit: int = 100) -> list[dict]:
    """Fetch private records used by admin.html and the admin API endpoints."""
    if kind == "enquiries":
        return database.list_enquiries(email=email, limit=limit)
    if kind == "subscribers":
        return database.list_subscribers(limit=limit)
    raise ValueError("unknown admin collection: " + kind)
