"""Logic check for both Python games (no manual clicking needed).

    python python-site/games/selfcheck.py

It creates the game windows, runs update ticks with simulated key presses and
checks the core rules. Progress files are redirected to a temporary folder so
your real flight log / best score are not touched.
"""
from __future__ import annotations

import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import bus_game  # noqa: E402
import flight_game  # noqa: E402

RESULTS: list[tuple[str, bool, str]] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    RESULTS.append((name, ok, detail))


def main() -> int:
    with tempfile.TemporaryDirectory() as temp:
        flight_game.DATA_FILE = Path(temp) / "flight_log.json"
        bus_game.DATA_FILE = Path(temp) / "bus_best.json"

        # ---- Flight Log ----
        plane = flight_game.FlightGame()
        plane.setup()
        check("flight:menu", plane.state == "menu" and plane.autopilot is True)
        plane.start_flight(0)
        check("flight:start", plane.state == "playing" and plane.distance > 0)
        for _ in range(120):  # two seconds of takeoff
            plane.update(1 / 60)
        check("flight:takeoff", plane.altitude > 0 and plane.speed > 0,
              f"alt={plane.altitude:.0f} speed={plane.speed:.0f}")
        ticks = 0
        while plane.state == "playing" and ticks < 60 * 60 * 8:
            plane.update(1 / 60)
            ticks += 1
        check("flight:autopilot-lands", plane.state == "won",
              f"state={plane.state} phase={plane.phase} ticks={ticks}")
        check("flight:log-saved", flight_game.DATA_FILE.exists() and len(plane.log) == 1)
        plane.on_key_down("r")
        check("flight:restart", plane.state == "menu" and plane.score == 0)
        plane.root.destroy()

        # ---- Highway Bus ----
        bus = bus_game.BusGame()
        bus.setup()
        check("bus:menu", bus.state == "menu" and bus.lives == 3)
        bus.start_game()
        bus.keys.add("w")
        for _ in range(600):  # ten seconds of driving
            bus.update(1 / 60)
        check("bus:drives", bus.km > 0 and bus.score > 0 and bus.kmh > 0,
              f"km={bus.km:.2f} score={int(bus.score)} kmh={bus.kmh:.0f}")
        check("bus:level", bus.level >= 1)

        # Stop-button behaviour: brake at a sign, board riders, then resume.
        bus.bus_z = bus.stops[0]["z"] + 120
        bus.kmh = 60.0
        bus.stops[0]["boarded"] = False
        bus.stops[0]["missed"] = False
        before_pax = bus.pax
        bus.on_key_down("space")
        ticks = 0
        while bus.boarding <= 0 and bus.state == "playing" and ticks < 60 * 15:
            bus.update(1 / 60)
            ticks += 1
        check("bus:stop-boards", bus.boarding > 0 and bus.pax > before_pax
              and bus.kmh == 0.0,
              f"pax+{bus.pax - before_pax} kmh={bus.kmh:.0f} ticks={ticks}")
        for _ in range(100):
            bus.update(1 / 60)
        check("bus:resumes", bus.boarding == 0.0 and bus.kmh > 0.0,
              f"kmh={bus.kmh:.0f}")

        bus.on_key_down("p")
        check("bus:pause", bus.state == "paused")
        bus.on_key_down("p")
        check("bus:resume", bus.state == "playing")
        bus.root.destroy()

    passed = sum(1 for _, ok, _ in RESULTS if ok)
    for name, ok, detail in RESULTS:
        print(f"{'PASS' if ok else 'FAIL'}  {name}  {detail}")
    print(f"\n{passed}/{len(RESULTS)} game checks passed")
    return 0 if passed == len(RESULTS) else 1


if __name__ == "__main__":
    raise SystemExit(main())
