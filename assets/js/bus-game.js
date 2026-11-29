/* ============================================================
   Bus Drive — Three.js highway bus game
   Holidays Factory · big 3D coach bus, traffic, bus stops,
   stars and roadside billboards showing bus.png
   ============================================================ */
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const root = $("busRoot");
  const fxCanvas = $("busFx");
  if (!root || !fxCanvas) return;
  const fxCtx = fxCanvas.getContext("2d");

  const ui = {
    menu: $("busMenu"),
    hud: $("busHud"),
    pause: $("busPause"),
    over: $("busOver"),
    start: $("busStartBtn"),
    best: $("busBest"),
    level: $("busLevel"),
    kmh: $("busKmh"),
    dist: $("busDist"),
    score: $("busScore"),
    coins: $("busCoins"),
    pax: $("busPax"),
    lives: $("busLives"),
    horn: $("busHornBtn"),
    stopBtn: $("busStopBtn"),
    mute: $("busMuteBtn"),
    pauseBtn: $("busPauseBtn"),
    camBtn: $("busCamBtn"),
    camLabel: $("busCamLabel"),
    resume: $("busResumeBtn"),
    restart: $("busRestartBtn"),
    pauseMenu: $("busPauseMenuBtn"),
    overEyebrow: $("busOverEyebrow"),
    overTitle: $("busOverTitle"),
    overText: $("busOverText"),
    overDist: $("busOverDist"),
    overScore: $("busOverScore"),
    overCoins: $("busOverCoins"),
    overPax: $("busOverPax"),
    overLevel: $("busOverLevel"),
    overBest: $("busOverBest"),
    again: $("busAgainBtn"),
    overMenu: $("busOverMenuBtn"),
    touch: $("busTouch"),
    lede: document.querySelector(".bus-panel .game-lede"),
  };

  // graceful fallback when THREE.js did not load
  if (typeof THREE === "undefined") {
    if (ui.lede) ui.lede.innerHTML = "3D game load nahi ho paya — <strong>assets/js/three.min.js</strong> check karo aur page refresh karo.";
    if (ui.start) ui.start.disabled = true;
    return;
  }

  /* ---------------- helpers ---------------- */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);
  const randInt = (a, b) => Math.floor(rand(a, b + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  /* ---------------- layout ---------------- */
  let W = 0, H = 0, dpr = 1;
  function resize() {
    W = Math.max(320, root.clientWidth);
    H = Math.max(320, root.clientHeight);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.round(W * dpr);
    fxCanvas.height = Math.round(H * dpr);
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (renderer) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(W, H, false);
    }
    if (camera) {
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
    }
  }
  window.addEventListener("resize", resize);

  /* ---------------- game constants ---------------- */
  const ROAD_W = 14.4;                 // metres
  const LANES_X = [-4.8, 0, 4.8];
  const SEG_LEN = 60, SEG_COUNT = 20;  // 1200 m of road
  const MAX_KMH = 110;
  const BUS_L = 13, BUS_W = 2.6;
  const CAR_COLORS = [0xe05252, 0x4a8fe0, 0xf0a83c, 0x5fbf6a, 0x8f6fd8, 0xf0f0f0, 0x3cb8c8, 0xe86fa4];

  /* ---------------- state ---------------- */
  const G = {
    state: "menu",
    time: 0,
    busZ: 0, kmh: 0, x: 0, steer: 0, vx: 0,
    score: 0, coins: 0, pax: 0, lives: 3, km: 0, level: 1,
    invuln: 0, shake: 0, flash: 0,
    carTimer: 0, coinTimer: 0, nextStopZ: 0,
    banner: null, honkCd: 0, best: 0,
    warning: false,
    stopRequest: false,
    camMode: 0,
    autoStop: null,     // { stop, t } — "Stop & Board" assist
    stopHint: null,     // nearest bus stop ahead (for the on-screen prompt)
  };

  const keys = { left: false, right: false, gas: false, brake: false };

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

  function tone(o) {
    if (!AC || muted) return;
    const opt = o || {};
    const t0 = AC.currentTime + (opt.delay || 0);
    const osc = AC.createOscillator();
    const g = AC.createGain();
    osc.type = opt.type || "sine";
    osc.frequency.setValueAtTime(opt.freq || 440, t0);
    if (opt.slideTo) osc.frequency.exponentialRampToValueAtTime(opt.slideTo, t0 + (opt.dur || 0.2));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(opt.vol || 0.12, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (opt.dur || 0.2));
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + (opt.dur || 0.2) + 0.05);
  }

  function noiseSound(dur, vol) {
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
    crash() { noiseSound(0.45, 0.4); tone({ freq: 150, slideTo: 45, dur: 0.4, type: "sawtooth", vol: 0.2 }); },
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

  /* ---------------- effects (2D overlay) ---------------- */
  const floats = [], particles = [], rings = [];

  function project(x, y, z) {
    if (!camera) return null;
    _proj.set(x, y, z);
    _proj.project(camera);
    if (_proj.z > 1) return null;
    return { x: (_proj.x * 0.5 + 0.5) * W, y: (-_proj.y * 0.5 + 0.5) * H };
  }

  function floatText(text, world, color, size) {
    const p = world ? project(world.x, world.y, world.z) : null;
    const s = p || { x: W / 2, y: H * 0.55 };
    floats.push({ text: text, x: s.x, y: s.y, color: color || "#fff", size: size || 22, life: 1.3, max: 1.3 });
  }

  function burst(world, color, n) {
    const p = world ? project(world.x, world.y, world.z) : null;
    const s = p || { x: W / 2, y: H * 0.7 };
    for (let i = 0; i < (n || 12); i++) {
      const a = rand(0, Math.PI * 2), sp = rand(70, 250);
      particles.push({
        x: s.x, y: s.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: rand(0.4, 0.9), max: 0.9, color: color, size: rand(3, 7),
      });
    }
  }

  /* ---------------- THREE: renderer / scene ---------------- */
  let renderer = null, scene = null, camera = null;
  let busGroup = null, busWheels = [], busSeatHeads = [], sunSprite = null;
  const _proj = new THREE.Vector3();

  const pools = {
    segs: [], trees: [], bushes: [], poles: [], hills: [], clouds: [],
    billboards: [], stops: [], coins: [], cars: [],
  };

  function canvasTex(w, h, draw) {
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = renderer ? renderer.capabilities.getMaxAnisotropy() : 1;
    return t;
  }

  function textTexture(text, bg, fg) {
    return canvasTex(512, 128, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = fg;
      g.font = "800 66px system-ui, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, w / 2, h / 2 + 2);
    });
  }

  function roadTexture() {
    return canvasTex(256, 1024, (g, w, h) => {
      const pxM = w / ROAD_W, pyM = h / SEG_LEN;
      const xOf = (m) => (m + ROAD_W / 2) * pxM;
      g.fillStyle = "#55585e";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) {
        g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.08)";
        const s = Math.random() * 2 + 0.6;
        g.fillRect(Math.random() * w, Math.random() * h, s, s);
      }
      // tyre wear bands
      LANES_X.forEach((lx) => {
        g.fillStyle = "rgba(0,0,0,0.10)";
        g.fillRect(xOf(lx - 1.1), 0, 0.5 * pxM, h);
        g.fillRect(xOf(lx + 0.6), 0, 0.5 * pxM, h);
      });
      // edge lines
      g.fillStyle = "#f5f5f5";
      g.fillRect(xOf(-6.75), 0, 0.2 * pxM, h);
      g.fillRect(xOf(6.55), 0, 0.2 * pxM, h);
      // rumble strips (3 m alternating)
      for (let k = 0; k < SEG_LEN / 3; k++) {
        g.fillStyle = k % 2 ? "#d64545" : "#eeeeee";
        g.fillRect(xOf(-7.2), k * 3 * pyM, 0.45 * pxM, 3 * pyM);
        g.fillRect(xOf(6.75), k * 3 * pyM, 0.45 * pxM, 3 * pyM);
      }
      // lane dashes (3 m on / 3 m off)
      g.fillStyle = "#f7f7f7";
      for (let k = 0; k < SEG_LEN / 6; k++) {
        g.fillRect(xOf(-2.48), k * 6 * pyM, 0.16 * pxM, 3 * pyM);
        g.fillRect(xOf(2.32), k * 6 * pyM, 0.16 * pxM, 3 * pyM);
      }
    });
  }

  function groundTexture() {
    const t = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#4f9b4a";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = Math.random() < 0.5 ? "rgba(40,120,50,0.5)" : "rgba(130,200,110,0.4)";
        g.fillRect(Math.random() * w, Math.random() * h, 2, Math.random() * 5 + 2);
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(500, 500);
    return t;
  }

  /* ---------------- builders ---------------- */
  const mat = {
    busBody: new THREE.MeshLambertMaterial({ color: 0x0e1013 }),
    busUpper: new THREE.MeshLambertMaterial({ color: 0x14171c }),
    busRoof: new THREE.MeshLambertMaterial({ color: 0x1a1e23 }),
    glass: new THREE.MeshPhongMaterial({ color: 0x0d1a26, shininess: 100, specular: 0x9fd8ff, transparent: true, opacity: 0.92 }),
    sideGlass: new THREE.MeshPhongMaterial({ color: 0x16242f, shininess: 100, specular: 0x9fd8ff, transparent: true, opacity: 0.7 }),
    paxHead: new THREE.MeshBasicMaterial({ color: 0xf0c9a0 }),
    red: new THREE.MeshLambertMaterial({ color: 0xc0392b }),
    tyre: new THREE.MeshLambertMaterial({ color: 0x14161a }),
    hub: new THREE.MeshPhongMaterial({ color: 0xb9c2cb, shininess: 70 }),
    headlight: new THREE.MeshBasicMaterial({ color: 0xfff4c8 }),
    taillight: new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
    dark: new THREE.MeshLambertMaterial({ color: 0x0f1114 }),
    pole: new THREE.MeshLambertMaterial({ color: 0x9aa4b0 }),
    trunk: new THREE.MeshLambertMaterial({ color: 0x7a5230 }),
    leaf1: new THREE.MeshLambertMaterial({ color: 0x2f8f45 }),
    leaf2: new THREE.MeshLambertMaterial({ color: 0x37a04e }),
    bush: new THREE.MeshLambertMaterial({ color: 0x3f9b52 }),
    hill: new THREE.MeshLambertMaterial({ color: 0x3f7d52 }),
    hillFar: new THREE.MeshLambertMaterial({ color: 0x4a7f9e }),
    cloud: new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false }),
    gold: new THREE.MeshPhongMaterial({ color: 0xffcc33, emissive: 0x7a5200, shininess: 110, specular: 0xffffaa }),
    skin: new THREE.MeshLambertMaterial({ color: 0xf3c49b }),
    hair: new THREE.MeshLambertMaterial({ color: 0x3b2f2f }),
  };

  function makeWheel(r, w) {
    const g = new THREE.CylinderGeometry(r, r, w, 16);
    g.rotateZ(Math.PI / 2);
    const wheel = new THREE.Mesh(g, mat.tyre);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.04, 12), mat.hub);
    hub.geometry.rotateZ(Math.PI / 2);
    wheel.add(hub);
    return wheel;
  }

  function createBus() {
    const g = new THREE.Group();

    // main body (big coach: 13 m long, 2.6 m wide, 3.4 m tall)
    const lower = new THREE.Mesh(new THREE.BoxGeometry(BUS_W, 1.3, BUS_L), mat.busBody);
    lower.position.y = 1.05;
    g.add(lower);

    const upper = new THREE.Mesh(new THREE.BoxGeometry(BUS_W - 0.05, 1.6, BUS_L - 0.4), mat.busUpper);
    upper.position.y = 2.5;
    g.add(upper);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(BUS_W - 0.35, 0.36, BUS_L - 1.0), mat.busRoof);
    roof.position.y = 3.42;
    g.add(roof);

    // side glass
    [-1, 1].forEach((s) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 11.0), mat.glass);
      side.position.set(s * (BUS_W / 2 - 0.02), 2.6, 0.3);
      g.add(side);
      // red livery stripe (like the photo)
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.24, BUS_L - 0.6), mat.red);
      stripe.position.set(s * (BUS_W / 2 - 0.01), 1.86, 0);
      g.add(stripe);
      // skirt
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, BUS_L - 1.2), mat.dark);
      skirt.position.set(s * (BUS_W / 2 - 0.01), 0.62, 0);
      g.add(skirt);
    });

    // windscreen (raked)
    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.65, 0.12), mat.glass);
    ws.position.set(0, 2.5, -BUS_L / 2 + 0.22);
    ws.rotation.x = -0.1;
    g.add(ws);

    // front mask + bumper
    const mask = new THREE.Mesh(new THREE.BoxGeometry(BUS_W - 0.05, 1.25, 0.3), mat.dark);
    mask.position.set(0, 1.0, -BUS_L / 2 - 0.03);
    g.add(mask);
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(BUS_W + 0.05, 0.4, 0.35), mat.busRoof);
    bumper.position.set(0, 0.5, -BUS_L / 2 - 0.05);
    g.add(bumper);

    // headlights
    [-0.9, 0.9].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.12), mat.headlight);
      hl.position.set(hx, 1.12, -BUS_L / 2 - 0.19);
      g.add(hl);
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.1), mat.headlight);
      drl.position.set(hx, 0.86, -BUS_L / 2 - 0.19);
      g.add(drl);
    });

    // destination board
    const destTex = textTexture("ATUL TOURISM  •  EXPRESS", "#0a0a0c", "#ffae2b");
    const dest = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.4),
      new THREE.MeshBasicMaterial({ map: destTex })
    );
    dest.position.set(0, 3.18, -BUS_L / 2 + 0.16);
    dest.rotation.y = Math.PI;
    g.add(dest);

    // mirrors
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.06), mat.dark);
      arm.position.set(s * (BUS_W / 2 + 0.24), 2.8, -BUS_L / 2 + 0.5);
      g.add(arm);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.4, 0.16), mat.dark);
      mir.position.set(s * (BUS_W / 2 + 0.46), 2.7, -BUS_L / 2 + 0.5);
      g.add(mir);
    });

    // rear (detailed back of the coach)
    const rear = new THREE.Mesh(new THREE.BoxGeometry(BUS_W - 0.1, 2.4, 0.25), mat.busBody);
    rear.position.set(0, 2.0, BUS_L / 2 + 0.02);
    g.add(rear);
    const rearName = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 0.34),
      new THREE.MeshBasicMaterial({ map: textTexture("ATUL TOURISM", "#0a0a0c", "#ffae2b") })
    );
    rearName.position.set(0, 1.92, BUS_L / 2 + 0.16);
    g.add(rearName);
    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.95, 1.1, 0.1), mat.glass);
    rearGlass.position.set(0, 2.78, BUS_L / 2 + 0.16);
    g.add(rearGlass);
    const rearGrill = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 0.08), mat.dark);
    rearGrill.position.set(0, 1.15, BUS_L / 2 + 0.18);
    g.add(rearGrill);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(BUS_W, 0.42, 0.3), mat.busRoof);
    rearBumper.position.set(0, 0.52, BUS_L / 2 + 0.1);
    g.add(rearBumper);
    const brakeBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.08), mat.taillight);
    brakeBar.position.set(0, 3.34, BUS_L / 2 + 0.16);
    g.add(brakeBar);
    [-0.95, 0.95].forEach((hx) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 0.12), mat.taillight);
      tl.position.set(hx, 1.3, BUS_L / 2 + 0.16);
      g.add(tl);
    });

    // wheels: 1 front axle + rear tandem (6 big wheels)
    const wheelPos = [
      [-1.18, -4.7], [1.18, -4.7],
      [-1.18, 3.4], [1.18, 3.4],
      [-1.18, 5.0], [1.18, 5.0],
    ];
    busWheels = [];
    wheelPos.forEach((p) => {
      const w = makeWheel(0.66, 0.48);
      w.position.set(p[0], 0.66, p[1]);
      g.add(w);
      busWheels.push(w);
    });

    g.userData = { halfL: BUS_L / 2, halfW: BUS_W / 2 };
    return g;
  }

  function createCar() {
    const g = new THREE.Group();
    const color = pick(CAR_COLORS);
    const bodyMat = new THREE.MeshLambertMaterial({ color: color });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.75, 4.4), bodyMat);
    body.position.y = 0.75;
    g.add(body);
    const glassBand = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 2.5), mat.glass);
    glassBand.position.set(0, 1.4, 0.1);
    g.add(glassBand);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 2.1), bodyMat);
    roof.position.set(0, 1.7, 0.1);
    g.add(roof);
    [-0.7, 0.7].forEach((sx) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), mat.taillight);
      tl.position.set(sx, 0.9, 2.24);
      g.add(tl);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.08), mat.headlight);
      hl.position.set(sx, 0.9, -2.24);
      g.add(hl);
    });
    const wheels = [];
    [[-0.9, -1.45], [0.9, -1.45], [-0.9, 1.45], [0.9, 1.45]].forEach((p) => {
      const w = makeWheel(0.35, 0.26);
      w.position.set(p[0], 0.35, p[1]);
      g.add(w);
      wheels.push(w);
    });
    g.userData.wheels = wheels;
    g.userData.wheelR = 0.35;
    return g;
  }

  function createTruck() {
    const g = new THREE.Group();
    const cabMat = new THREE.MeshLambertMaterial({ color: pick(CAR_COLORS) });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.7, 2.4), cabMat);
    cab.position.set(0, 1.35, -3.1);
    g.add(cab);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 0.1), mat.glass);
    ws.position.set(0, 1.7, -4.3);
    g.add(ws);
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.7, 6.6), new THREE.MeshLambertMaterial({ color: 0xeceff2 }));
    box.position.set(0, 1.95, 1.4);
    g.add(box);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.35, 6.2), mat.red);
    stripe.position.set(0, 1.0, 1.4);
    g.add(stripe);
    [-0.7, 0.7].forEach((sx) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.08), mat.taillight);
      tl.position.set(sx, 0.9, 4.75);
      g.add(tl);
    });
    const wheels = [];
    [[-1.1, -3.2], [1.1, -3.2], [-1.1, 2.4], [1.1, 2.4], [-1.1, 3.9], [1.1, 3.9]].forEach((p) => {
      const w = makeWheel(0.5, 0.36);
      w.position.set(p[0], 0.5, p[1]);
      g.add(w);
      wheels.push(w);
    });
    g.userData.wheels = wheels;
    g.userData.wheelR = 0.5;
    return g;
  }

  function createTree() {
    const g = new THREE.Group();
    const h = rand(7, 12);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, h * 0.4, 7), mat.trunk);
    trunk.position.y = h * 0.2;
    g.add(trunk);
    const leaf = Math.random() < 0.5 ? mat.leaf1 : mat.leaf2;
    for (let i = 0; i < 3; i++) {
      const s = (h * 0.45) * (1 - i * 0.18);
      const puff = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 7), leaf);
      puff.position.set(rand(-0.6, 0.6), h * 0.42 + i * s * 0.7, rand(-0.6, 0.6));
      g.add(puff);
    }
    return g;
  }

  function createBush() {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const s = rand(0.7, 1.4);
      const p = new THREE.Mesh(new THREE.SphereGeometry(s, 7, 6), mat.bush);
      p.position.set(rand(-0.9, 0.9), s * 0.7, rand(-0.6, 0.6));
      g.add(p);
    }
    const berry = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 5), new THREE.MeshLambertMaterial({ color: 0xe85f7a }));
    berry.position.set(0.5, 1.4, 0.3);
    g.add(berry);
    return g;
  }

  function createPole() {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 9, 7), mat.pole);
    p.position.y = 4.5;
    g.add(p);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.1, 0.34), new THREE.MeshLambertMaterial({ color: 0xffd34d }));
    cap.position.y = 8.6;
    g.add(cap);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.14), mat.pole);
    arm.position.set(-1.1, 8.1, 0);
    g.add(arm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.4), mat.headlight);
    lamp.position.set(-2.2, 8.0, 0);
    g.add(lamp);
    return g;
  }

  function createHill() {
    const h = rand(50, 130);
    const geo = new THREE.ConeGeometry(h * rand(1.6, 2.6), h, 7);
    const m = new THREE.Mesh(geo, Math.random() < 0.6 ? mat.hill : mat.hillFar);
    m.position.y = h / 2 - 24;
    return m;
  }

  function createCloud() {
    const g = new THREE.Group();
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const s = rand(14, 30);
      const m = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 8), mat.cloud);
      m.scale.y = 0.45;
      m.position.set(rand(-s, s), rand(-4, 6), rand(-s, s));
      g.add(m);
    }
    return g;
  }

  function createBillboard() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.35, 8, 8), mat.pole);
    pole.position.y = 4;
    g.add(pole);
    const tex = new THREE.TextureLoader().load("bus.png");
    tex.encoding = THREE.sRGBEncoding;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 6),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
    );
    board.position.y = 9.5;
    g.add(board);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(9.3, 6.3, 0.25), mat.busRoof);
    frame.position.y = 9.5;
    frame.position.z = -0.16;
    g.add(frame);
    const ad = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 1.4),
      new THREE.MeshBasicMaterial({ map: textTexture("HOLIDAYS FACTORY · BOOK YOUR TRIP", "#0b1f3a", "#ffffff") })
    );
    ad.position.set(0, 5.7, 0);
    g.add(ad);
    return g;
  }

  function createPerson(shirt) {
    const g = new THREE.Group();
    const legMat = new THREE.MeshLambertMaterial({ color: 0x2c3e50 });
    [-0.22, 0.22].forEach((lx) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.9, 0.3), legMat);
      leg.position.set(lx, 0.45, 0);
      g.add(leg);
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.95, 0.45), new THREE.MeshLambertMaterial({ color: shirt }));
    body.position.y = 1.35;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 9), mat.skin);
    head.position.y = 2.05;
    g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 9, 0, Math.PI * 2, 0, Math.PI / 2), mat.hair);
    hair.position.y = 2.08;
    g.add(hair);
    return g;
  }

  function createStop() {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.4, 8), mat.pole);
    pole.position.y = 1.7;
    g.add(pole);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.8, 0.1),
      new THREE.MeshBasicMaterial({ map: textTexture("BUS STOP", "#12864a", "#ffffff") })
    );
    sign.position.y = 3.6;
    g.add(sign);
    const people = new THREE.Group();
    const shirts = [0xe05a7a, 0x4a8fe0, 0xf0a83c];
    for (let i = 0; i < 3; i++) {
      const p = createPerson(shirts[i]);
      p.position.set(rand(-1.6, 1.6), 0, rand(-0.8, 0.8));
      p.rotation.y = rand(-0.5, 0.5);
      people.add(p);
    }
    g.add(people);
    g.userData.people = people;
    return g;
  }

  function createCoin() {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.16, 22), mat.gold);
    c.rotation.x = Math.PI / 2;
    g.add(c);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.09, 8, 22), mat.gold);
    g.add(rim);
    return g;
  }

  /* ---------------- world build ---------------- */
  function recycle(obj, aheadMin, aheadMax, behind) {
    if (obj.position.z > G.busZ + behind) {
      obj.position.z = G.busZ - rand(aheadMin, aheadMax);
      return true;
    }
    return false;
  }

  function buildWorld() {
    // ground
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(10000, 10000), new THREE.MeshLambertMaterial({ map: groundTexture() }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    scene.add(ground);
    world.ground = ground;

    // road segments
    const roadTex = roadTexture();
    const roadMat = new THREE.MeshLambertMaterial({ map: roadTex });
    for (let i = 0; i < SEG_COUNT; i++) {
      const seg = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, SEG_LEN), roadMat);
      seg.rotation.x = -Math.PI / 2;
      seg.position.set(0, 0.01, -i * SEG_LEN + SEG_LEN);
      scene.add(seg);
      pools.segs.push(seg);
    }

    // player bus
    busGroup = createBus();
    scene.add(busGroup);

    // traffic
    for (let i = 0; i < 9; i++) {
      const car = createCar();
      scene.add(car);
      pools.cars.push(car);
    }
    for (let i = 0; i < 3; i++) {
      const truck = createTruck();
      scene.add(truck);
      pools.cars.push(truck);
    }

    // coins
    for (let i = 0; i < 18; i++) {
      const c = createCoin();
      scene.add(c);
      pools.coins.push(c);
    }

    // bus stops
    for (let i = 0; i < 2; i++) {
      const s = createStop();
      scene.add(s);
      pools.stops.push(s);
    }

    // scenery
    for (let i = 0; i < 30; i++) { const t = createTree(); scene.add(t); pools.trees.push(t); }
    for (let i = 0; i < 18; i++) { const b = createBush(); scene.add(b); pools.bushes.push(b); }
    for (let i = 0; i < 14; i++) { const p = createPole(); scene.add(p); pools.poles.push(p); }
    for (let i = 0; i < 16; i++) {
      const h = createHill();
      h.position.x = (Math.random() < 0.5 ? -1 : 1) * rand(180, 750);
      scene.add(h);
      pools.hills.push(h);
    }
    for (let i = 0; i < 3; i++) {
      const b = createBillboard();
      scene.add(b);
      pools.billboards.push(b);
    }
    for (let i = 0; i < 14; i++) {
      const c = createCloud();
      c.position.set(rand(-900, 900), rand(120, 320), rand(-1600, 300));
      scene.add(c);
      pools.clouds.push(c);
    }

    // sun
    const sunTex = canvasTex(128, 128, (g, w, h) => {
      const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
      grd.addColorStop(0, "rgba(255,250,210,1)");
      grd.addColorStop(0.35, "rgba(255,236,150,0.85)");
      grd.addColorStop(1, "rgba(255,236,150,0)");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
    });
    sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, transparent: true, depthWrite: false, fog: false }));
    sunSprite.scale.set(420, 420, 1);
    scene.add(sunSprite);
  }

  const world = {};

  function scatterWorld() {
    // road
    pools.segs.forEach((s, i) => { s.position.z = G.busZ - i * SEG_LEN + SEG_LEN; });
    // traffic
    pools.cars.forEach((c, i) => {
      c.position.z = G.busZ - (120 + i * 30 + rand(0, 25));
      c.position.x = pick(LANES_X);
      c.userData.mps = rand(13, 24);
      c.userData.targetX = null;
      c.userData.passed = false;
      c.visible = true;
    });
    // coins
    pools.coins.forEach((c) => respawnCoin(c, true));
    // stops
    pools.stops.forEach((s, i) => placeStop(s, G.busZ - (350 + i * 900)));
    // scenery
    pools.trees.forEach((t) => { t.position.z = G.busZ - rand(0, 1200); t.position.x = sideX(11, 60); });
    pools.bushes.forEach((b) => { b.position.z = G.busZ - rand(0, 1200); b.position.x = sideX(9, 30); });
    pools.poles.forEach((p, i) => { p.position.z = G.busZ - rand(0, 1200); p.position.x = i % 2 ? -9.6 : 9.6; });
    pools.hills.forEach((h) => { h.position.z = G.busZ - rand(0, 2400); });
    pools.billboards.forEach((b, i) => {
      const side = i % 2 ? 1 : -1;
      b.position.set(side * rand(26, 40), 0, G.busZ - rand(400 + i * 500, 900 + i * 500));
      b.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    });
    G.nextStopZ = G.busZ - 700;
  }

  function sideX(min, max) {
    const side = Math.random() < 0.5 ? -1 : 1;
    return side * rand(min, max);
  }

  function respawnCoin(c, spread) {
    c.position.z = G.busZ - (spread ? rand(60, 700) : rand(240, 620));
    c.position.x = pick(LANES_X);
    c.position.y = 1.2;
    c.visible = true;
    c.userData.phase = Math.random() * 6.28;
    c.userData.got = false;
    c.userData.spin = Math.random() < 0.5 ? 1 : -1;
  }

  function placeStop(s, z) {
    s.position.set(sideX(3.6, 4.6), 0, z);
    s.userData.boarded = false;
    s.userData.missed = false;
    s.userData.pax = randInt(4, 12);
    if (s.userData.people) s.userData.people.visible = true;
  }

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
    G.busZ = 0; G.kmh = 40; G.x = 0; G.steer = 0; G.vx = 0;
    G.score = 0; G.coins = 0; G.pax = 0; G.lives = 3; G.km = 0; G.level = 1;
    G.invuln = 0; G.shake = 0; G.flash = 0;
    G.carTimer = 1.2; G.coinTimer = 1.5;
    G.banner = null; G.honkCd = 0; G.warning = false;
    floats.length = 0; particles.length = 0; rings.length = 0;
    scatterWorld();
    if (busGroup) {
      busGroup.position.set(0, 0, 0);
      busGroup.rotation.set(0, 0, 0);
    }
  }

  function startGame() {
    initAudio();
    resetWorld();
    // snap the chase camera to the bus (no fly-back from the old position)
    camPos.set(G.x * 0.85, 7.5, G.busZ + 18);
    if (camera) {
      camera.position.copy(camPos);
      camera.fov = 52;
      camera.updateProjectionMatrix();
      camera.lookAt(G.x * 0.6, 2.0, G.busZ - 48);
    }
    G.state = "playing";
    show(ui.menu, false); show(ui.pause, false); show(ui.over, false); show(ui.hud, true);
    if (ui.camBtn) ui.camBtn.textContent = "📷 " + cameraMode().label;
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
    if (ui.overTitle) ui.overTitle.textContent = crashed ? "Bus crash ho gaya!" : "Shandar trip!";
    if (ui.overText) ui.overText.textContent = crashed
      ? "Traffic mein thoda careful raho — dobara try karo, aap kar loge!"
      : "Highway par khoob masti hui — aur passengers bhi mil gaye!";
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

  /* ---------------- gameplay events ---------------- */
  function honk() {
    if (G.state !== "playing" || G.honkCd > 0) return;
    G.honkCd = 0.45;
    sfx.honk();
    const p = project(G.x, 3.4, G.busZ - 12);
    if (p) rings.push({ x: p.x, y: p.y, r: 40, life: 0.6, max: 0.6, delay: 0 });
    if (p) rings.push({ x: p.x, y: p.y, r: 40, life: 0.6, max: 0.6, delay: 0.16 });
    let scared = 0;
    for (const c of pools.cars) {
      const dz = c.position.z - G.busZ;
      if (dz < 0 && dz > -60 && Math.abs(c.position.x - G.x) < 4) {
        const away = c.position.x >= G.x ? 1 : -1;
        const next = clamp(c.position.x + away * 4.8, LANES_X[0], LANES_X[2]);
        if (Math.abs(next - c.position.x) > 1) { c.userData.targetX = next; scared++; }
      }
    }
    if (scared > 0) {
      G.score += 5;
      floatText("Beep! +5 📢", { x: G.x, y: 5, z: G.busZ - 24 }, "#ffd34d", 22);
    }
  }

  function crash(car) {
    G.lives -= 1;
    G.invuln = 2.2;
    G.shake = 1.1;
    G.flash = 0.75;
    G.kmh = Math.min(G.kmh, 45);
    sfx.crash();
    burst({ x: G.x, y: 2.5, z: G.busZ - 8 }, "#ffb03a", 22);
    burst({ x: G.x, y: 3.5, z: G.busZ - 8 }, "#ff5a3c", 14);
    floatText("💥 Ouch!", { x: G.x, y: 6, z: G.busZ - 10 }, "#ff7a5c", 36);
    if (car) car.position.z -= 26;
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

    if (G.shake > 0) G.shake = Math.max(0, G.shake - 3.2 * dt);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - 1.8 * dt);
    if (G.invuln > 0) G.invuln -= dt;
    if (G.honkCd > 0) G.honkCd -= dt;
    if (G.banner) { G.banner.t -= dt; if (G.banner.t <= 0) G.banner = null; }

    if (playing) {
      const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      G.steer = lerp(G.steer, dir, Math.min(1, dt * 7));
      const targetVx = dir * 7.5;
      G.vx = lerp(G.vx, targetVx, Math.min(1, dt * 6));
      G.x = clamp(G.x + G.vx * dt, -5.4, 5.4);

      // auto-steer toward the requested stop
      if (G.stopRequest) {
        const ts = pools.stops.find((s) => !s.userData.boarded && !s.userData.missed && (s.position.z - G.busZ) < 5 && (s.position.z - G.busZ) > -90);
        if (ts && !keys.left && !keys.right) {
          const targetX = clamp(ts.position.x, -4.5, 4.5);
          G.x = lerp(G.x, targetX, Math.min(1, dt * 2.5));
        }
      }

      // speed — no gas/brake = auto cruise, BUT the bus automatically
      // crawls (max 38 km/h) when a bus stop is just ahead, so kids can
      // simply release the gas and the passengers hop on.
      if (keys.brake) {
        G.kmh -= 62 * dt;
      } else {
        G.kmh += (keys.gas ? 34 : 15) * dt;
        if (!keys.gas) {
          const stopCrawl = pools.stops.some((s) => {
            if (s.userData.boarded || s.userData.missed) return false;
            const dz = s.position.z - G.busZ;
            return dz < 6 && dz > -70;
          });
          if (stopCrawl && G.kmh > 38) G.kmh = 38;
        }
        // "Stop & Board" assist: brake hard when requested and a stop is near
        if (G.stopRequest) {
          const targetStop = pools.stops.find((s) => !s.userData.boarded && !s.userData.missed && (s.position.z - G.busZ) < 5 && (s.position.z - G.busZ) > -90);
          if (targetStop) {
            G.kmh = Math.max(0, G.kmh - 90 * dt);
            if (G.kmh < 2) G.kmh = 0;
          } else {
            G.stopRequest = false;
          }
        }
      }
      G.kmh = clamp(G.kmh, 0, MAX_KMH);

      const mps = G.kmh / 3.6;
      G.busZ -= mps * dt;
      G.km = Math.max(0, -G.busZ) / 1000;
      G.score += G.kmh * dt * 0.4;

      const lvl = Math.floor(G.km / 1.5) + 1;
      if (lvl > G.level) { G.level = lvl; onLevelUp(); }
      updateHud();
    } else if (moving) {
      G.busZ -= (9 / 3.6) * dt;
      G.steer = lerp(G.steer, 0, Math.min(1, dt * 4));
      G.vx = lerp(G.vx, 0, Math.min(1, dt * 4));
    }

    if (moving) {
      // bus transform
      const mps = G.kmh / 3.6;
      if (busGroup) {
        busGroup.position.x = G.x;
        busGroup.position.z = G.busZ;
        busGroup.position.y = Math.sin(G.time * 9) * 0.04 * (G.kmh / MAX_KMH);
        busGroup.rotation.y = -G.steer * 0.055;
        busGroup.rotation.z = G.steer * 0.045;
        const spin = (mps / 0.66) * dt;
        for (let i = 0; i < busWheels.length; i++) busWheels[i].rotation.x += spin;
        if (G.invuln > 0) busGroup.visible = Math.sin(G.time * 22) > -0.3;
        else busGroup.visible = true;
      }

      // ground follows the bus (snapped to texture tiles)
      if (world.ground) {
        world.ground.position.x = Math.round(G.x / 20) * 20;
        world.ground.position.z = Math.round(G.busZ / 20) * 20;
      }

      // road recycling
      for (const s of pools.segs) {
        if (s.position.z > G.busZ + SEG_LEN) s.position.z -= SEG_COUNT * SEG_LEN;
        else if (s.position.z < G.busZ - SEG_COUNT * SEG_LEN + SEG_LEN) s.position.z += SEG_COUNT * SEG_LEN;
      }

      // sun follows far ahead
      if (sunSprite) sunSprite.position.set(G.x + 420, 460, G.busZ - 1500);

      // traffic
      G.carTimer -= dt;
      const targetCars = playing ? Math.min(3 + G.level, 9) : 5;
      const activeCars = pools.cars.filter((c) => c.visible).length;
      if (G.carTimer <= 0 && activeCars < targetCars) {
        const hidden = pools.cars.find((c) => !c.visible);
        if (hidden) {
          const lane = pick(LANES_X);
          hidden.position.set(lane, 0, G.busZ - rand(130, 280));
          hidden.userData.mps = rand(13, 24);
          hidden.userData.targetX = lane;
          hidden.userData.passed = false;
          hidden.visible = true;
        }
        G.carTimer = Math.max(0.6, 1.6 - G.level * 0.08) * rand(0.6, 1.4);
      }

      for (const c of pools.cars) {
        if (!c.visible) continue;
        c.position.z -= c.userData.mps * dt;
        if (c.userData.wheels) {
          const s = (c.userData.mps / c.userData.wheelR) * dt;
          for (let i = 0; i < c.userData.wheels.length; i++) c.userData.wheels[i].rotation.x += s;
        }
        if (c.userData.targetX != null) {
          c.position.x = lerp(c.position.x, c.userData.targetX, Math.min(1, dt * 2.4));
          if (Math.abs(c.position.x - c.userData.targetX) < 0.05) c.userData.targetX = null;
        }
        if (c.position.z > G.busZ + 45) {
          // recycled ahead, random lane
          const lane = pick(LANES_X);
          c.position.set(lane, 0, G.busZ - rand(110, 260));
          c.userData.mps = rand(13, 24);
          c.userData.targetX = null;
          c.userData.passed = false;
        }
      }

      // coins
      G.coinTimer -= dt;
      if (G.coinTimer <= 0) {
        const c = pools.coins.find((k) => !k.visible);
        if (c) {
          respawnCoin(c, false);
          // small run: nudge a couple more in the same lane
          let z = c.position.z;
          const lane = c.position.x;
          for (let i = 0; i < 2; i++) {
            const extra = pools.coins.find((k) => !k.visible);
            if (!extra) break;
            z -= 9;
            extra.position.set(lane, 1.2, z);
            extra.visible = true;
            extra.userData.phase = Math.random() * 6.28;
            extra.userData.got = false;
          }
        }
        G.coinTimer = rand(2.6, 5.0);
      }
      for (const c of pools.coins) {
        if (!c.visible) continue;
        c.rotation.y += dt * 3 * (c.userData.spin || 1);
        c.position.y = 1.2 + Math.sin(G.time * 3 + (c.userData.phase || 0)) * 0.22;
        if (c.position.z > G.busZ + 30) respawnCoin(c, false);
      }

      // bus stops
      for (const s of pools.stops) {
        const dz = s.position.z - G.busZ;
        if (dz > 15) {
          placeStop(s, G.busZ - rand(380, 780));
        } else if (!s.userData.boarded && !s.userData.missed) {
          const near = Math.abs(dz) < 10;
          const onSide = Math.abs(G.x - s.position.x) < 6.0;
          if (near && onSide && G.kmh < 45) {
            s.userData.boarded = true;
            G.stopRequest = false;
            if (s.userData.people) s.userData.people.visible = false;
            G.pax += s.userData.pax;
            G.score += 100;
            sfx.board();
            burst({ x: s.position.x, y: 3, z: s.position.z }, "#7ee08a", 16);
            floatText("+100 · " + s.userData.pax + " passengers 🧳", { x: s.position.x, y: 5, z: s.position.z }, "#8ff0a0", 26);
          } else if (dz > 8) {
            // stop is now behind the bus and we never stopped for it
            s.userData.missed = true;
            floatText("Bus stop chhoot gaya — gas chhodo! 🚌", null, "#ffd34d", 24);
          }
        }
      }

      // scenery recycling
      pools.trees.forEach((t) => { if (recycle(t, 300, 700, 40)) t.position.x = sideX(11, 70); });
      pools.bushes.forEach((b) => { if (recycle(b, 200, 600, 30)) b.position.x = sideX(9, 34); });
      pools.poles.forEach((p) => {
        if (recycle(p, 250, 700, 30)) p.position.x = Math.random() < 0.5 ? -9.6 : 9.6;
      });
      pools.hills.forEach((h) => { if (recycle(h, 900, 2200, 300)) h.position.x = sideX(180, 800); });
      pools.billboards.forEach((b) => {
        if (recycle(b, 500, 1400, 60)) {
          const side = Math.random() < 0.5 ? -1 : 1;
          b.position.x = side * rand(26, 40);
          b.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        }
      });
      pools.clouds.forEach((c) => {
        c.position.x -= 4 * dt;
        if (c.position.z > G.busZ + 400) {
          c.position.z = G.busZ - rand(1400, 2600);
          c.position.x = rand(-900, 900);
          c.position.y = rand(120, 320);
        }
      });

      if (playing) {
        // star pickups
        for (const c of pools.coins) {
          if (!c.visible) continue;
          const dz = Math.abs(c.position.z - G.busZ);
          if (dz < 7.5 && Math.abs(c.position.x - G.x) < 1.9) {
            c.visible = false;
            G.coins += 1;
            G.score += 25;
            sfx.coin();
            burst({ x: c.position.x, y: 2, z: c.position.z }, "#ffd34d", 10);
            floatText("+25 ⭐", { x: c.position.x, y: 3.5, z: c.position.z }, "#ffd34d", 24);
          }
        }

        // collisions + "car ahead" warning
        G.warning = false;
        for (const c of pools.cars) {
          if (!c.visible) continue;
          const dz = c.position.z - G.busZ;
          const dx = Math.abs(c.position.x - G.x);
          if (dz < -14 && dz > -95 && dx < 2.6) G.warning = true;
          if (G.invuln <= 0 && Math.abs(dz) < 8.7 && dx < 2.35) { crash(c); break; }
        }

        // overtakes
        for (const c of pools.cars) {
          if (c.visible && !c.userData.passed && c.position.z - G.busZ > 9) {
            c.userData.passed = true;
            G.score += 15;
          }
        }
      } else {
        G.warning = false;
      }
    } else {
      G.warning = false;
    }

    // camera
    updateCamera(dt);
    setEngine();

    // effects decay
    for (const f of floats) { f.life -= dt; f.y -= 44 * dt; }
    for (let i = floats.length - 1; i >= 0; i--) if (floats[i].life <= 0) floats.splice(i, 1);
    for (const p of particles) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 380 * dt; }
    for (let i = particles.length - 1; i >= 0; i--) if (particles[i].life <= 0) particles.splice(i, 1);
    for (const r of rings) { r.life -= dt; r.r += 420 * dt; if (r.delay > 0) r.delay -= dt; }
    for (let i = rings.length - 1; i >= 0; i--) if (rings[i].life <= 0) rings.splice(i, 1);
  }

  const CAM_MODES = [
    { id: "chase", label: "Chase" },
    { id: "top", label: "Top" },
    { id: "side", label: "Side" },
    { id: "driver", label: "Driver" },
    { id: "cinematic", label: "Cinema" },
    { id: "rear", label: "Rear" },
  ];
  const camPos = new THREE.Vector3(0, 7, 18);
  const camLook = new THREE.Vector3();
  function cameraMode() { return CAM_MODES[G.camMode % CAM_MODES.length]; }
  function cycleCamera() {
    G.camMode = (G.camMode + 1) % CAM_MODES.length;
    if (ui.camLabel) ui.camLabel.textContent = cameraMode().label;
    if (ui.camBtn) ui.camBtn.textContent = "📷 " + cameraMode().label;
  }
  function updateCamera(dt) {
    if (!camera) return;
    const speed01 = G.kmh / MAX_KMH;
    const mode = cameraMode().id;
    let tx, ty, tz, lx, ly, lz, fov;
    if (mode === "chase") {
      tx = G.x * 0.85; ty = 7.5 + speed01 * 0.5; tz = G.busZ + 18;
      lx = G.x * 0.6; ly = 2.0; lz = G.busZ - 48;
      fov = 52 + speed01 * 6;
    } else if (mode === "top") {
      tx = G.x; ty = 60; tz = G.busZ;
      lx = G.x; ly = 0; lz = G.busZ;
      fov = 50;
    } else if (mode === "side") {
      tx = G.x + 28; ty = 6; tz = G.busZ;
      lx = G.x; ly = 2.4; lz = G.busZ;
      fov = 50;
    } else if (mode === "driver") {
      tx = G.x * 0.95; ty = 3.6; tz = G.busZ - 1.5;
      lx = G.x * 0.6; ly = 2.4; lz = G.busZ - 55;
      fov = 75;
    } else if (mode === "cinematic") {
      tx = G.x + 22; ty = 11; tz = G.busZ + 28;
      lx = G.x * 0.4; ly = 2.0; lz = G.busZ - 24;
      fov = 46;
    } else { // rear
      tx = G.x * 0.9; ty = 4.5; tz = G.busZ + 14;
      lx = G.x * 0.6; ly = 2.4; lz = G.busZ + 40;
      fov = 60;
    }
    const k = 1 - Math.pow(0.0001, dt);
    camPos.x = lerp(camPos.x, tx, k);
    camPos.y = lerp(camPos.y, ty, k);
    camPos.z = lerp(camPos.z, tz, k);
    camera.position.copy(camPos);
    if (G.shake > 0 && mode === "chase") {
      camera.position.x += rand(-1, 1) * G.shake * 0.6;
      camera.position.y += rand(-1, 1) * G.shake * 0.5;
    }
    camLook.set(lx, ly, lz);
    camera.lookAt(camLook);
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = lerp(camera.fov, fov, Math.min(1, dt * 2));
      camera.updateProjectionMatrix();
    }
  }

  /* ---------------- FX overlay render ---------------- */
  function drawFx() {
    fxCtx.clearRect(0, 0, W, H);

    // "car ahead" warning
    if (G.warning && G.state === "playing") {
      const p = project(G.x, 8.5, G.busZ - 40);
      if (p) {
        const label = "⚠ Car ahead!";
        fxCtx.font = "800 17px system-ui, sans-serif";
        const tw = fxCtx.measureText(label).width + 26;
        const pulse = 0.75 + Math.abs(Math.sin(G.time * 8)) * 0.25;
        fxCtx.globalAlpha = pulse;
        fxCtx.fillStyle = "#e23b2e";
        roundRect(fxCtx, p.x - tw / 2, p.y - 18, tw, 36, 18);
        fxCtx.fill();
        fxCtx.fillStyle = "#fff";
        fxCtx.textAlign = "center";
        fxCtx.textBaseline = "middle";
        fxCtx.fillText(label, p.x, p.y + 1);
        fxCtx.globalAlpha = 1;
      }
    }

    // honk rings
    for (const r of rings) {
      if (r.delay > 0) continue;
      const a = clamp(r.life / r.max, 0, 1);
      fxCtx.strokeStyle = "rgba(255,255,255," + a * 0.7 + ")";
      fxCtx.lineWidth = 4;
      fxCtx.beginPath();
      fxCtx.arc(r.x, r.y, r.r, Math.PI * 1.1, Math.PI * 1.9);
      fxCtx.stroke();
    }

    // particles
    for (const p of particles) {
      fxCtx.globalAlpha = clamp(p.life / p.max, 0, 1);
      fxCtx.fillStyle = p.color;
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.size, 0, 6.2832);
      fxCtx.fill();
    }
    fxCtx.globalAlpha = 1;

    // floating texts
    for (const f of floats) {
      fxCtx.globalAlpha = clamp(f.life / f.max, 0, 1);
      fxCtx.font = "800 " + f.size + "px system-ui, sans-serif";
      fxCtx.textAlign = "center";
      fxCtx.textBaseline = "middle";
      fxCtx.lineWidth = 5;
      fxCtx.strokeStyle = "rgba(8,20,38,0.78)";
      fxCtx.strokeText(f.text, f.x, f.y);
      fxCtx.fillStyle = f.color;
      fxCtx.fillText(f.text, f.x, f.y);
    }
    fxCtx.globalAlpha = 1;

    // level banner
    if (G.banner) {
      const b = G.banner;
      const p = 1 - b.t / b.max;
      const alpha = p < 0.15 ? p / 0.15 : p > 0.75 ? (1 - p) / 0.25 : 1;
      const pop = p < 0.2 ? 0.7 + (p / 0.2) * 0.3 : 1;
      fxCtx.save();
      fxCtx.globalAlpha = clamp(alpha, 0, 1);
      fxCtx.translate(W / 2, H * 0.42);
      fxCtx.scale(pop, pop);
      fxCtx.textAlign = "center";
      fxCtx.textBaseline = "middle";
      fxCtx.font = "900 56px system-ui, sans-serif";
      fxCtx.lineWidth = 10;
      fxCtx.strokeStyle = "rgba(8,20,38,0.8)";
      fxCtx.strokeText(b.title, 0, 0);
      fxCtx.fillStyle = "#ffd34d";
      fxCtx.fillText(b.title, 0, 0);
      fxCtx.font = "800 23px system-ui, sans-serif";
      fxCtx.strokeText(b.sub, 0, 48);
      fxCtx.fillStyle = "#fff";
      fxCtx.fillText(b.sub, 0, 48);
      fxCtx.restore();
    }

    // damage flash
    if (G.flash > 0) {
      fxCtx.fillStyle = "rgba(255,60,40," + G.flash * 0.45 + ")";
      fxCtx.fillRect(0, 0, W, H);
    }
  }

  function roundRect(c, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
    c.beginPath();
    c.moveTo(x + rad, y);
    c.arcTo(x + w, y, x + w, y + h, rad);
    c.arcTo(x + w, y + h, x, y + h, rad);
    c.arcTo(x, y + h, x, y, rad);
    c.arcTo(x, y, x + w, y, rad);
    c.closePath();
  }

  /* ---------------- loop ---------------- */
  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    if (G.state !== "paused") update(dt);
    if (renderer && scene && camera) renderer.render(scene, camera);
    drawFx();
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
  if (c === "KeyC" && !e.repeat && G.state === "playing") cycleCamera();
  if (c === "KeyB" && !e.repeat && G.state === "playing") G.stopRequest = true;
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

  // swipe to steer on the 3D view
  let swipeX = null;
  const glCanvas = $("busCanvas");
  if (glCanvas) {
    glCanvas.addEventListener("pointerdown", (e) => { swipeX = e.clientX; });
    glCanvas.addEventListener("pointermove", (e) => {
      if (swipeX === null || G.state !== "playing") return;
      const dx = e.clientX - swipeX;
      if (Math.abs(dx) > 6) {
        keys.left = dx < 0;
        keys.right = dx > 0;
        swipeX = e.clientX;
      }
    });
    const endSwipe = () => { swipeX = null; keys.left = keys.right = false; };
    glCanvas.addEventListener("pointerup", endSwipe);
    glCanvas.addEventListener("pointercancel", endSwipe);
    glCanvas.addEventListener("pointerleave", endSwipe);
  }

  /* ---------------- buttons ---------------- */
  if (ui.start) ui.start.addEventListener("click", startGame);
  if (ui.again) ui.again.addEventListener("click", startGame);
  if (ui.restart) ui.restart.addEventListener("click", startGame);
  if (ui.resume) ui.resume.addEventListener("click", resumeGame);
  if (ui.pauseBtn) ui.pauseBtn.addEventListener("click", pauseGame);
  if (ui.stopBtn) ui.stopBtn.addEventListener("click", () => { G.stopRequest = true; });
  if (ui.camBtn) ui.camBtn.addEventListener("click", cycleCamera);
  if (ui.pauseMenu) ui.pauseMenu.addEventListener("click", toMenu);
  if (ui.overMenu) ui.overMenu.addEventListener("click", toMenu);
  if (ui.horn) ui.horn.addEventListener("click", () => { initAudio(); honk(); });
  if (ui.mute) ui.mute.addEventListener("click", () => { initAudio(); toggleMute(); });

  /* ---------------- boot ---------------- */
  function boot() {
    if (typeof THREE === "undefined") throw new Error("THREE not loaded");
    resize();

    renderer = new THREE.WebGLRenderer({ antialias: true, canvas: glCanvas });
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    renderer.outputEncoding = THREE.sRGBEncoding;

    scene = new THREE.Scene();
    const SKY = 0x8fd3f2;
    scene.background = new THREE.Color(SKY);
    scene.fog = new THREE.Fog(SKY, 240, 1100);

    camera = new THREE.PerspectiveCamera(60, W / H, 0.1, 5000);
    camera.position.set(0, 7, 18);
    camPos.copy(camera.position);

    scene.add(new THREE.HemisphereLight(0xdff2ff, 0x6f8f5f, 0.95));
    const sun = new THREE.DirectionalLight(0xfff1d6, 1.7);
    sun.position.set(320, 520, 180);
    scene.add(sun);

    buildWorld();
    resize();
    loadBest();
    resetWorld();
    // handy for automated checks / debugging in the console
    window.__busGame = { G: G, pools: pools, camera: camera, keys: keys };
    show(ui.hud, false);
    show(ui.pause, false);
    show(ui.over, false);
    show(ui.menu, true);
    requestAnimationFrame(frame);
  }

  try {
    boot();
  } catch (err) {
    // graceful fallback: keep the menu usable and explain
    if (ui.lede) {
      ui.lede.innerHTML = "Aapke browser mein 3D (WebGL) available nahi hai — Bus Drive ke liye Chrome / Edge / Firefox yaani koi bhi modern browser use karo.";
    }
    if (ui.start) ui.start.disabled = true;
    drawFx();
    requestAnimationFrame(frame);
  }
})();
