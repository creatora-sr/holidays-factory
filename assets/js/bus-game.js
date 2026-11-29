/* ============================================================
   Bus Drive — highway bus game (canvas 2D, pseudo-3D road)
   Holidays Factory · uses bus.png as the player's big bus
   ============================================================ */
(function () {
  "use strict";

  /* ---------------- DOM ---------------- */
  const root = document.getElementById("busRoot");
  const canvas = document.getElementById("busCanvas");
  if (!root || !canvas) return;
  const ctx = canvas.getContext("2d");

  const el = (id) => document.getElementById(id);
  const ui = {
    menu: el("busMenu"),
    hud: el("busHud"),
    pause: el("busPause"),
    over: el("busOver"),
    start: el("busStartBtn"),
    best: el("busBest"),
    level: el("busLevel"),
    kmh: el("busKmh"),
    dist: el("busDist"),
    score: el("busScore"),
    coins: el("busCoins"),
    pax: el("busPax"),
    lives: el("busLives"),
    horn: el("busHornBtn"),
    mute: el("busMuteBtn"),
    pauseBtn: el("busPauseBtn"),
    resume: el("busResumeBtn"),
    restart: el("busRestartBtn"),
    pauseMenu: el("busPauseMenuBtn"),
    overEyebrow: el("busOverEyebrow"),
    overTitle: el("busOverTitle"),
    overText: el("busOverText"),
    overDist: el("busOverDist"),
    overScore: el("busOverScore"),
    overCoins: el("busOverCoins"),
    overPax: el("busOverPax"),
    overLevel: el("busOverLevel"),
    overBest: el("busOverBest"),
    again: el("busAgainBtn"),
    overMenu: el("busOverMenuBtn"),
    touch: el("busTouch"),
  };

  /* ---------------- helpers ---------------- */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  /* ---------------- layout ---------------- */
  let W = 0, H = 0, dpr = 1, horizonY = 0, nearHalf = 0;
  function resize() {
    const r = root.getBoundingClientRect();
    W = Math.max(320, r.width);
    H = Math.max(360, r.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    horizonY = H * 0.36;
    nearHalf = W * 0.55;
  }
  window.addEventListener("resize", resize);

  /* ---------------- constants ---------------- */
  const ZS = 150;                       // perspective depth constant
  const LANES = [-0.66, 0, 0.66];       // lane centres in normalised road space
  const MAX_KMH = 110;                  // big bus top speed
  const KM_PER_UNIT = 0.00035;          // world units -> km
  const CAR_COLORS = ["#e05252", "#4a8fe0", "#f0a83c", "#5fbf6a", "#8f6fd8", "#f2f2f2", "#3cb8c8", "#e86fa4"];

  /* ---------------- state ---------------- */
  const G = {
    state: "menu",
    time: 0,
    camZ: 0, kmh: 0, offset: 0, steer: 0,
    score: 0, coins: 0, pax: 0, lives: 3, km: 0, level: 1,
    invuln: 0, shake: 0, flash: 0,
    cars: [], coinItems: [], stops: [], scenery: [],
    particles: [], floats: [], rings: [],
    carTimer: 0, coinTimer: 0,
    nextStopZ: 0, nextSceneryZ: 0,
    banner: null,
    honkCd: 0,
    best: 0,
  };

  const keys = { left: false, right: false, gas: false, brake: false };

  // bus photo crop (fractions of the image) — the bus itself
  const busImg = new Image();
  busImg.src = "bus.png";
  const BUS_CROP = { x: 0.17, y: 0.14, w: 0.69, h: 0.76 };

  // clouds
  const clouds = [];
  for (let i = 0; i < 6; i++) {
    clouds.push({ xf: Math.random(), yf: rand(0.06, 0.72), s: rand(0.55, 1.35), sp: rand(0.004, 0.012) });
  }

  /* ---------------- audio ---------------- */
  let AC = null, master = null, engGain = null, engOsc = null, engOsc2 = null, noiseBuf = null;
  let muted = false;

  function initAudio() {
    if (AC) {
      if (AC.state === "suspended") AC.resume();
      return;
    }
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      AC = new Ctor();
      master = AC.createGain();
      master.gain.value = muted ? 0 : 1;
      master.connect(AC.destination);

      const filter = AC.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 620;
      engGain = AC.createGain();
      engGain.gain.value = 0;
      engOsc = AC.createOscillator();
      engOsc.type = "sawtooth";
      engOsc.frequency.value = 60;
      engOsc2 = AC.createOscillator();
      engOsc2.type = "square";
      engOsc2.frequency.value = 30;
      engOsc.connect(filter);
      engOsc2.connect(filter);
      filter.connect(engGain);
      engGain.connect(master);
      engOsc.start();
      engOsc2.start();

      noiseBuf = AC.createBuffer(1, AC.sampleRate * 0.5, AC.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    } catch (e) { AC = null; }
  }

  function tone(opts) {
    if (!AC || muted) return;
    const o = opts || {};
    const t0 = AC.currentTime + (o.delay || 0);
    const osc = AC.createOscillator();
    const g = AC.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.freq || 440, t0);
    if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(o.slideTo, t0 + (o.dur || 0.2));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.12, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (o.dur || 0.2));
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + (o.dur || 0.2) + 0.05);
  }

  function noise(dur, vol) {
    if (!AC || muted || !noiseBuf) return;
    const src = AC.createBufferSource();
    src.buffer = noiseBuf;
    const g = AC.createGain();
    g.gain.value = vol || 0.3;
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
    const f = AC.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    src.connect(f); f.connect(g); g.connect(master);
    src.start();
    src.stop(AC.currentTime + dur);
  }

  const sfx = {
    coin() { tone({ freq: 950, slideTo: 1560, dur: 0.13, type: "triangle", vol: 0.16 }); },
    honk() {
      tone({ freq: 370, dur: 0.36, type: "square", vol: 0.1 });
      tone({ freq: 466, dur: 0.36, type: "square", vol: 0.09 });
    },
    crash() { noise(0.45, 0.4); tone({ freq: 150, slideTo: 45, dur: 0.4, type: "sawtooth", vol: 0.2 }); },
    board() {
      tone({ freq: 660, dur: 0.12, type: "triangle", vol: 0.14 });
      tone({ freq: 880, dur: 0.12, type: "triangle", vol: 0.14, delay: 0.11 });
      tone({ freq: 1180, dur: 0.2, type: "triangle", vol: 0.14, delay: 0.22 });
    },
    level() {
      [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, dur: 0.16, type: "square", vol: 0.1, delay: i * 0.1 }));
    },
    over() {
      [440, 370, 294, 220].forEach((f, i) => tone({ freq: f, dur: 0.24, type: "triangle", vol: 0.14, delay: i * 0.17 }));
    },
  };

  function setEngine() {
    if (!AC || !engGain) return;
    const playing = G.state === "playing";
    const t = AC.currentTime;
    engGain.gain.setTargetAtTime(playing && !muted ? 0.05 : 0, t, 0.12);
    engOsc.frequency.setTargetAtTime(52 + G.kmh * 1.5, t, 0.1);
    engOsc2.frequency.setTargetAtTime(26 + G.kmh * 0.75, t, 0.1);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 1;
    if (ui.mute) {
      ui.mute.textContent = muted ? "🔇 Muted" : "🔊 Sound";
      ui.mute.setAttribute("aria-pressed", muted ? "true" : "false");
    }
    setEngine();
  }

  /* ---------------- projection ---------------- */
  function tOf(rel) { return rel / (rel + ZS); }               // 0 = at camera, 1 = horizon
  function yOf(rel) { return H - tOf(rel) * (H - horizonY); }
  function scaleOf(rel) { return 1 - tOf(rel); }
  function halfWAt(rel) { const t = tOf(rel); return nearHalf * (1 - t) + 5 * t; }
  function curveShift(rel) {
    const f = 0.0016;
    return (Math.sin((G.camZ + rel) * f) - Math.sin(G.camZ * f)) * W * 0.16;
  }
  function roadCenter(rel) { return W / 2 + curveShift(rel); }

  /* ---------------- flow ---------------- */
  function show(node, on) { if (node) node.classList.toggle("hidden", !on); }

  function loadBest() {
    try { G.best = parseInt(localStorage.getItem("busGameBest") || "0", 10) || 0; } catch (e) { G.best = 0; }
    if (ui.best) ui.best.textContent = G.best;
  }
  function saveBest() {
    if (Math.floor(G.score) > G.best) {
      G.best = Math.floor(G.score);
      try { localStorage.setItem("busGameBest", String(G.best)); } catch (e) { /* ignore */ }
    }
    if (ui.best) ui.best.textContent = G.best;
  }

  function resetWorld() {
    G.camZ = 0; G.kmh = 40; G.offset = 0; G.steer = 0;
    G.score = 0; G.coins = 0; G.pax = 0; G.lives = 3; G.km = 0; G.level = 1;
    G.invuln = 0; G.shake = 0; G.flash = 0;
    G.cars.length = 0; G.coinItems.length = 0; G.stops.length = 0; G.scenery.length = 0;
    G.particles.length = 0; G.floats.length = 0; G.rings.length = 0;
    G.carTimer = 0.6; G.coinTimer = 1.4;
    G.nextStopZ = 700; G.nextSceneryZ = 0;
    G.banner = null; G.honkCd = 0;
    for (let z = 0; z < 900; z += rand(70, 130)) spawnSceneryAt(z);
    G.nextSceneryZ = 900;
    for (let i = 0; i < 3; i++) spawnCarAt(rand(300 + i * 140, 460 + i * 140));
  }

  function startGame() {
    initAudio();
    resetWorld();
    G.state = "playing";
    show(ui.menu, false); show(ui.pause, false); show(ui.over, false); show(ui.hud, true);
    updateHud();
    setEngine();
  }

  function toMenu() {
    G.state = "menu";
    show(ui.menu, true); show(ui.pause, false); show(ui.over, false); show(ui.hud, false);
    loadBest();
    setEngine();
  }

  function pauseGame() {
    if (G.state !== "playing") return;
    G.state = "paused";
    show(ui.pause, true);
    setEngine();
  }

  function resumeGame() {
    if (G.state !== "paused") return;
    G.state = "playing";
    show(ui.pause, false);
    initAudio();
    setEngine();
  }

  function gameOver() {
    G.state = "over";
    sfx.over();
    saveBest();
    const crashed = G.lives <= 0;
    if (ui.overEyebrow) ui.overEyebrow.textContent = crashed ? "💥 Bus damaged" : "🏁 Trip complete";
    if (ui.overTitle) ui.overTitle.textContent = crashed ? "Bus crash ho gaya!";
    if (ui.overText) ui.overText.textContent = crashed
      ? "Traffic mein thoda careful raho — dobara se try karo, aap kar loge!"
      : "Shandar drive! Aapne highway par khoob masti ki.";
    if (ui.overDist) ui.overDist.textContent = G.km.toFixed(2) + " km";
    if (ui.overScore) ui.overScore.textContent = Math.floor(G.score);
    if (ui.overCoins) ui.overCoins.textContent = G.coins;
    if (ui.overPax) ui.overPax.textContent = G.pax;
    if (ui.overLevel) ui.overLevel.textContent = G.level;
    if (ui.overBest) ui.overBest.textContent = G.best;
    show(ui.over, true);
    show(ui.hud, false);
    setEngine();
  }

  function updateHud() {
    if (ui.kmh) ui.kmh.textContent = Math.round(G.kmh) + " km/h";
    if (ui.dist) ui.dist.textContent = G.km.toFixed(2) + " km";
    if (ui.score) ui.score.textContent = Math.floor(G.score);
    if (ui.coins) ui.coins.textContent = G.coins;
    if (ui.pax) ui.pax.textContent = G.pax;
    if (ui.lives) ui.lives.textContent = "❤️".repeat(G.lives) + "🖤".repeat(Math.max(0, 3 - G.lives));
    if (ui.level) ui.level.textContent = G.level;
  }

  /* ---------------- spawning ---------------- */
  function spawnSceneryAt(z) {
    G.scenery.push({
      z: z,
      side: Math.random() < 0.5 ? -1 : 1,
      type: pick(["tree", "tree", "bush", "pole", "tree", "bush"]),
      seed: Math.random() * 100,
    });
  }

  function spawnCarAt(z, lane) {
    const free = LANES.filter((l) => !G.cars.some((c) => Math.abs(c.target - l) < 0.3 && Math.abs(c.z - z) < 150));
    const useLane = lane != null ? lane : free.length ? pick(free) : pick(LANES);
    const truck = Math.random() < 0.22;
    G.cars.push({
      z: z,
      offset: useLane,
      target: useLane,
      kmh: truck ? rand(42, 62) : rand(48, 82),
      type: truck ? "truck" : "car",
      color: truck ? "#e9edf1" : pick(CAR_COLORS),
      wFrac: truck ? 0.17 : 0.125,
      hFrac: truck ? 0.135 : 0.095,
      seed: Math.random() * 100,
      passed: false,
    });
  }

  function spawnCoinRun() {
    const lane = pick(LANES);
    const base = G.camZ + rand(360, 620);
    const n = randInt(2, 4);
    for (let i = 0; i < n; i++) {
      G.coinItems.push({ z: base + i * 36, offset: lane, got: false, phase: Math.random() * 6.28 });
    }
  }

  function spawnStop() {
    G.stops.push({
      z: G.nextStopZ,
      side: Math.random() < 0.5 ? -1 : 1,
      boarded: false,
      missed: false,
      pax: randInt(4, 12),
    });
    G.nextStopZ = G.camZ + rand(1500, 2200);
  }

  /* ---------------- effects ---------------- */
  function floatText(text, x, y, color, size) {
    G.floats.push({ text: text, x: x, y: y, color: color || "#fff", size: size || 22, life: 1.3, max: 1.3 });
  }

  function burst(x, y, color, n) {
    for (let i = 0; i < (n || 12); i++) {
      const a = rand(0, Math.PI * 2), sp = rand(60, 240);
      G.particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: rand(0.4, 0.9), max: 0.9, color: color, size: rand(3, 7),
      });
    }
  }

  function honk() {
    if (G.state !== "playing" || G.honkCd > 0) return;
    G.honkCd = 0.45;
    sfx.honk();
    const bx = W / 2 + G.offset * nearHalf * 0.98;
    G.rings.push({ x: bx, y: H - 40, r: 30, life: 0.6, max: 0.6 });
    G.rings.push({ x: bx, y: H - 40, r: 30, life: 0.6, max: 0.6, delay: 0.15 });
    let scared = 0;
    for (const c of G.cars) {
      const rel = c.z - G.camZ;
      if (rel > 0 && rel < 170 && Math.abs(c.offset - G.offset) < 0.75) {
        const away = c.offset >= G.offset ? 1 : -1;
        const next = clamp(c.offset + away * 0.66, -0.66, 0.66);
        if (Math.abs(next - c.offset) > 0.1) { c.target = next; scared++; }
      }
    }
    if (scared > 0) {
      G.score += 5;
      floatText("Beep! +5 📢", bx, H - 170, "#ffd34d", 20);
    }
  }

  function crash(car) {
    G.lives -= 1;
    G.invuln = 2.2;
    G.shake = 22;
    G.flash = 0.75;
    G.kmh = Math.min(G.kmh, 45);
    sfx.crash();
    const bx = W / 2 + G.offset * nearHalf * 0.98;
    burst(bx, H - 90, "#ffb03a", 22);
    burst(bx, H - 120, "#ff5a3c", 14);
    floatText("💥 Ouch!", bx, H - 200, "#ff7a5c", 34);
    if (car) car.z += 70;
    updateHud();
    if (G.lives <= 0) gameOver();
  }

  function onLevelUp() {
    G.banner = { title: "LEVEL " + G.level, sub: "Traffic badh gaya! 🚦", t: 2.1, max: 2.1 };
    sfx.level();
  }

  /* ---------------- update ---------------- */
  function update(dt) {
    G.time += dt;
    const playing = G.state === "playing";
    const moving = playing || G.state === "menu";

    if (G.shake > 0) G.shake = Math.max(0, G.shake - 45 * dt);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - 1.8 * dt);
    if (G.invuln > 0) G.invuln -= dt;
    if (G.honkCd > 0) G.honkCd -= dt;
    if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }

    if (playing) {
      // steering
      const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      G.offset = clamp(G.offset + dir * 1.45 * dt, -0.86, 0.86);
      G.steer = lerp(G.steer, dir, Math.min(1, dt * 8));

      // speed
      if (keys.brake) G.kmh -= 62 * dt;
      else G.kmh += (keys.gas ? 34 : 15) * dt;
      G.kmh = clamp(G.kmh, 0, MAX_KMH);

      // world progress
      G.camZ += G.kmh * 0.9 * dt;
      G.km = G.camZ * KM_PER_UNIT;
      G.score += G.kmh * dt * 0.4;

      const lvl = Math.floor(G.km / 1.5) + 1;
      if (lvl > G.level) { G.level = lvl; onLevelUp(); }

      updateHud();
    } else if (moving) {
      G.camZ += 45 * 0.9 * dt;
    }

    if (moving) {
      // scenery
      if (G.camZ + 760 > G.nextSceneryZ) {
        spawnSceneryAt(G.nextSceneryZ);
        G.nextSceneryZ += rand(65, 135);
      }
      G.scenery = G.scenery.filter((s) => s.z > G.camZ - 50);

      // traffic
      G.carTimer -= dt;
      const target = playing ? Math.min(3 + G.level, 9) : 4;
      if (G.carTimer <= 0 && G.cars.length < target) {
        spawnCarAt(G.camZ + rand(430, 660));
        G.carTimer = Math.max(0.55, 1.5 - G.level * 0.07) * rand(0.6, 1.4);
      }
      for (const c of G.cars) {
        c.z += c.kmh * 0.9 * dt;
        c.offset = lerp(c.offset, c.target, Math.min(1, dt * 2.6));
      }

      // coins
      G.coinTimer -= dt;
      if (G.coinTimer <= 0) { spawnCoinRun(); G.coinTimer = rand(2.4, 4.8); }
      for (const c of G.coinItems) if (c.z - G.camZ < -30) c.got = true;
      G.coinItems = G.coinItems.filter((c) => !c.got);

      // bus stops
      if (G.camZ + 640 > G.nextStopZ) spawnStop();
      G.stops = G.stops.filter((s) => s.z - G.camZ > -60);

      if (playing) {
        // star pickups
        for (const c of G.coinItems) {
          const rel = c.z - G.camZ;
          if (rel < 24 && rel > -12 && Math.abs(c.offset - G.offset) < 0.44) {
            c.got = true;
            G.coins += 1;
            G.score += 25;
            sfx.coin();
            const x = roadCenter(rel) + c.offset * halfWAt(rel);
            burst(x, yOf(rel) - 26, "#ffd34d", 8);
            floatText("+25 ⭐", x, yOf(rel) - 60, "#ffd34d", 22);
          }
        }

        // bus stops: slow down & pull over to board passengers
        for (const s of G.stops) {
          if (s.boarded || s.missed) continue;
          const rel = s.z - G.camZ;
          if (rel < 55 && rel > -12 && G.kmh < 40 && Math.abs(G.offset - s.side * 0.85) < 0.6) {
            s.boarded = true;
            G.pax += s.pax;
            G.score += 100;
            sfx.board();
            const x = roadCenter(rel) + s.side * halfWAt(rel) * 1.1;
            burst(x, yOf(rel) - 60, "#7ee08a", 14);
            floatText("+100 · " + s.pax + " passengers 🧳", x, yOf(rel) - 120, "#8ff0a0", 24);
          } else if (rel < -14) {
            s.missed = true;
            floatText("Bus stop chhoot gaya — ruko! 🚌", W / 2, horizonY + 70, "#ffd34d", 22);
          }
        }

        // collisions with traffic
        if (G.invuln <= 0) {
          const busHalf = busDrawW() * 0.5;
          for (const c of G.cars) {
            const rel = c.z - G.camZ;
            if (rel < 26 && rel > -14) {
              const thr = clamp((busHalf + c.wFrac * W * 0.5) / (1.32 * nearHalf), 0.2, 0.6);
              if (Math.abs(c.offset - G.offset) < thr) { crash(c); break; }
            }
          }
        }

        // overtakes
        for (const c of G.cars) {
          if (!c.passed && c.z - G.camZ < -18) {
            c.passed = true;
            G.score += 15;
          }
        }
      }

      G.cars = G.cars.filter((c) => c.z - G.camZ > -70);
    }

    // clouds drift
    for (const c of clouds) {
      c.xf -= (c.sp + (playing ? G.kmh * 0.00004 : 0)) * dt * 6;
      if (c.xf < -0.2) { c.xf = 1.2; c.yf = rand(0.06, 0.72); }
    }

    // particles / floats / rings
    for (const p of G.particles) {
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 340 * dt;
    }
    G.particles = G.particles.filter((p) => p.life > 0);
    for (const f of G.floats) { f.life -= dt; f.y -= 42 * dt; }
    G.floats = G.floats.filter((f) => f.life > 0);
    for (const r of G.rings) { r.life -= dt; r.r += 340 * dt; }
    G.rings = G.rings.filter((r) => r.life > 0);

    setEngine();
  }

  /* ---------------- drawing: scene ---------------- */
  function rrPath(x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, horizonY + 40);
    g.addColorStop(0, "#6ec1ef");
    g.addColorStop(0.7, "#a8dcf7");
    g.addColorStop(1, "#e3f4ff");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, horizonY + 44);

    // sun
    const sx = W * 0.78 + curveShift(900) * 0.15;
    const sy = horizonY * 0.3;
    const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 70);
    sg.addColorStop(0, "rgba(255,244,180,0.95)");
    sg.addColorStop(1, "rgba(255,244,180,0)");
    ctx.fillStyle = sg;
    ctx.beginPath(); ctx.arc(sx, sy, 70, 0, 6.2832); ctx.fill();
    ctx.fillStyle = "#ffe27a";
    ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 6.2832); ctx.fill();

    // clouds
    for (const c of clouds) {
      const x = c.xf * W, y = horizonY * c.yf + 8, s = c.s;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.beginPath();
      ctx.arc(x, y, 20 * s, 0, 6.2832);
      ctx.arc(x + 22 * s, y + 4 * s, 16 * s, 0, 6.2832);
      ctx.arc(x - 22 * s, y + 5 * s, 15 * s, 0, 6.2832);
      ctx.arc(x + 6 * s, y - 12 * s, 15 * s, 0, 6.2832);
      ctx.fill();
    }
  }

  function drawHills() {
    const hy = horizonY;
    const o1 = curveShift(750) * 0.5;
    ctx.fillStyle = "#69a86b";
    ctx.beginPath();
    ctx.moveTo(0, hy + 3);
    for (let x = 0; x <= W; x += 14) {
      ctx.lineTo(x, hy - 16 - Math.sin((x + o1) * 0.006) * 24 - Math.sin((x + o1) * 0.016 + 2) * 10);
    }
    ctx.lineTo(W, hy + 3);
    ctx.closePath(); ctx.fill();

    const o2 = curveShift(420) * 0.7;
    ctx.fillStyle = "#57975c";
    ctx.beginPath();
    ctx.moveTo(0, hy + 3);
    for (let x = 0; x <= W; x += 14) {
      ctx.lineTo(x, hy - 6 - Math.sin((x + o2) * 0.009 + 1.2) * 16 - Math.sin((x + o2) * 0.02 + 4) * 7);
    }
    ctx.lineTo(W, hy + 3);
    ctx.closePath(); ctx.fill();
  }

  function drawRoad() {
    const bottom = H;
    const span = bottom - horizonY;
    const step = 2;
    for (let y = Math.floor(horizonY); y <= bottom; y += step) {
      const t = (bottom - y) / span;                 // 0 at bottom, 1 at horizon
      const z = (ZS * t) / Math.max(0.004, 1 - t);
      const worldZ = G.camZ + z;
      const hw = nearHalf * (1 - t) + 5 * t;
      const cx = roadCenter(z);

      // grass
      ctx.fillStyle = (Math.floor(worldZ / 70) & 1) === 0 ? "#4fa74b" : "#489b44";
      ctx.fillRect(0, y, W, step);

      // asphalt
      ctx.fillStyle = (Math.floor(worldZ / 70) & 1) === 0 ? "#5a5f66" : "#565b62";
      ctx.fillRect(cx - hw, y, hw * 2, step);

      // rumble strips
      const rw = Math.max(2, hw * 0.055);
      ctx.fillStyle = (Math.floor(worldZ / 16) & 1) === 0 ? "#e9e9e9" : "#d64545";
      ctx.fillRect(cx - hw - rw, y, rw, step);
      ctx.fillRect(cx + hw, y, rw, step);

      // edge lines
      if (hw > 16) {
        const ew = Math.max(1, hw * 0.02);
        ctx.fillStyle = "#f7f7f7";
        ctx.fillRect(cx - hw * 0.95, y, ew, step);
        ctx.fillRect(cx + hw * 0.95 - ew, y, ew, step);
      }

      // lane dashes (3 lanes)
      if (hw > 30 && (Math.floor(worldZ / 30) & 1) === 0) {
        const dw = Math.max(1.5, hw * 0.016);
        ctx.fillStyle = "#f7f7f7";
        for (const b of [-0.33, 0.33]) {
          ctx.fillRect(cx + b * hw - dw / 2, y, dw, step);
        }
      }
    }

    // haze near horizon
    const hz = ctx.createLinearGradient(0, horizonY - 4, 0, horizonY + 70);
    hz.addColorStop(0, "rgba(214,238,252,0.95)");
    hz.addColorStop(1, "rgba(214,238,252,0)");
    ctx.fillStyle = hz;
    ctx.fillRect(0, horizonY - 4, W, 74);
  }

  /* ---------------- drawing: sprites ---------------- */
  function drawTree(s, x, y, scale) {
    const h = 150 * scale, w = 90 * scale;
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.4, h * 0.05, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = "#7a5230";
    ctx.fillRect(x - 6 * scale, y - h * 0.42, 12 * scale, h * 0.42);
    const shade = s.seed > 50 ? "#2f8f45" : "#37a04e";
    ctx.fillStyle = shade;
    ctx.beginPath(); ctx.arc(x, y - h * 0.62, w * 0.36, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(x - w * 0.26, y - h * 0.5, w * 0.28, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.26, y - h * 0.5, w * 0.28, 0, 6.2832); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath(); ctx.arc(x - w * 0.1, y - h * 0.72, w * 0.16, 0, 6.2832); ctx.fill();
  }

  function drawBush(s, x, y, scale) {
    const w = 62 * scale;
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.beginPath(); ctx.ellipse(x, y, w * 0.5, w * 0.12, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = "#3f9b52";
    ctx.beginPath(); ctx.arc(x, y - w * 0.3, w * 0.34, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(x - w * 0.3, y - w * 0.2, w * 0.26, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.arc(x + w * 0.3, y - w * 0.2, w * 0.26, 0, 6.2832); ctx.fill();
    ctx.fillStyle = "#e85f7a";
    ctx.beginPath(); ctx.arc(x + w * 0.1, y - w * 0.42, w * 0.07, 0, 6.2832); ctx.fill();
  }

  function drawPole(s, x, y, scale) {
    const h = 165 * scale;
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.beginPath(); ctx.ellipse(x, y, 12 * scale, 5 * scale, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = "#8d97a3";
    ctx.fillRect(x - 4 * scale, y - h, 8 * scale, h);
    ctx.fillStyle = "#ffd34d";
    ctx.fillRect(x - 4 * scale, y - h, 8 * scale, h * 0.14);
    ctx.fillStyle = "#c9d2db";
    ctx.fillRect(x - 4 * scale, y - h * 0.72, 26 * scale * s.side, 6 * scale);
  }

  function drawPerson(x, y, scale, shirt) {
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.beginPath(); ctx.ellipse(x, y, 11 * scale, 4 * scale, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = "#2c3e50";
    ctx.fillRect(x - 6 * scale, y - 16 * scale, 4.5 * scale, 16 * scale);
    ctx.fillRect(x + 1.5 * scale, y - 16 * scale, 4.5 * scale, 16 * scale);
    ctx.fillStyle = shirt;
    rrPath(x - 9 * scale, y - 36 * scale, 18 * scale, 22 * scale, 5 * scale);
    ctx.fill();
    ctx.fillStyle = "#f3c49b";
    ctx.beginPath(); ctx.arc(x, y - 43 * scale, 7.5 * scale, 0, 6.2832); ctx.fill();
    ctx.fillStyle = "#3b2f2f";
    ctx.beginPath(); ctx.arc(x, y - 46 * scale, 7 * scale, Math.PI, 6.2832); ctx.fill();
  }

  function drawStop(s) {
    const rel = s.z - G.camZ;
    if (rel < -60 || rel > 760) return;
    const scale = scaleOf(rel);
    if (scale < 0.03) return;
    const y = yOf(rel);
    const cx = roadCenter(rel);
    const hw = halfWAt(rel);
    const x = cx + s.side * hw * 1.12;

    // pole + sign
    ctx.fillStyle = "#9aa4b0";
    ctx.fillRect(x - 3 * scale, y - 78 * scale, 6 * scale, 78 * scale);
    ctx.fillStyle = "#12864a";
    rrPath(x - 34 * scale, y - 108 * scale, 68 * scale, 34 * scale, 7 * scale);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "800 " + Math.max(7, 17 * scale) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("BUS STOP", x, y - 91 * scale);

    // waiting passengers
    if (!s.boarded) {
      const shirts = ["#e05a7a", "#4a8fe0", "#f0a83c"];
      for (let i = 0; i < 3; i++) {
        drawPerson(x + s.side * (26 + i * 24) * scale, y, scale, shirts[i]);
      }
      // "stop here" hint
      if (rel < 300 && rel > 50) {
        const label = "🛑 Slow & stop here";
        ctx.font = "800 15px system-ui, sans-serif";
        const tw = ctx.measureText(label).width + 22;
        const lx = clamp(x, tw / 2 + 8, W - tw / 2 - 8);
        const ly = y - 132 * scale - 14;
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        rrPath(lx - tw / 2, ly - 16, tw, 32, 16); ctx.fill();
        ctx.fillStyle = "#0b1f3a";
        ctx.fillText(label, lx, ly + 1);
      }
    } else {
      // boarding tick
      ctx.font = "800 " + Math.max(9, 22 * scale) + "px system-ui, sans-serif";
      ctx.fillStyle = "#7ee08a";
      ctx.fillText("✓", x, y - 130 * scale);
    }
  }

  function drawCoin(c) {
    const rel = c.z - G.camZ;
    if (rel < -30 || rel > 760) return;
    const scale = scaleOf(rel);
    const y = yOf(rel) - (26 + Math.sin(G.time * 3 + c.phase) * 5) * scale;
    const x = roadCenter(rel) + c.offset * halfWAt(rel);
    const r = Math.max(3, 16 * scale);
    const spin = Math.max(0.18, Math.abs(Math.cos(G.time * 3 + c.phase)));

    ctx.save();
    ctx.shadowColor = "rgba(255,205,60,0.9)";
    ctx.shadowBlur = 14 * scale;
    ctx.fillStyle = "#ffcc33";
    ctx.beginPath();
    ctx.ellipse(x, y, r * spin, r, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#fff2b0";
    ctx.font = "800 " + Math.max(6, r * 1.25) + "px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("★", x, y + 1);
  }

  function drawCar(c) {
    const rel = c.z - G.camZ;
    if (rel < -45 || rel > 780) return;
    const scale = scaleOf(rel);
    if (scale < 0.035) return;
    const y = yOf(rel);
    const x = roadCenter(rel) + c.offset * halfWAt(rel);
    const w = c.wFrac * W * scale, h = c.hFrac * W * scale;
    const bob = Math.sin(G.time * 7 + c.seed) * 1.5 * scale;

    ctx.save();
    ctx.translate(x, y);

    // shadow
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.ellipse(0, 0, w * 0.55, h * 0.09, 0, 0, 6.2832); ctx.fill();
    ctx.translate(0, bob);

    // wheels
    ctx.fillStyle = "#1d2126";
    ctx.fillRect(-w * 0.5, -h * 0.2, w * 0.12, h * 0.2);
    ctx.fillRect(w * 0.38, -h * 0.2, w * 0.12, h * 0.2);

    if (c.type === "truck") {
      // cargo box
      ctx.fillStyle = "#eceff2";
      rrPath(-w * 0.47, -h, w * 0.94, h * 0.7, w * 0.06); ctx.fill();
      ctx.fillStyle = c.color === "#e9edf1" ? "#4a8fe0" : c.color;
      ctx.fillRect(-w * 0.47, -h * 0.72, w * 0.94, h * 0.1);
      // hazard stripes
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? "#e04a3a" : "#f5f5f5";
        ctx.fillRect(-w * 0.47 + i * (w * 0.156), -h * 0.36, w * 0.078, h * 0.07);
      }
      // cab
      ctx.fillStyle = "#cfd6dd";
      rrPath(-w * 0.4, -h * 0.3, w * 0.8, h * 0.26, w * 0.05); ctx.fill();
      ctx.fillStyle = "#1b2836";
      ctx.fillRect(-w * 0.3, -h * 0.26, w * 0.6, h * 0.1);
    } else {
      // body
      ctx.fillStyle = c.color;
      rrPath(-w * 0.5, -h * 0.94, w, h * 0.88, w * 0.14); ctx.fill();
      // roof
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      rrPath(-w * 0.4, -h, w * 0.8, h * 0.26, w * 0.1); ctx.fill();
      // rear window
      ctx.fillStyle = "#1b2836";
      rrPath(-w * 0.36, -h * 0.86, w * 0.72, h * 0.34, w * 0.07); ctx.fill();
      ctx.fillStyle = "rgba(160,215,245,0.5)";
      rrPath(-w * 0.32, -h * 0.83, w * 0.64, h * 0.1, w * 0.05); ctx.fill();
      // tail lights
      ctx.fillStyle = "#ff3b30";
      rrPath(-w * 0.46, -h * 0.46, w * 0.17, h * 0.14, w * 0.04); ctx.fill();
      rrPath(w * 0.29, -h * 0.46, w * 0.17, h * 0.14, w * 0.04); ctx.fill();
      // bumper + plate
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      rrPath(-w * 0.5, -h * 0.26, w, h * 0.16, w * 0.05); ctx.fill();
      ctx.fillStyle = "#f7f7f7";
      ctx.fillRect(-w * 0.1, -h * 0.24, w * 0.2, h * 0.1);
    }
    ctx.restore();
  }

  function busDrawW() {
    return clamp(W * 0.5, 240, 540);
  }

  function drawBus() {
    const bw = busDrawW();
    const crop = BUS_CROP;
    const sw = busImg.naturalWidth || 384;
    const sh = busImg.naturalHeight || 288;
    const bh = bw * ((sh * crop.h) / (sw * crop.w));

    let x = W / 2 + G.offset * nearHalf * 0.98;
    x = clamp(x, bw * 0.4, W - bw * 0.4);
    const bounce = Math.sin(G.time * 9) * 2.4 * (G.kmh / MAX_KMH) + (G.state === "menu" ? Math.sin(G.time * 2) * 2 : 0);
    const bottom = H - 4 + bounce;
    const tilt = G.steer * 0.05;

    // speed streaks
    if (G.state === "playing" && G.kmh > 65) {
      ctx.strokeStyle = "rgba(255,255,255," + (0.05 + (G.kmh - 65) / 400) + ")";
      ctx.lineWidth = 3;
      for (let i = 0; i < 7; i++) {
        const sy = horizonY + ((G.time * (300 + i * 60) + i * 140) % (H - horizonY));
        const side = i % 2 ? 1 : -1;
        ctx.beginPath();
        ctx.moveTo(x + side * bw * 0.55, sy);
        ctx.lineTo(x + side * (bw * 0.75 + 40), sy + 46);
        ctx.stroke();
      }
    }

    // ground shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(x, H - 6, bw * 0.42, 16, 0, 0, 6.2832);
    ctx.fill();

    ctx.save();
    ctx.globalAlpha = G.invuln > 0 ? 0.45 + 0.55 * Math.abs(Math.sin(G.time * 18)) : 1;
    ctx.translate(x, bottom);
    ctx.rotate(tilt);

    const dx = -bw / 2, dy = -bh;
    const r = bw * 0.09;

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    rrPath(dx, dy, bw, bh, r);
    ctx.fillStyle = "#0b1f3a";
    ctx.fill();
    ctx.restore();

    if (busImg.complete && busImg.naturalWidth) {
      ctx.save();
      rrPath(dx, dy, bw, bh, r);
      ctx.clip();
      ctx.drawImage(
        busImg,
        sw * crop.x, sh * crop.y, sw * crop.w, sh * crop.h,
        dx, dy, bw, bh
      );
      ctx.restore();
    }

    // white photo-frame border
    ctx.lineWidth = Math.max(4, bw * 0.014);
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    rrPath(dx, dy, bw, bh, r);
    ctx.stroke();

    ctx.restore();
  }

  function drawEffects() {
    // honk rings
    for (const g of G.rings) {
      const a = clamp(g.life / g.max, 0, 1);
      ctx.strokeStyle = "rgba(255,255,255," + a * 0.7 + ")";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // particles
    for (const p of G.particles) {
      ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // floating texts
    for (const f of G.floats) {
      const a = clamp(f.life / f.max, 0, 1);
      ctx.globalAlpha = a;
      ctx.font = "800 " + f.size + "px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(8,20,38,0.75)";
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawBanner() {
    if (!G.banner) return;
    const b = G.banner;
    const p = 1 - b.t / b.max;                 // 0 -> 1 over life
    const alpha = p < 0.15 ? p / 0.15 : p > 0.75 ? (1 - p) / 0.25 : 1;
    const pop = p < 0.2 ? 0.7 + (p / 0.2) * 0.3 : 1;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(W / 2, horizonY + (H - horizonY) * 0.34);
    ctx.scale(pop, pop);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "900 54px system-ui, sans-serif";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(8,20,38,0.8)";
    ctx.strokeText(b.title, 0, 0);
    ctx.fillStyle = "#ffd34d";
    ctx.fillText(b.title, 0, 0);
    ctx.font = "800 22px system-ui, sans-serif";
    ctx.strokeText(b.sub, 0, 46);
    ctx.fillStyle = "#fff";
    ctx.fillText(b.sub, 0, 46);
    ctx.restore();
  }

  function render() {
    ctx.save();
    if (G.shake > 0) {
      ctx.translate(rand(-G.shake, G.shake) * 0.4, rand(-G.shake, G.shake) * 0.4);
    }

    drawSky();
    drawHills();
    drawRoad();

    // sprites sorted far -> near
    const sprites = [];
    for (const s of G.scenery) sprites.push({ z: s.z, kind: "scenery", ref: s });
    for (const s of G.stops) sprites.push({ z: s.z, kind: "stop", ref: s });
    for (const c of G.coinItems) sprites.push({ z: c.z, kind: "coin", ref: c });
    for (const c of G.cars) sprites.push({ z: c.z, kind: "car", ref: c });
    sprites.sort((a, b) => b.z - a.z);

    for (const sp of sprites) {
      const rel = sp.z - G.camZ;
      if (rel < -70 || rel > 800) continue;
      if (sp.kind === "stop") drawStop(sp.ref);
      else if (sp.kind === "coin") drawCoin(sp.ref);
      else if (sp.kind === "car") drawCar(sp.ref);
      else {
        const scale = scaleOf(rel);
        if (scale < 0.04) continue;
        const y = yOf(rel);
        const x = roadCenter(rel) + sp.ref.side * halfWAt(rel) * 1.22;
        if (sp.ref.type === "tree") drawTree(sp.ref, x, y, scale);
        else if (sp.ref.type === "bush") drawBush(sp.ref, x, y, scale);
        else drawPole(sp.ref, x, y, scale);
      }
    }

    drawBus();
    drawEffects();
    drawBanner();

    // damage flash
    if (G.flash > 0) {
      ctx.fillStyle = "rgba(255,60,40," + G.flash * 0.45 + ")";
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  /* ---------------- loop ---------------- */
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    if (G.state !== "paused") update(dt);
    render();
    requestAnimationFrame(frame);
  }

  /* ---------------- input ---------------- */
  const GAME_CODES = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"];

  window.addEventListener("keydown", (e) => {
    const c = e.code;
    if (GAME_CODES.indexOf(c) !== -1 && G.state === "playing") e.preventDefault();
    if (c === "ArrowLeft" || c === "KeyA") keys.left = true;
    if (c === "ArrowRight" || c === "KeyD") keys.right = true;
    if (c === "ArrowUp" || c === "KeyW") keys.gas = true;
    if (c === "ArrowDown" || c === "KeyS") keys.brake = true;
    if ((c === "Space" || c === "KeyH") && !e.repeat) honk();
    if ((c === "KeyP" || c === "Escape") && !e.repeat) {
      if (G.state === "playing") pauseGame();
      else if (G.state === "paused") resumeGame();
    }
    if (c === "KeyM" && !e.repeat) toggleMute();
    if (c === "Enter" && !e.repeat) {
      if (G.state === "menu" || G.state === "over") startGame();
      else if (G.state === "paused") resumeGame();
    }
  });

  window.addEventListener("keyup", (e) => {
    const c = e.code;
    if (c === "ArrowLeft" || c === "KeyA") keys.left = false;
    if (c === "ArrowRight" || c === "KeyD") keys.right = false;
    if (c === "ArrowUp" || c === "KeyW") keys.gas = false;
    if (c === "ArrowDown" || c === "KeyS") keys.brake = false;
  });

  function clearKeys() { keys.left = keys.right = keys.gas = keys.brake = false; }
  window.addEventListener("blur", () => { clearKeys(); if (G.state === "playing") pauseGame(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && G.state === "playing") pauseGame();
  });

  // touch / pointer controls
  if (ui.touch) {
    ui.touch.querySelectorAll(".bus-tbtn").forEach((btn) => {
      const key = btn.getAttribute("data-key");
      const press = (e) => {
        e.preventDefault();
        initAudio();
        if (key === "horn") { honk(); return; }
        if (key === "gas") keys.gas = true;
        if (key === "brake") keys.brake = true;
        if (key === "left") keys.left = true;
        if (key === "right") keys.right = true;
      };
      const release = (e) => {
        e.preventDefault();
        if (key === "gas") keys.gas = false;
        if (key === "brake") keys.brake = false;
        if (key === "left") keys.left = false;
        if (key === "right") keys.right = false;
      };
      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
    });
  }

  /* ---------------- buttons ---------------- */
  if (ui.start) ui.start.addEventListener("click", startGame);
  if (ui.again) ui.again.addEventListener("click", startGame);
  if (ui.restart) ui.restart.addEventListener("click", startGame);
  if (ui.resume) ui.resume.addEventListener("click", resumeGame);
  if (ui.pauseBtn) ui.pauseBtn.addEventListener("click", pauseGame);
  if (ui.pauseMenu) ui.pauseMenu.addEventListener("click", toMenu);
  if (ui.overMenu) ui.overMenu.addEventListener("click", toMenu);
  if (ui.horn) ui.horn.addEventListener("click", () => { initAudio(); honk(); });
  if (ui.mute) ui.mute.addEventListener("click", () => { initAudio(); toggleMute(); });

  // swipe on canvas to steer (nice on phones)
  let swipeX = null;
  canvas.addEventListener("pointerdown", (e) => { swipeX = e.clientX; });
  canvas.addEventListener("pointermove", (e) => {
    if (swipeX === null || G.state !== "playing") return;
    const dx = e.clientX - swipeX;
    if (Math.abs(dx) > 6) {
      keys.left = dx < 0;
      keys.right = dx > 0;
      swipeX = e.clientX;
    }
  });
  const endSwipe = () => { swipeX = null; keys.left = keys.right = false; };
  canvas.addEventListener("pointerup", endSwipe);
  canvas.addEventListener("pointercancel", endSwipe);
  canvas.addEventListener("pointerleave", endSwipe);

  /* ---------------- boot ---------------- */
  resize();
  loadBest();
  resetWorld();
  show(ui.hud, false);
  show(ui.pause, false);
  show(ui.over, false);
  show(ui.menu, true);
  requestAnimationFrame(frame);
})();
