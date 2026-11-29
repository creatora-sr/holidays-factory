"""SQLite setup, versioned catalogue seeding and all database queries.

Uses only the standard library sqlite3 module. Enquiries and subscribers are
never cleared when the catalogue seed version changes.
"""
from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from pathlib import Path

from config import DATA_DIR, DB_PATH
from seed_data import DESTINATIONS, PACKAGES

SEED_VERSION = "2"

SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS destinations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  region TEXT NOT NULL,
  best_season TEXT NOT NULL,
  tagline TEXT NOT NULL,
  iconic TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS packages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL UNIQUE,
  destination TEXT NOT NULL,
  days INTEGER NOT NULL,
  price INTEGER NOT NULL,
  trip_type TEXT NOT NULL,
  rating REAL NOT NULL,
  summary TEXT NOT NULL,
  image TEXT NOT NULL,
  tag TEXT NOT NULL,
  iconic TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS enquiries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT NOT NULL DEFAULT '',
  destination TEXT NOT NULL DEFAULT '',
  month TEXT NOT NULL DEFAULT '',
  travelers INTEGER NOT NULL DEFAULT 2,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);
"""


def now_iso() -> str:
    """UTC timestamp in the same format used by the Node backend."""
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def connect() -> sqlite3.Connection:
    """Open a connection; callers use it inside a single request thread."""
    connection = sqlite3.connect(DB_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA journal_mode = WAL")
    return connection


def setup() -> None:
    """Create directories, tables, migrate old schemas and seed the catalogue."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with connect() as connection:
        connection.executescript(SCHEMA)
        # Add columns introduced after the first release.
        columns = {row["name"] for row in connection.execute("PRAGMA table_info(destinations)")}
        if "iconic" not in columns:
            connection.execute(
                "ALTER TABLE destinations ADD COLUMN iconic TEXT NOT NULL DEFAULT ''"
            )
        columns = {row["name"] for row in connection.execute("PRAGMA table_info(packages)")}
        if "iconic" not in columns:
            connection.execute(
                "ALTER TABLE packages ADD COLUMN iconic TEXT NOT NULL DEFAULT ''"
            )

        row = connection.execute(
            "SELECT value FROM meta WHERE key = 'seed_version'"
        ).fetchone()
        if row is None or row["value"] != SEED_VERSION:
            connection.execute("DELETE FROM packages")
            connection.execute("DELETE FROM destinations")
            connection.executemany(
                "INSERT INTO destinations (name, region, best_season, tagline, iconic) "
                "VALUES (?, ?, ?, ?, ?)",
                DESTINATIONS,
            )
            connection.executemany(
                "INSERT INTO packages (title, destination, days, price, trip_type, rating, "
                "summary, image, tag, iconic) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                PACKAGES,
            )
            connection.execute(
                "INSERT OR REPLACE INTO meta (key, value) VALUES ('seed_version', ?)",
                (SEED_VERSION,),
            )


def table_counts() -> dict[str, int]:
    with connect() as connection:
        return {
            table: connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in ("destinations", "packages", "enquiries", "subscribers")
        }


def list_destinations() -> list[dict]:
    with connect() as connection:
        rows = connection.execute(
            "SELECT name, region, best_season, tagline, iconic FROM destinations ORDER BY id"
        ).fetchall()
    return [dict(row) for row in rows]


def list_packages(destination: str | None = None, trip_type: str | None = None,
                  max_price: float | None = None, min_days: float | None = None) -> list[dict]:
    clauses: list[str] = []
    params: list[object] = []
    if destination:
        clauses.append("destination = ?")
        params.append(destination)
    if trip_type:
        clauses.append("trip_type = ?")
        params.append(trip_type)
    if max_price is not None and max_price > 0:
        clauses.append("price <= ?")
        params.append(max_price)
    if min_days is not None and min_days > 0:
        clauses.append("days >= ?")
        params.append(min_days)
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    with connect() as connection:
        rows = connection.execute(
            "SELECT * FROM packages" + where + " ORDER BY id", params
        ).fetchall()
    return [dict(row) for row in rows]


def add_enquiry(record: dict) -> int:
    with connect() as connection:
        cursor = connection.execute(
            "INSERT INTO enquiries (name, email, phone, destination, month, travelers, "
            "message, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (record["name"], record["email"], record["phone"], record["destination"],
             record["month"], record["travelers"], record["message"], now_iso()),
        )
        return int(cursor.lastrowid)


def add_subscriber(email: str) -> int:
    """Return the new id, or 0 when the address was already subscribed."""
    with connect() as connection:
        cursor = connection.execute(
            "INSERT OR IGNORE INTO subscribers (email, created_at) VALUES (?, ?)",
            (email, now_iso()),
        )
        if cursor.rowcount == 0:
            return 0
        return int(cursor.lastrowid)


def list_enquiries(email: str | None = None, limit: int = 100) -> list[dict]:
    limit = min(limit, 500)
    with connect() as connection:
        if email:
            rows = connection.execute(
                "SELECT * FROM enquiries WHERE email = ? ORDER BY id DESC LIMIT ?",
                (email, limit),
            ).fetchall()
        else:
            rows = connection.execute(
                "SELECT * FROM enquiries ORDER BY id DESC LIMIT ?", (limit,)
            ).fetchall()
    return [dict(row) for row in rows]


def list_subscribers(limit: int = 500) -> list[dict]:
    with connect() as connection:
        rows = connection.execute(
            "SELECT id, email, created_at FROM subscribers ORDER BY id DESC LIMIT ?",
            (min(limit, 500),),
        ).fetchall()
    return [dict(row) for row in rows]


def database_name() -> str:
    return Path(DB_PATH).name
