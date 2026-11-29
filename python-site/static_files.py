"""Safe static-file serving with the same allow-lists as the Node server."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from urllib.parse import unquote

import pages
from config import (
    MIME_TYPES, PUBLIC_ASSET_EXTENSIONS, PUBLIC_PAGES, PUBLIC_ROOT_IMAGES, ROOT,
)


@dataclass(frozen=True)
class StaticResponse:
    body: bytes
    content_type: str


def resolve(requested_path: str) -> tuple[Path | None, bool]:
    """Map a URL path to an allowed file. Returns (path, is_html_page)."""
    try:
        requested = unquote(requested_path)
    except Exception:
        return None, False
    if requested == "/":
        requested = "/index.html"
    clean = requested.lstrip("/")
    if not clean:
        return None, False

    is_page = clean in PUBLIC_PAGES
    extension = Path(clean).suffix.lower()
    is_asset = (
        (clean.startswith("assets/") or clean in PUBLIC_ROOT_IMAGES)
        and extension in PUBLIC_ASSET_EXTENSIONS
    )
    if not is_page and not is_asset:
        return None, False

    file_path = (ROOT / clean).resolve()
    # Guard against ".." segments escaping the site root.
    try:
        file_path.relative_to(ROOT.resolve())
    except ValueError:
        return None, False
    return file_path, is_page


def load(requested_path: str) -> StaticResponse | None:
    """Read and render an allowed static file, or return None for a 404."""
    file_path, is_page = resolve(requested_path)
    if file_path is None or not file_path.is_file():
        return None
    content_type = MIME_TYPES.get(file_path.suffix.lower(), "application/octet-stream")
    body = pages.render_page(file_path) if is_page and file_path.suffix.lower() == ".html" \
        else file_path.read_bytes()
    return StaticResponse(body=body, content_type=content_type)
