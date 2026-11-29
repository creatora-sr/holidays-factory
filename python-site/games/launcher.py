"""Pick a game to run.

    python python-site/games/launcher.py
"""
from __future__ import annotations

import sys


def main() -> None:
    print("Holidays Factory — Python games")
    print("  1. Flight Log  (fly from New Delhi to six airports)")
    print("  2. Highway Bus (drive, pick up passengers, dodge traffic)")
    choice = input("Choose 1 or 2: ").strip()
    if choice == "1":
        from flight_game import FlightGame
        FlightGame().run()
    elif choice == "2":
        from bus_game import BusGame
        BusGame().run()
    else:
        print("Unknown choice")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
