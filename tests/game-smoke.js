/* Playwright CLI smoke check for the Flight Log game page.
   Run: playwright-cli open http://127.0.0.1:4173/  (then this script) */
async page => {
  const results = [];
  const consoleErrors = [];
  const check = (id, ok, detail) => results.push({ id, status: ok ? "PASS" : "FAIL", detail: String(detail) });
  page.on("console", msg => { if (msg.type() === "error") consoleErrors.push(msg.text()); });

  await page.goto("http://127.0.0.1:4173/game.html?poster=0");
  const initial = await page.evaluate(() => ({
    title: document.title,
    cards: document.querySelectorAll(".dest-card").length,
    menu: !document.getElementById("gameMenu").classList.contains("hidden"),
    hud: !document.getElementById("gameHud").classList.contains("hidden"),
    canvas: !!document.querySelector("#gameRoot canvas")
  }));
  check("G-01 load", initial.title.includes("Flight Log") && initial.cards === 6 && initial.menu && !initial.hud && initial.canvas, JSON.stringify(initial));

  await page.click('[data-dest="DXB"]');
  const started = await page.evaluate(() => ({
    menu: document.getElementById("gameMenu").classList.contains("hidden"),
    hud: !document.getElementById("gameHud").classList.contains("hidden"),
    route: document.getElementById("gameRoute").textContent,
    auto: document.getElementById("gameAutoBtn").textContent
  }));
  check("G-02 start", started.menu && started.hud && started.route.includes("Dubai") && started.auto.includes("ON"), JSON.stringify(started));

  await page.waitForTimeout(8000);
  const flying = await page.evaluate(() => ({
    phase: document.getElementById("gamePhase").textContent,
    spd: parseInt(document.getElementById("gameSpd").textContent, 10),
    alt: parseInt(document.getElementById("gameAlt").textContent, 10)
  }));
  check("G-03 flying", flying.spd > 0 && flying.alt > 0, JSON.stringify(flying));

  await page.click("#gameAutoBtn");
  const autoOff = await page.evaluate(() => document.getElementById("gameAutoBtn").textContent);
  check("G-04 autopilot toggle", autoOff.includes("OFF"), autoOff);

  await page.click("#gameMenuBtn");
  await page.click("#gameLogOpen");
  const logPanel = await page.evaluate(() => ({
    open: !document.getElementById("gameLogPanel").classList.contains("hidden"),
    entries: document.querySelectorAll("#gameLogEntries .game-log-entry").length
  }));
  check("G-05 log panel", logPanel.open, JSON.stringify(logPanel));
  await page.click("#gameLogClose");

  check("G-06 console", consoleErrors.length === 0, JSON.stringify(consoleErrors));
  return {
    runAt: new Date().toISOString(),
    total: results.length,
    passed: results.filter(r => r.status === "PASS").length,
    failed: results.filter(r => r.status === "FAIL").length,
    results
  };
}
