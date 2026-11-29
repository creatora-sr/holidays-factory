# Python games (same ideas as the browser games)

These are playable Python versions of the site's two games, written with
`tkinter` from the standard library. No `pip install` needed.

```powershell
cd "D:\atul tourism"
python python-site/games/launcher.py
# or directly:
python python-site/games/flight_game.py
python python-site/games/bus_game.py
```

| Browser game | Python file |
| --- | --- |
| `game.html` + `assets/js/game.js` (Three.js Flight Log) | `flight_game.py` |
| `bus-game.html` + `assets/js/bus-game.js` (coach bus highway game) | `bus_game.py` |
| Shared ideas behind both (loop, input, drawing, maths) | `engine.py` |
| Game picker | `launcher.py` |

Progress is saved locally:

- `data/flight_log.json` — completed flights (the Python version of the
  browser's `hf_flight_log` localStorage key).
- `data/bus_best.json` — best bus score (Python version of `hf_bus_best`).

## Controls

**Flight Log** — `1`-`6` choose a destination and start, `C` autopilot on/off,
`W`/`S` throttle, `A`/`D` steer, `Q`/`E` pitch, `R` menu, `Esc` quit.

**Highway Bus** — `←`/`→` or `A`/`D` steer, `↑`/`W` accelerate, `↓`/`S` brake,
`Space` (or `B`) request a stop: the bus brakes at the next sign, passengers
board and take seats inside the bus, then it pulls away again.
`H` horn, `P` pause, `Enter`/`R` start or restart, `Esc` quit.

## Build your own game

`engine.py` is the reusable part. Copy it and subclass `Game`:

```python
from engine import Game, clamp, lerp, rand

class CatchGame(Game):
    def setup(self):
        self.state = "playing"
        self.x = self.width / 2
        self.score = 0

    def update(self, dt):
        if self.pressed("left", "a"): self.x -= 300 * dt
        if self.pressed("right", "d"): self.x += 300 * dt
        self.x = clamp(self.x, 20, self.width - 20)
        self.score += dt

    def draw(self):
        self.circle(self.x, self.height - 60, 22, "#f26b4e")
        self.text(20, 20, f"Score: {int(self.score)}", 22)

    def on_key_down(self, key):
        if key == "r": self.setup()

CatchGame("Catch").run()
```

The engine gives you a `canvas`, a fixed-timestep `update(dt)`, a `draw()`
frame, held-key state via `pressed()`, drawing helpers (`rect`, `circle`,
`line`, `polygon`, `text`, `panel`) and `state`/`score` fields. Add your own
sprites, collisions and save files — that is the whole recipe.
