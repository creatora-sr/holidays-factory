"""Opening-poster configuration (the splash ad shown on first visit)."""
from __future__ import annotations

from dataclasses import dataclass, asdict

from config import ROOT

POSTER_SOURCES = (
    "assets/images/poster.jpg",
    "assets/images/poster.jpeg",
    "assets/images/poster.png",
    "assets/images/poster.webp",
)


@dataclass(frozen=True)
class PosterConfig:
    src: str = ""
    alt: str = "Holidays Factory travel advertisement"
    href: str = "packages.html"
    cta: str = "View This Holiday →"
    label: str = "Holidays Factory advertisement"


def available_source() -> str:
    """Return the first poster artwork that actually exists on disk."""
    return next((source for source in POSTER_SOURCES if (ROOT / source).exists()), "")


def to_dict() -> dict:
    """Payload injected as window.HF_POSTER before main.js runs."""
    config = PosterConfig(src=available_source())
    return asdict(config)
