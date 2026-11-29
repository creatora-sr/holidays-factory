"""Flight Log — a Python/tkinter version of the Three.js flight mini-game.

Fly from New Delhi to one of six airports, with autopilot (default ON) or
manual controls. Successful landings are saved to data/flight_log.json.

    python python-site/games/flight_game.py

Controls
  1-6        choose a destination / start a flight
  C          toggle autopilot
  W / S      increase / decrease throttle (manual)
  A / D      steer left / right (manual)
  Q / E      pitch down / up (manual)
  R          restart (back to the menu)
  Esc        quit
"""
from __future__ import annotations

import json
import math
import time
from pathlib import Path

from engine import Game, clamp, lerp, rand

DATA_FILE = Path(__file__).resolve().parent.parent.parent / "data" / "flight_log.json"
HUB = "New Delhi"

# code, city, country, x/z world position, elevation (metres)
DESTINATIONS = [
    ("DXB", "Dubai", "United Arab Emirates", -800, -700, 55),
    ("LHR", "London", "United Kingdom", -650, 350, 62),
    ("SIN", "Singapore", "Singapore", 1250, -450, 48),
    ("BKK", "Bangkok", "Thailand", 1050, -900, 38),
    ("KUL", "Kuala Lumpur", "Malaysia", 850, -1250, 30),
    ("HND", "Tokyo", "Japan", 1400, -300, 42),
]

CRUISE_ALTITUDE = 9000
MAX_SPEED = 900.0   # km/h at full throttle


def route_km(destination: tuple) -> float:
    """Distance from the New Delhi hub to a destination."""
    _, _, _, x, z, _ = destination
    return math.hypot(x - 0.0, z - (-900.0))


def bearing_deg(destination: tuple) -> float:
    _, _, _, x, z, _ = destination
    return math.degrees(math.atan2(x, z + 900.0))


def phase_label(phase: str) -> str:
    return {
        "takeoff": "Takeoff", "climb": "Climb", "cruise": "Cruise",
        "approach": "Approach", "landing": "Landing",
        "landed": "Landed ✓", "crashed": "Crash ✕",
    }.get(phase, phase)


