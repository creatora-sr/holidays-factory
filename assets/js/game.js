/* Flight Log — Three.js flight simulator (takeoff, cruise, approach, landing, log) */
(function () {
  "use strict";

  function $(id) {
    return document.getElementById(id);
  }

  // ---------- Destinations (overseas routes from New Delhi) ----------
  const HUB_POS = new THREE.Vector3(0, 0, -900);
  const HUB_NAME = "New Delhi";

  const DESTINATIONS = [
    { code: "DXB", name: "Dubai", country: "United Arab Emirates", x: -800, z: -700, elev: 55 },
    { code: "LHR", name: "London", country: "United Kingdom", x: -650, z: 350, elev: 62 },
    { code: "SIN", name: "Singapore", country: "Singapore", x: 1250, z: -450, elev: 48 },
    { code: "BKK", name: "Bangkok", country: "Thailand", x: 1050, z: -900, elev: 38 },
    { code: "KUL", name: "Kuala Lumpur", country: "Malaysia", x: 850, z: -1250, elev: 30 },
    { code: "HND", name: "Tokyo", country: "Japan", x: 1400, z: -300, elev: 42 },
  ];

  function destHeadingDeg(d) {
    return THREE.MathUtils.radToDeg(Math.atan2(d.x - HUB_POS.x, d.z - HUB_POS.z));
  }
  function destDistKm(d) {
    return Math.hypot(d.x - HUB_POS.x, d.z - HUB_POS.z);
  }

  // ---------- Renderer / scene / camera ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  $("gameRoot").appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const SKY = 0x87ceeb;
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 1100, 5200);

  const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 20000);
  camera.position.set(0, 140, 900);

  scene.add(new THREE.HemisphereLight(0xdff2ff, 0x6f8f5f, 0.95));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.4);
  sun.position.set(700, 1100, 500);
  scene.add(sun);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(10000, 10000), new THREE.MeshLambertMaterial({ color: 0x6f8f5e }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.15;
  scene.add(ground);

  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false });
  function addCloud(x, y, z) {
    const g = new THREE.Group();
    const puffs = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < puffs; i++) {
      const s = 22 + Math.random() * 26;
      const m = new THREE.Mesh(new THREE.SphereGeometry(s, 8, 8), cloudMat);
      m.scale.y = 0.45;
      m.position.set((Math.random() - 0.5) * s, 0, (Math.random() - 0.5) * s);
      g.add(m);
    }
    g.position.set(x, y, z);
    scene.add(g);
  }
  for (let i = 0; i < 16; i++) {
    addCloud((Math.random() - 0.5) * 7000, 90 + Math.random() * 140, (Math.random() - 0.5) * 7000);
  }

  function addRunway(x, z, headingDeg, len, width) {
    const h = THREE.MathUtils.degToRad(headingDeg);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.25, len), new THREE.MeshLambertMaterial({ color: 0x23232b }));
    mesh.rotation.y = h;
    mesh.position.set(x, 0, z);
    scene.add(mesh);
    const f = new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
    const perp = new THREE.Vector3(-Math.cos(h), 0, Math.sin(h));
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const addDash = function (along, across) {
      const d = f.clone().multiplyScalar(along);
      const s = new THREE.Mesh(new THREE.BoxGeometry(width * 0.35, 0.08, 14), dashMat);
      s.rotation.y = h;
      s.position.set(x + d.x + perp.x * across, 0.14, z + d.z + perp.z * across);
      scene.add(s);
    };
    for (let i = 0; i < 11; i++) {
      const along = len / 2 - 110 - i * 65;
      addDash(along, -width / 2 + 8);
      addDash(along, width / 2 - 8);
      addDash(-along, -width / 2 + 8);
      addDash(-along, width / 2 - 8);
    }
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const addEdge = function (along, across) {
      const d = f.clone().multiplyScalar(along);
      const s = new THREE.Mesh(new THREE.BoxGeometry(6, 0.08, width * 0.25), edgeMat);
      s.rotation.y = h;
      s.position.set(x + d.x, 0.14, z + d.z);
      scene.add(s);
    };
    for (let i = 0; i < 2; i++) {
      const along = i === 0 ? -len / 2 + 24 : len / 2 - 24;
      addEdge(along, -width / 2);
      addEdge(along, width / 2);
    }
  }
  addRunway(0, 0, 0, 1800, 45);
  DESTINATIONS.forEach(function (d) {
    addRunway(d.x, d.z, destHeadingDeg(d), 1800, 45);
  });

  const planeGroup = new THREE.Group();
  function pbox(w, h, l, color, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshLambertMaterial({ color: color }));
    m.position.set(x, y, z);
    planeGroup.add(m);
  }
  pbox(1.5, 0.75, 4.2, 0xf4f6f8, 0, 0, 0);
  pbox(0.95, 0.6, 0.9, 0xc8102e, 0, 0.05, 2.35);
  pbox(4.6, 0.12, 1.5, 0xc8102e, 0, 0.62, 0);
  pbox(0.45, 1.2, 0.22, 0xc8102e, 0, 1.0, -1.95);
  pbox(2.2, 0.1, 0.7, 0xc8102e, 0, 0.85, -1.75);
  const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 10), new THREE.MeshLambertMaterial({ color: 0x1a1a1f }));
  eng.rotation.x = Math.PI / 2;
  eng.position.set(0, 0.5, 1.1);
  planeGroup.add(eng);
  planeGroup.position.copy(HUB_POS);
  scene.add(planeGroup);

  // ---------- Flight state ----------
  const state = {
    phase: "takeoff",
    dest: null,
    pos: HUB_POS.clone(),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    throttle: 0.2,
    autopilot: true,
    flightStart: 0,
    simElapsed: 0,
  };

  const MAX_THRUST = 60; // km/h of acceleration per second at full throttle
  const DRAG = 0.02; // 1/s
  const SPEED_CTRL = 0.15; // autothrottle response (1/s)
  const UNITS_PER_KMH = 1 / 60; // 1 real second = 1 simulated minute

  function getSpeedKmh() {
    return state.vel.length();
  }
  function distToDest() {
    return Math.hypot(state.dest.x - state.pos.x, state.dest.z - state.pos.z);
  }
  function descentPitchFor(altitude, seconds, speedKmh) {
    const speedUnits = Math.max(0.5, speedKmh * UNITS_PER_KMH);
    const descent = Math.max(0.05, altitude / seconds);
    return -Math.asin(Math.min(1, descent / speedUnits));
  }

  function startFlight(dest) {
    state.dest = dest;
    state.pos = HUB_POS.clone();
    state.vel = new THREE.Vector3();
    state.yaw = 0;
    state.pitch = 0;
    state.throttle = 0.2;
    state.phase = "takeoff";
    state.autopilot = true;
    state.flightStart = performance.now();
    state.simElapsed = 0;
    $("gameMenu").classList.add("hidden");
    $("gameSummary").classList.add("hidden");
    $("gameLogPanel").classList.add("hidden");
    $("gameHud").classList.remove("hidden");
    updateHud(true);
  }

  function resetFlight() {
    state.pos = HUB_POS.clone();
    state.vel = new THREE.Vector3();
    state.yaw = 0;
    state.pitch = 0;
    state.throttle = 0.2;
    state.phase = "takeoff";
    state.flightStart = performance.now();
    state.simElapsed = 0;
  }

  // ---------- Flight log ----------
  const LOG_KEY = "hf_flight_log";
  function loadLog() {
    try {
      const raw = localStorage.getItem(LOG_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }
  function saveLog(log) {
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(log));
    } catch (e) {}
  }
  function addLogEntry(dest) {
    const entry = {
      from: HUB_NAME,
      to: dest.name,
      route: HUB_NAME + " → " + dest.name,
      date: new Date().toISOString(),
      durationMin: Math.round((state.simElapsed / 60) * 10) / 10,
      distanceKm: Math.round(destDistKm(dest) * 10) / 10,
      status: "On Time",
    };
    const log = loadLog();
    log.unshift(entry);
    saveLog(log.slice(0, 20));
    renderLog();
    return entry;
  }

  // ---------- Landing ----------
  function land() {
    state.phase = "landed";
    state.thrust = 0;
    state.vel = new THREE.Vector3();
    state.pos.y = 0;
    const entry = addLogEntry(state.dest);
    $("gameSummaryTitle").textContent = entry.to + " landed safely";
    $("gameSummaryText").textContent = "Flight logged to your travel log. Great landing — the beaches are calling.";
    $("gameSummaryRoute").textContent = entry.route;
    $("gameSummaryDuration").textContent = entry.durationMin + " min";
    $("gameSummaryDist").textContent = Math.round(entry.distanceKm) + " km";
    $("gameSummaryStatus").textContent = entry.status;
    $("gameHud").classList.add("hidden");
    $("gameSummary").classList.remove("hidden");
  }

  // ---------- HUD ----------
  function phaseLabel() {
    if (state.phase === "landed") return "Landed ✓";
    if (state.phase === "takeoff") return "Takeoff";
    if (state.phase === "cruise") return "Cruise";
    if (state.phase === "approach") return "Approach";
    if (state.phase === "landing") return "Landing";
    return "Takeoff";
  }
  function updateHud() {
    $("gameRoute").textContent = HUB_NAME + " → " + (state.dest ? state.dest.name : "Dubai");
    $("gamePhase").textContent = phaseLabel();
    $("gameAlt").textContent = Math.round(state.pos.y * 3280.84) + " ft";
    const spd = Math.round(getSpeedKmh());
    $("gameSpd").textContent = spd + " km/h";
    $("gameHdg").textContent = Math.round(state.yaw * (180 / Math.PI)) % 360 + "°";
    let eta = "—";
    if ((state.phase === "cruise" || state.phase === "approach") && spd > 40) {
      eta = Math.max(1, Math.round((distToDest() / Math.max(1, spd)) * 60)) + " min";
    }
    $("gameEta").textContent = eta;
    const autoBtn = $("gameAutoBtn");
    if (autoBtn) autoBtn.textContent = "Autopilot: " + (state.autopilot ? "ON" : "OFF");
  }

  // ---------- Flight log UI ----------
  function renderLog() {
    const box = $("gameLogList");
    const entries = loadLog();
    if (!entries.length) {
      box.innerHTML = '<p class="game-log-empty">No flights logged yet — your overseas takeoffs will show up here.</p>';
      return;
    }
    box.innerHTML = entries
      .slice(0, 5)
      .map(function (e) {
        return '<div class="game-log-entry"><div><strong>' + e.route + "</strong><span>" + new Date(e.date).toLocaleDateString() + " · " + e.durationMin + " min · " + Math.round(e.distanceKm) + " km</span></div><span class=\"tag\">" + (e.status || "On Time") + "</span></div>";
      })
      .join("");
  }
  function renderLogPanel() {
    const box = $("gameLogEntries");
    const entries = loadLog();
    if (!entries.length) {
      box.innerHTML = '<p class="game-log-empty">No flights logged yet.</p>';
      return;
    }
    box.innerHTML = entries
      .map(function (e) {
        return '<div class="game-log-entry"><div><strong>' + e.route + "</strong><span>" + new Date(e.date).toTimeString().slice(0, 5) + " · Duration " + e.durationMin + " min · " + Math.round(e.distanceKm) + " km · Status " + (e.status || "On Time") + "</span></div></div>";
      })
      .join("");
  }

  // ---------- Input ----------
  const keys = {};
  const mouse = { yaw: 0, pitch: 0, inside: false, touched: false };
  window.addEventListener("keydown", function (e) {
    keys[e.code] = true;
    if (e.code === "KeyC") state.autopilot = !state.autopilot;
    if (e.code === "KeyR") resetFlight();
  });
  window.addEventListener("keyup", function (e) {
    keys[e.code] = false;
  });
  window.addEventListener("mousemove", function (e) {
    if (!mouse.inside) return;
    mouse.touched = true;
    mouse.yaw += e.movementX * 0.004;
  });
  window.addEventListener("wheel", function (e) {
    state.pitchCmd += e.deltaY * 0.002;
  });
  window.addEventListener("mouseenter", function () {
    mouse.inside = true;
  });
  window.addEventListener("mouseleave", function () {
    mouse.inside = false;
  });
  window.addEventListener("blur", function () {
    Object.keys(keys).forEach(function (k) {
      keys[k] = false;
    });
  });

  // ---------- Game loop ----------
  let last = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    update(dt, now);
    renderer.render(scene, camera);
  }

  function update(dt, now) {
    const s = state;
    if (!s.dest) return; // idle at the menu — no flight to simulate yet
    s.simElapsed += dt;
    const dest = s.dest;
    const dx = dest.x - s.pos.x;
    const dz = dest.z - s.pos.z;
    const dist = Math.hypot(dx, dz);
    const desiredYaw = Math.atan2(dx, dz);
    const spd = getSpeedKmh();

    // --- manual control ---
    if (!s.autopilot) {
      if (keys.ArrowUp || keys.KeyW) s.throttle = Math.min(1, s.throttle + 0.015);
      if (keys.ArrowDown || keys.KeyS) s.throttle = Math.max(0, s.throttle - 0.015);
      if (keys.KeyA) s.yaw -= 0.35 * dt;
      if (keys.KeyD) s.yaw += 0.35 * dt;
      if (keys.KeyQ) s.pitch = Math.min(0.6, s.pitch + 0.06 * dt);
      if (keys.KeyE) s.pitch = Math.max(-0.6, s.pitch - 0.06 * dt);
    }
    if (mouse.touched && !s.autopilot) {
      s.yaw = mouse.yaw;
    }

    // --- thrust ---
    let phaseSpeed = 0;
    if (s.phase === "takeoff") phaseSpeed = 210;
    else if (s.phase === "cruise") phaseSpeed = 780;
    else if (s.phase === "approach") phaseSpeed = 300;
    else if (s.phase === "landing") phaseSpeed = dist < 10 ? 50 : 130;

    let thrust = 0;
    if (phaseSpeed > 0) {
      const useAuto = s.autopilot || s.phase === "takeoff" || s.phase === "landing";
      const computed = useAuto
        ? phaseSpeed * DRAG + (phaseSpeed - spd) * SPEED_CTRL
        : Math.max(0, s.throttle) * MAX_THRUST;
      thrust = s.phase === "landing" ? Math.max(-30, computed) : Math.max(0, computed);
    }

    // --- orientation ---
    const level = new THREE.Vector3(Math.sin(s.yaw), 0, Math.cos(s.yaw));
    const dir = new THREE.Vector3(Math.cos(s.pitch) * level.x, Math.sin(s.pitch), Math.cos(s.pitch) * level.z);

    // --- physics ---
    if (s.phase !== "landed") {
      s.vel.x += (dir.x * thrust - s.vel.x * DRAG) * dt;
      s.vel.y += (dir.y * thrust - s.vel.y * DRAG) * dt;
      s.vel.z += (dir.z * thrust - s.vel.z * DRAG) * dt;
      const speedUnits = spd * UNITS_PER_KMH;
      s.pos.addScaledVector(dir, speedUnits * dt);
      if (s.pos.y < 0) s.pos.y = 0;
    }

    // --- phase machine ---
    if (s.phase === "takeoff") {
      s.pitch = Math.min(0.24, (spd / 210) * 0.24);
      if (spd >= 190) {
        s.phase = "cruise";
        s.pitch = 0;
        s.throttle = 0.3;
      }
    } else if (s.phase === "cruise") {
      if (s.autopilot) {
        s.yaw = desiredYaw;
        s.pitch = 0;
      }
      if (dist < 120) s.phase = "approach";
    } else if (s.phase === "approach") {
      if (s.autopilot) {
        s.yaw = desiredYaw;
        s.pitch = descentPitchFor(s.pos.y, 30, spd);
      }
      if (dist < 30 && s.phase === "approach") {
        s.phase = "landing";
        if (!s.autopilot) s.pitch = -0.08;
      }
    } else if (s.phase === "landing") {
      if (s.autopilot) {
        s.yaw = desiredYaw;
        s.pitch = descentPitchFor(s.pos.y, 12, spd);
      } else if (dist < 12) {
        s.pitch = descentPitchFor(s.pos.y, 12, spd);
      }
      if (s.pos.y < 0.5) s.pitch = 0;
      if (dist < 4 && spd < 180 && s.pos.y < 1) {
        land();
      }
    }

    // --- plane transform ---
    const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw);
    const qPitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -s.pitch);
    planeGroup.quaternion.copy(qYaw).multiply(qPitch);
    planeGroup.position.copy(s.pos);

    // --- camera follow ---
    const fh = new THREE.Vector3(Math.cos(s.pitch) * Math.sin(s.yaw), 0, Math.cos(s.pitch) * Math.cos(s.yaw));
    const camTarget = s.pos.clone().addScaledVector(fh, -20).setY(s.pos.y + 3);
    camera.position.lerp(camTarget, 1 - Math.pow(0.9, dt));
    camera.lookAt(s.pos.clone().addScaledVector(fh, 45).setY(s.pos.y + 8));

    updateHud();
  }

  // ---------- Resize ----------
  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener("resize", onResize);

  // ---------- Events wiring ----------
  $("destGrid").addEventListener("click", function (e) {
    const card = e.target.closest(".dest-card");
    if (!card) return;
    const dest = DESTINATIONS.find(function (d) {
      return d.code === card.dataset.dest;
    });
    if (dest) startFlight(dest);
  });
  $("gameAutoBtn").addEventListener("click", function () {
    state.autopilot = !state.autopilot;
    updateHud();
  });
  $("gameMenuBtn").addEventListener("click", function () {
    $("gameHud").classList.add("hidden");
    $("gameMenu").classList.remove("hidden");
  });
  $("gameFlyAgain").addEventListener("click", function () {
    $("gameSummary").classList.add("hidden");
    $("gameHud").classList.remove("hidden");
    resetFlight();
  });
  $("gameChangeDest").addEventListener("click", function () {
    $("gameSummary").classList.add("hidden");
    $("gameHud").classList.add("hidden");
    $("gameMenu").classList.remove("hidden");
  });
  $("gameLogClose").addEventListener("click", function () {
    $("gameLogPanel").classList.add("hidden");
  });
  $("gameLogOpen").addEventListener("click", function () {
    $("gameLogPanel").classList.remove("hidden");
    renderLogPanel();
  });
  $("gameLogClear").addEventListener("click", function () {
    saveLog([]);
    renderLog();
    renderLogPanel();
  });

  // ---------- Start ----------
  renderLog();
  requestAnimationFrame(tick);
})();
