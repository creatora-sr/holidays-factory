"""Contact enquiry and newsletter form validation (Python twin of main.js)."""
from __future__ import annotations

from security import clean, valid_email


def validate_enquiry(body: dict) -> tuple[dict, list[str]]:
    """Return a normalised record plus a list of human-readable errors."""
    raw_travelers = body.get("travelers")
    if raw_travelers in (None, ""):
        travelers: object = 2
    else:
        try:
            travelers = int(raw_travelers)
        except (TypeError, ValueError):
            travelers = None

    record = {
        "name": clean(body.get("name"), 80),
        "email": clean(body.get("email"), 254).lower(),
        "phone": clean(body.get("phone"), 40),
        "destination": clean(body.get("destination"), 100),
        "month": clean(body.get("month"), 40),
        "travelers": travelers,
        "message": clean(body.get("message"), 2000),
    }

    errors: list[str] = []
    if len(record["name"]) < 2:
        errors.append("name must be at least 2 characters")
    if not valid_email(record["email"]):
        errors.append("email must be valid")
    if not record["destination"]:
        errors.append("destination is required")
    if len(record["message"]) < 5:
        errors.append("message must be at least 5 characters")
    if not isinstance(travelers, int) or not 1 <= travelers <= 20:
        errors.append("travelers must be between 1 and 20")
    return record, errors


def validate_subscriber(body: dict) -> tuple[str, list[str]]:
    email = clean(body.get("email"), 254).lower()
    if not valid_email(email):
        return email, ["email must be valid"]
    return email, []
