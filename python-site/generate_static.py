"""Generate the home-page service section from the Python service catalogue.

    python python-site/generate_static.py            # write generated/ file
    python python-site/generate_static.py --apply    # also patch ../index.html

The --apply option replaces everything between the "Travel services" and
"Destinations" comments in index.html. Use it only when you want the Python
catalogue to become the source of truth for that section.
"""
from __future__ import annotations

import sys
from pathlib import Path

import services as services_module
from config import ROOT

OUTPUT = Path(__file__).resolve().parent / "generated" / "services-section.html"
INDEX = ROOT / "index.html"
START = "<!-- Travel services -->"
END = "<!-- Destinations -->"


def apply_to_index(section: str) -> bool:
    html = INDEX.read_text(encoding="utf-8")
    if START not in html or END not in html:
        print("index.html markers not found; nothing applied")
        return False
    before, rest = html.split(START, 1)
    _, after = rest.split(END, 1)
    INDEX.write_text(before + section + END + after, encoding="utf-8")
    return True


def main() -> None:
    section = services_module.section_html()
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(section, encoding="utf-8")
    print(f"Wrote {OUTPUT} ({len(services_module.SERVICES)} services)")
    if "--apply" in sys.argv:
        print("Patched index.html" if apply_to_index(section) else "index.html unchanged")


if __name__ == "__main__":
    main()