class FlightGame(Game):
    def __init__(self) -> None:
        super().__init__("Holidays Factory — Flight Log", 980, 620, "#87ceeb")
        self.log: list[dict] = []
        self.flight_time = 0.0

    # ---------- persistence (Python equivalent of localStorage) ----------
    def load_log(self) -> list[dict]:
        try:
            return json.loads(DATA_FILE.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            return []

    def save_log(self) -> None:
        DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
        DATA_FILE.write_text(json.dumps(self.log, indent=2), encoding="utf-8")

    # ---------- game state ----------
    def setup(self) -> None:
        self.log = self.load_log()
        self.state = "menu"
        self.destination_index = 0
        self.phase = "takeoff"
        self.speed = 0.0
        self.altitude = 0.0
        self.heading = 0.0
        self.target_heading = 0.0
        self.throttle = 0.0
        self.pitch = 0.0
        self.distance = 0.0
        self.total_distance = 1.0
        self.autopilot = True
        self.flight_time = 0.0
        self.message = ""
        self.clouds = [(rand(0, 980), rand(40, 260), rand(18, 46)) for _ in range(16)]

    def start_flight(self, index: int) -> None:
        if not 0 <= index < len(DESTINATIONS):
            return
        self.destination_index = index
        self.total_distance = route_km(DESTINATIONS[index])
        self.distance = self.total_distance
        self.target_heading = bearing_deg(DESTINATIONS[index])
        self.heading = self.target_heading
        self.phase = "takeoff"
        self.speed = 0.0
        self.altitude = 0.0
        self.pitch = 0.0
        self.throttle = 0.85
        self.autopilot = True
        self.flight_time = 0.0
        self.message = ""
        self.state = "playing"

    # ---------- simulation ----------
    def update(self, dt: float) -> None:
        if self.state != "playing":
            return
        self.flight_time += dt
        destination = DESTINATIONS[self.destination_index]

        runway_altitude = destination[5]
        approach_start = self.total_distance * 0.18

        if self.autopilot:
            # The autopilot flies the whole route: take off, climb, cruise,
            # line up with the runway, then descend and flare for landing.
            if self.phase in ("takeoff", "climb"):
                self.throttle = 0.95
                target_altitude = CRUISE_ALTITUDE
            elif self.phase == "cruise":
                self.throttle = 0.80
                target_altitude = CRUISE_ALTITUDE
            elif self.phase == "approach":
                fraction = clamp(self.distance / max(1.0, approach_start), 0.0, 1.0)
                self.throttle = 0.22 + 0.50 * fraction
                target_altitude = runway_altitude + fraction * (
                    CRUISE_ALTITUDE - runway_altitude
                )
            else:  # landing
                self.throttle = 0.20
                target_altitude = runway_altitude
            self.altitude = lerp(self.altitude, target_altitude, dt * 1.1)
            self.heading = lerp(self.heading, self.target_heading, dt * 2.0)
        else:
            if self.pressed("w", "up"):
                self.throttle += 0.5 * dt
            if self.pressed("s", "down"):
                self.throttle -= 0.5 * dt
            if self.pressed("a", "left"):
                self.heading -= 28 * dt
            if self.pressed("d", "right"):
                self.heading += 28 * dt
            if self.pressed("q"):
                self.pitch -= 0.6 * dt
            if self.pressed("e"):
                self.pitch += 0.6 * dt
            self.heading = clamp(self.heading, self.target_heading - 90,
                                 self.target_heading + 90)
            # climb / descent comes from the pitch angle in manual mode
            self.altitude += self.pitch * self.speed * dt * 0.06
        self.throttle = clamp(self.throttle, 0.0, 1.0)
        self.pitch = clamp(self.pitch, -0.6, 0.6)
        self.altitude = clamp(self.altitude, 0.0, 12000)

        # Throttle drives airspeed toward its target (equilibrium = throttle*MAX_SPEED).
        self.speed += (self.throttle * MAX_SPEED - self.speed) * dt * 0.9
        self.speed = clamp(self.speed, 0.0, MAX_SPEED)

        # Forward progress: distance is in game-kilometres, compressed so a
        # full flight takes under a minute (speed/60 km per second).
        alignment = max(0.15, math.cos(math.radians(self.heading - self.target_heading)))
        self.distance -= self.speed * dt / 60.0 * alignment
        self.distance = max(0.0, self.distance)

        # phase machine
        if self.phase == "takeoff" and self.altitude > 250:
            self.phase = "climb"
        if self.phase == "climb" and self.altitude >= CRUISE_ALTITUDE - 20:
            self.phase = "cruise"
        if self.phase == "cruise" and self.distance < self.total_distance * 0.18:
            self.phase = "approach"
        if self.phase == "approach" and self.distance < 25:
            self.phase = "landing"

        if self.distance <= 0.5:
            if self.speed <= 260 and self.altitude <= destination[5] + 120:
                self.land()
            else:
                self.phase = "crashed"
                self.state = "over"
                self.message = "Too fast or too high on final approach — press R to try again."

    def land(self) -> None:
        self.phase = "landed"
        self.state = "won"
        destination = DESTINATIONS[self.destination_index]
        entry = {
            "from": HUB,
            "to": destination[1],
            "code": destination[0],
            "km": round(self.total_distance, 1),
            "seconds": round(self.flight_time, 1),
            "at": time.strftime("%Y-%m-%dT%H:%M:%S"),
        }
        self.log.insert(0, entry)
        self.log = self.log[:20]
        self.save_log()
        self.message = (f"{destination[1]} landed safely — flight logged "
                        f"({len(self.log)} in your log).")

    # ---------- input ----------
    def on_key_down(self, key: str) -> None:
        if key in "123456":
            self.start_flight(int(key) - 1)
        elif key == "c" and self.state == "playing":
            self.autopilot = not self.autopilot
        elif key == "r":
            self.setup()
        elif key == "escape":
            self.quit()

    # ---------- drawing ----------
    def draw_sky(self) -> None:
        self.rect(0, 0, self.width, self.height, "#87ceeb")
        self.rect(0, 380, self.width, self.height, "#6f8f5e")
        for x, y, r in self.clouds:
            drift = (x + self.flight_time * 8) % (self.width + 80) - 40
            self.circle(drift, y, r, "#ffffff")
            self.circle(drift + r * 0.7, y - r * 0.3, r * 0.8, "#ffffff")

    def draw_plane(self) -> None:
        cx = self.width / 2
        cy = 420 - (self.altitude / CRUISE_ALTITUDE) * 170
        tilt = (self.heading - self.target_heading) * 0.4
        self.polygon([
            (cx - 90, cy + tilt), (cx + 20, cy - 8 + tilt),
            (cx + 70, cy - 4 + tilt), (cx + 30, cy + 8 + tilt),
            (cx - 30, cy + 26 + tilt),
        ], "#ffffff")
        self.polygon([(cx - 10, cy - 4), (cx - 34, cy - 34), (cx - 18, cy - 34),
                      (cx + 6, cy - 4)], "#dbeafe")
        self.polygon([(cx - 10, cy + 4), (cx - 34, cy + 34), (cx - 18, cy + 34),
                      (cx + 6, cy + 4)], "#dbeafe")
        if self.throttle > 0.5 and self.state == "playing":
            for i in range(3):
                self.circle(cx - 100 - i * 26, cy + 4 + i * 2, 7 - i, "#ffffff")

    def draw_hud(self) -> None:
        self.panel(16, 16, 330, 178, "#ffffff")
        d = DESTINATIONS[self.destination_index]
        self.text(30, 28, "FLIGHT LOG", 22, "#0b1f3a")
        self.text(30, 58, f"{HUB} → {d[1]} ({d[0]})", 18, "#0f7c86")
        self.text(30, 88, f"Phase: {phase_label(self.phase)}", 17)
        self.text(30, 112, f"Speed: {round(self.speed):>4} km/h", 17)
        self.text(30, 136, f"Altitude: {round(self.altitude):>5} m", 17)
        self.text(30, 160, f"Distance: {round(self.distance):>5} km", 17)
        self.panel(self.width - 250, 16, 234, 110, "#ffffff")
        self.text(self.width - 236, 28,
                  f"Autopilot: {'ON' if self.autopilot else 'OFF'}", 18,
                  "#16a34a" if self.autopilot else "#ef4444")
        self.text(self.width - 236, 58, f"Throttle: {round(self.throttle * 100)}%", 17)
        self.text(self.width - 236, 84, "C toggle · W/S · A/D · Q/E", 13, "#64748b")

    def draw_menu(self) -> None:
        self.panel(self.width / 2 - 330, 70, 660, 470, "#ffffff")
        self.text(self.width / 2, 100, "Flight Log", 40, "#0b1f3a", "n")
        self.text(self.width / 2, 152, "Fly from New Delhi to six airports", 18,
                  "#64748b", "n", False)
        for index, dest in enumerate(DESTINATIONS, start=1):
            y = 195 + (index - 1) * 58
            self.rect(self.width / 2 - 290, y, self.width / 2 + 290, y + 48, "#eef7f6")
            self.text(self.width / 2 - 274, y + 8, f"{index}.  {dest[1]} ({dest[0]})", 19)
            self.text(self.width / 2 + 274, y + 10, f"{round(route_km(dest))} km", 16,
                      "#0f7c86", "ne")
        self.text(self.width / 2, 545, "Press 1-6 to fly · autopilot starts ON", 17,
                  "#0b1f3a", "n")
        self.text(self.width / 2, 575, f"Log entries: {len(self.log)}   ·   Esc quits", 14,
                  "#64748b", "n", False)

    def draw_result(self) -> None:
        self.panel(self.width / 2 - 300, 160, 600, 280, "#ffffff")
        self.text(self.width / 2, 195,
                  "Flight complete" if self.state == "won" else "Flight ended",
                  34, "#0b1f3a", "n")
        self.text(self.width / 2, 250, self.message, 18, "#1c2b3a", "n", False)
        self.text(self.width / 2, 320,
                  f"Time: {round(self.flight_time)} s · Distance: {round(self.total_distance)} km",
                  17, "#64748b", "n")
        self.text(self.width / 2, 380, "Press R for the menu · Esc to quit", 17,
                  "#0f7c86", "n")

    def draw(self) -> None:
        self.draw_sky()
        if self.state == "menu":
            self.draw_menu()
            return
        self.draw_plane()
        self.draw_hud()
        if self.state in ("won", "over"):
            self.draw_result()


if __name__ == "__main__":
    FlightGame().run()
