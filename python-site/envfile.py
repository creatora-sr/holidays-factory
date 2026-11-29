"""Tiny standard-library .env reader (no python-dotenv needed).

Values already present in the real environment win over the file, so CI and
local overrides keep working. Lines starting with '#' and blank lines are
ignored; quotes around a value are stripped.
"""
from __future__ import annotations

import os
from pathlib import Path


def load_dotenv(path: Path) -> dict[str, str]:
    """Load KEY=VALUE lines from *path* into os.environ. Returns what was set."""
    loaded: dict[str, str] = {}
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return loaded

    for line in lines:
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if not key or key in os.environ:
            continue
        os.environ[key] = value
        loaded[key] = value
    return loaded
