"""Highway Bus — a Python/tkinter version of the 3D coach-bus game.

Drive a coach on a three-lane highway, pick up passengers at bus stops,
collect coins, dodge traffic and level up as the kilometres roll by.

    python python-site/games/bus_game.py

Controls
  Left / Right  or  A / D     steer
  Up / W                     accelerate
  Down / S                   brake
  H                          horn
  P                          pause / resume
  Enter                      start
  R                          restart
  Esc                        quit
"""
from __future__ import annotations

import json
from pathlib import Path

from engine import Game, clamp, lerp, rand, randint

DATA_FILE = Path(__file__).resolve().parent.parent.parent / "data" / "bus_best.json"
LANES = (-4.8, 0.0, 4.8)
MAX_KMH = 110
BUS_L = 13
BUS_W = 2.6
HORIZON = 210


class BusGame(Game):
    def __init__(self) -> None:
        super().__init__("Holidays Factory — Highway Bus", 980, 620, "#8ecae6")
        self.best = self.load_best()

    def load_best(self) -> int:
        try:
            return int(json.loads(DATA_FILE.read_text(encoding="utf-8")).get("best", 0))
        except (OSError, ValueError, json.JSONDecodeError):
            return 0

    def save_best(self) -> None:
        if int(self.score) > self.best:
            self.best = int(self.score)
            DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
            DATA_FILE.write_text(json.dumps({"best": self.best}), encoding="utf-8")

    # ---------- state ----------
    def setup(self) -> None:
        self.state = "menu"
        self.score = 0.0
        self.bus_z = 0.0
        self.kmh = 40.0
        self.x = 0.0
        self.steer = 0.0
        self.vx = 0.0
        self.coins = 0
        self.pax = 0
        self.lives = 3
        self.km = 0.0
        self.level = 1
        self.invuln = 0.0
        self.horn_cooldown = 0.0
        self.time = 0.0
        self.car_timer = 1.0
        self.banner: tuple[str, float] | None = None
        self.message = ""
        self.cars: list[dict] = []
        self.coin_items: list[dict] = []
        self.stops: list[dict] = []
        for index in range(4):
            self.stops.append({"z": -(350 + index * 850), "boarded": False, "missed": False})
            self.coin_items.append({"x": rand(-4.5, 4.5), "z": -(220 + index * 520),
                                    "taken": False})
        self.trees = [(rand(-40, -9), rand(-900, 60)) for _ in range(24)]

    def start_game(self) -> None:
        self.setup()
        self.state = "playing"
        self.kmh = 40.0
        self.banner = ("LEVEL 1 — GO!", 2.0)

    # ---------- helpers ----------
    def project(self, x: float, z: float) -> tuple[float, float, float]:
        """Convert a world position to screen x/y plus a perspective scale."""
        ahead = clamp((-z + self.bus_z) / 260.0, 0.0, 1.0)
        scale = 1.0 - ahead * 0.82
        sx = self.width / 2 + x * scale * 78
        sy = self.height - (self.height - HORIZON) * ahead
        return sx, sy, scale

    def spawn_car(self) -> None:
        if len(self.cars) >= min(3 + self.level, 9):
            return
        lane = LANES[randint(0, 2)]
        self.cars.append({"x": lane, "z": self.bus_z - rand(130, 280),
                          "mps": rand(13, 24), "passed": False})

    # ---------- simulation ----------
    def update(self, dt: float) -> None:
        self.time += dt
        if self.invuln > 0:
            self.invuln -= dt
        if self.horn_cooldown > 0:
            self.horn_cooldown -= dt
        if self.banner:
            remaining = self.banner[1] - dt
            self.banner = (self.banner[0], remaining) if remaining > 0 else None

        if self.state == "menu":
            self.bus_z -= (9 / 3.6) * dt
            self.recycle()
            return
        if self.state in ("over", "won", "paused"):
            return

        direction = (1 if self.pressed("right", "d") else 0) - \
                    (1 if self.pressed("left", "a") else 0)
        self.steer = lerp(self.steer, direction, dt * 7)
        self.vx = lerp(self.vx, direction * 7.5, dt * 6)
        self.x = clamp(self.x + self.vx * dt, -5.4, 5.4)

        if self.pressed("s", "down"):
            self.kmh -= 62 * dt
        else:
            self.kmh += (34 if self.pressed("w", "up") else 15) * dt
            if not self.pressed("w", "up"):
                stop_crawl = any(
                    not stop["boarded"] and not stop["missed"] and
                    -70 < stop["z"] - self.bus_z < 6
                    for stop in self.stops
                )
                if stop_crawl and self.kmh > 38:
                    self.kmh = 38
        self.kmh = clamp(self.kmh, 0, MAX_KMH)

        self.bus_z -= (self.kmh / 3.6) * dt
        self.km = max(0.0, -self.bus_z) / 1000
        self.score += self.kmh * dt * 0.4

        new_level = int(self.km / 1.5) + 1
        if new_level > self.level:
            self.level = new_level
            self.banner = (f"LEVEL {self.level} — traffic increases!", 2.1)

        # bus stops: crawl past the sign to board passengers
        for stop in self.stops:
            dz = stop["z"] - self.bus_z
            if stop["boarded"] or stop["missed"]:
                continue
            if -70 < dz < 6 and self.kmh < 45:
                stop["boarded"] = True
                self.pax += randint(2, 5)
                self.score += 120
                self.banner = (f"+{self.pax} passengers aboard", 1.6)
            elif dz > 8:
                stop["missed"] = True

        # coins
        for item in self.coin_items:
            if item["taken"]:
                continue
            if abs(item["z"] - self.bus_z) < 10 and abs(item["x"] - self.x) < 2.6:
                item["taken"] = True
                self.coins += 1
                self.score += 50

        # traffic
        self.car_timer -= dt
        if self.car_timer <= 0:
            self.spawn_car()
            self.car_timer = max(0.6, 1.6 - self.level * 0.08) * rand(0.6, 1.4)
        for car in self.cars:
            car["z"] += car["mps"] * dt
            if self.invuln <= 0 and abs(car["z"] - self.bus_z) < 12 \
                    and abs(car["x"] - self.x) < 3.0:
                self.lives -= 1
                self.invuln = 1.6
                self.score = max(0, self.score - 100)
                self.banner = ("Ouch! -1 life", 1.4)
                if self.lives <= 0:
                    self.save_best()
                    self.state = "over"
                    self.message = (f"Game over at {self.km:.2f} km · "
                                    f"score {int(self.score)} · best {self.best}")
        self.cars = [car for car in self.cars if car["z"] > self.bus_z - 900]
        self.recycle()

    def recycle(self) -> None:
        """Move used items back in front of the bus so the road never ends."""
        for stop in self.stops:
            if stop["z"] - self.bus_z > 60 or (stop["boarded"] or stop["missed"]) \
                    and stop["z"] - self.bus_z > -100:
                stop["z"] -= 3400
                stop["boarded"] = stop["missed"] = False
        for item in self.coin_items:
            if item["taken"] or item["z"] - self.bus_z > 40:
                item["taken"] = False
                item["z"] = self.bus_z - rand(180, 700)
                item["x"] = rand(-4.5, 4.5)
        self.trees = [(x, z) for x, z in self.trees if z - self.bus_z > -200]
        while len(self.trees) < 24:
            self.trees.append((rand(-40, -9), self.bus_z - rand(200, 1000)))

    # ---------- input ----------
    def on_key_down(self, key: str) -> None:
        if key == "return":
            if self.state in ("menu", "over", "won"):
                self.start_game()
        elif key == "r":
            self.start_game()
        elif key == "p":
            if self.state == "playing":
                self.state = "paused"
            elif self.state == "paused":
                self.state = "playing"
        elif key == "h" and self.state == "playing" and self.horn_cooldown <= 0:
            self.horn_cooldown = 0.6
            if any(0 < car["z"] - self.bus_z < 60 for car in self.cars):
                self.score += 5
        elif key == "escape":
            self.save_best()
            self.quit()

    # ---------- drawing ----------
    def draw_road(self) -> None:
        self.rect(0, 0, self.width, HORIZON, "#8ecae6")
        self.rect(0, 150, self.width, HORIZON, "#7fb069")
        self.polygon([(self.width / 2 - 520, HORIZON),
                      (self.width / 2 + 520, HORIZON),
                      (self.width + 260, self.height), (-260, self.height)], "#3a3a44")
        for lane in (-2.4, 2.4):
            self.line(self.width / 2 + lane * 22, HORIZON,
                      self.width / 2 + lane * 230, self.height, "#f4f4f4", 3)
        offset = (-self.bus_z * 3) % 90
        for y in range(HORIZON + int(offset), self.height, 90):
            t = (y - HORIZON) / (self.height - HORIZON)
            half = 18 + t * 200
            self.line(self.width / 2 - half, y, self.width / 2 - half + 12, y, "#ffffff", 2)
            self.line(self.width / 2 + half, y, self.width / 2 + half + 12, y, "#ffffff", 2)

    def draw_world(self) -> None:
        for x, z in self.trees:
            sx, sy, scale = self.project(x, z)
            if HORIZON < sy < self.height and scale > 0.12:
                self.rect(sx - 3 * scale, sy - 26 * scale, sx + 3 * scale, sy, "#6b4423")
                self.circle(sx, sy - 34 * scale, 18 * scale, "#2f7f4f")
        for stop in self.stops:
            sx, sy, scale = self.project(-8.5, stop["z"])
            if HORIZON < sy < self.height and scale > 0.12:
                color = "#16a34a" if stop["boarded"] else \
                        ("#ef4444" if stop["missed"] else "#2563eb")
                self.rect(sx, sy - 42 * scale, sx + 8 * scale, sy, "#6b7280")
                self.rect(sx - 6 * scale, sy - 58 * scale,
                          sx + 26 * scale, sy - 34 * scale, color)
                self.text(sx, sy - 54 * scale, "BUS", 10, "#ffffff", "nw", False)
        for item in self.coin_items:
            if item["taken"]:
                continue
            sx, sy, scale = self.project(item["x"], item["z"])
            if HORIZON < sy < self.height and scale > 0.12:
                self.circle(sx, sy - 10 * scale, 9 * scale, "#facc15", "#b45309")
        for car in self.cars:
            sx, sy, scale = self.project(car["x"], car["z"])
            if HORIZON < sy < self.height and scale > 0.12:
                w, h = 34 * scale, 52 * scale
                self.rect(sx - w / 2, sy - h, sx + w / 2, sy, "#e05252")
                self.rect(sx - w / 2 + 3 * scale, sy - h * 0.6,
                          sx + w / 2 - 3 * scale, sy - h * 0.35, "#bae6fd")

    def draw_bus(self) -> None:
        x = self.width / 2 + self.x * 78
        y = self.height - 30
        w = 76 + abs(self.steer) * 8
        h = 128
        if self.invuln > 0 and int(self.time * 14) % 2 == 0:
            return
        self.rect(x - w / 2, y - h, x + w / 2, y, "#f8fafc", "#0b1f3a")
        self.rect(x - w / 2 + 6, y - h + 14, x + w / 2 - 6, y - h + 56, "#38bdf8")
        self.rect(x - w / 2, y - h + 10, x + w / 2, y - h + 22, "#f26b4e")
        self.rect(x - w / 2 - 4, y - 26, x - w / 2 + 6, y - 4, "#1f2937")
        self.rect(x + w / 2 - 6, y - 26, x + w / 2 + 4, y - 4, "#1f2937")
        self.circle(x - w / 2 + 14, y - 4, 12, "#111827")
        self.circle(x + w / 2 - 14, y - 4, 12, "#111827")

    def draw_hud(self) -> None:
        self.panel(14, 14, 300, 150, "#ffffff")
        self.text(28, 24, "HIGHWAY BUS", 22, "#0b1f3a")
        self.text(28, 56, f"Score: {int(self.score)}   Best: {self.best}", 17)
        self.text(28, 82, f"Speed: {round(self.kmh)} km/h   Level: {self.level}", 17)
        self.text(28, 108, f"Lives: {'♥' * self.lives}   Passengers: {self.pax}", 17,
                  "#ef4444" if self.lives <= 1 else "#1c2b3a")
        self.text(28, 134, f"Coins: {self.coins}   Distance: {self.km:.2f} km", 15,
                  "#64748b", "nw", False)

    def draw_overlay(self, title: str, subtitle: str) -> None:
        self.panel(self.width / 2 - 300, 180, 600, 250, "#ffffff")
        self.text(self.width / 2, 215, title, 38, "#0b1f3a", "n")
        self.text(self.width / 2, 275, subtitle, 18, "#64748b", "n", False)
        self.text(self.width / 2, 335, "Enter / R to start · arrows or A/D to steer",
                  17, "#0f7c86", "n")
        self.text(self.width / 2, 380, "W gas · S brake · H horn · P pause · Esc quit",
                  15, "#64748b", "n", False)

    def draw(self) -> None:
        self.draw_road()
        self.draw_world()
        self.draw_bus()
        self.draw_hud()
        if self.banner:
            self.panel(self.width / 2 - 230, 120, 460, 52, "#0b1f3a")
            self.text(self.width / 2, 134, self.banner[0], 21, "#ffffff", "n")
        if self.state == "menu":
            self.draw_overlay("Highway Bus", "Pick up passengers, dodge traffic, level up.")
        elif self.state == "paused":
            self.draw_overlay("Paused", "Press P to continue.")
        elif self.state == "over":
            self.draw_overlay("Game over", self.message)


if __name__ == "__main__":
    BusGame().run()
