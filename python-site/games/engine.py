"""A tiny reusable 2-D game engine built on tkinter (standard library only).

Copy this file and subclass Game to make your own game:

    class MyGame(Game):
        def setup(self):
            self.x = 100
        def update(self, dt):
            if self.pressed("Left", "a"): self.x -= 200 * dt
        def draw(self):
            self.circle(self.x, 200, 20, "#f26b4e")
        def on_key_down(self, key):
            if key == "r": self.reset_game()

    MyGame("My game").run()

The engine gives you: a window + canvas, a fixed-timestep update loop,
keyboard state, text/shape drawing helpers, score/state helpers and a pause
flag. Everything else is yours to write.
"""
from __future__ import annotations

import math
import random
import time
import tkinter as tk
from typing import Iterable


# ---------- small maths helpers shared by every game ----------
def clamp(value: float, low: float, high: float) -> float:
    return low if value < low else high if value > high else value


def lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * clamp(t, 0.0, 1.0)


def rand(a: float, b: float) -> float:
    return a + random.random() * (b - a)


def randint(a: int, b: int) -> int:
    return random.randint(a, b)


def distance(x1: float, y1: float, x2: float, y2: float) -> float:
    return math.hypot(x2 - x1, y2 - y1)


class Game:
    """Base class for a tkinter canvas game."""

    def __init__(self, title: str, width: int = 960, height: int = 600,
                 background: str = "#87ceeb", fps: int = 60) -> None:
        self.title = title
        self.width = width
        self.height = height
        self.background = background
        self.step = 1.0 / fps
        self.state = "menu"       # menu | playing | paused | over | won
        self.score = 0
        self.best = 0
        self.keys: set[str] = set()
        self.root = tk.Tk()
        self.root.title(title)
        self.root.resizable(False, False)
        self.canvas = tk.Canvas(self.root, width=width, height=height,
                                highlightthickness=0, bg=background)
        self.canvas.pack()
        self.root.bind("<KeyPress>", self._key_press)
        self.root.bind("<KeyRelease>", self._key_release)
        self.canvas.focus_set()
        self._last = time.monotonic()
        self._accumulator = 0.0
        self._running = True

    # ---------- keys ----------
    @staticmethod
    def _normalise(event: tk.Event) -> str:
        key = (event.keysym or "").lower()
        char = (event.char or "").lower()
        return key if len(key) > 1 else (char or key)

    def _key_press(self, event: tk.Event) -> None:
        key = self._normalise(event)
        self.keys.add(key)
        self.on_key_down(key)

    def _key_release(self, event: tk.Event) -> None:
        self.keys.discard(self._normalise(event))

    def pressed(self, *keys: str) -> bool:
        """True if any of the given keys is currently held down."""
        return any(key in self.keys for key in keys)

    # ---------- hooks to override ----------
    def setup(self) -> None:
        """Called once before the loop starts."""

    def update(self, dt: float) -> None:
        """Advance the simulation by dt seconds."""

    def draw(self) -> None:
        """Draw the current frame on self.canvas."""

    def on_key_down(self, key: str) -> None:
        """Called once for each key press (use this for menus/restarts)."""

    # ---------- drawing helpers ----------
    def text(self, x: float, y: float, value: object, size: int = 20,
             color: str = "#0b1f3a", anchor: str = "nw", bold: bool = True) -> None:
        weight = "bold" if bold else "normal"
        self.canvas.create_text(x, y, text=str(value), fill=color, anchor=anchor,
                                font=("Segoe UI", size, weight))

    def rect(self, x1: float, y1: float, x2: float, y2: float,
             color: str, outline: str = "") -> None:
        self.canvas.create_rectangle(x1, y1, x2, y2, fill=color,
                                     outline=outline or color)

    def circle(self, x: float, y: float, radius: float, color: str,
               outline: str = "") -> None:
        self.canvas.create_oval(x - radius, y - radius, x + radius, y + radius,
                                fill=color, outline=outline or color)

    def line(self, x1: float, y1: float, x2: float, y2: float,
             color: str, width: int = 2) -> None:
        self.canvas.create_line(x1, y1, x2, y2, fill=color, width=width)

    def polygon(self, points: Iterable[tuple[float, float]], color: str) -> None:
        self.canvas.create_polygon(list(points), fill=color, outline=color)

    def panel(self, x: float, y: float, width: float, height: float,
              color: str = "#ffffff") -> None:
        self.rect(x, y, x + width, y + height, color)

    # ---------- loop ----------
    def reset_game(self) -> None:
        self.state = "menu"
        self.score = 0
        self.setup()

    def _loop(self) -> None:
        if not self._running:
            return
        now = time.monotonic()
        frame_time = min(now - self._last, 0.25)  # avoid a huge jump after tab switch
        self._last = now
        self._accumulator += frame_time
        while self._accumulator >= self.step:
            if self.state != "paused":
                self.update(self.step)
            self._accumulator -= self.step
        self.canvas.delete("all")
        self.draw()
        self.root.after(16, self._loop)

    def quit(self) -> None:
        self._running = False
        self.root.destroy()

    def run(self) -> None:
        self.setup()
        self._loop()
        self.root.mainloop()
