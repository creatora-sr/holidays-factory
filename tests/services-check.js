/* Playwright CLI check for the travel-services feature.
   Run: playwright-cli run-code --filename=tests/services-check.js */
async page => {
  const results = [];
  const errors = [];
  const base = "http://127.0.0.1:4173/";
  const check = (id, ok, detail) => results.push({ id, status: ok ? "PASS" : "FAIL", detail: String(detail) });
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });

  const pages = ["index.html", "destinations.html", "packages.html", "about.html", "contact.html", "bookings.html", "game.html"];
  for (const name of pages) {
    const response = await page.goto(base + name + "?poster=0");
    const info = await page.evaluate(() => ({
      launcher: Boolean(document.querySelector("#serviceLauncher")),
      nav: Boolean(document.querySelector("#navServices")),
      dialog: Boolean(document.querySelector("#serviceDialog")),
      menuItems: document.querySelectorAll(".service-menu-item").length,
      overflow: document.documentElement.scrollWidth > window.innerWidth
    }));
    check("present:" + name, response.status() === 200 && info.launcher && info.nav && info.dialog && info.menuItems === 8, JSON.stringify(info));
    check("no-overflow:" + name, !info.overflow, "overflow=" + info.overflow);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + "?poster=0");

  const grid = await page.evaluate(() => {
    const cards = [...document.querySelectorAll(".service-card")];
    return {
      count: cards.length,
      ids: cards.map(c => c.dataset.service),
      loaded: cards.filter(c => { const i = c.querySelector("img"); return i && i.complete && i.naturalWidth > 0; }).length
    };
  });
  check("home-grid", grid.count === 8 && grid.loaded === 8, JSON.stringify(grid));

  const expected = {
    flights: "Flights", bus: "Bus Booking", car: "Car Rental", hotels: "Hotels",
    "multi-city": "Multi-City Trips", packages: "Travel Packages", offers: "Special Offers", bookings: "My Bookings"
  };
  for (const [id, title] of Object.entries(expected)) {
    await page.click('.service-card[data-service="' + id + '"]');
    await page.waitForFunction(() => {
      const imgs = [...document.querySelectorAll(".service-shot img")];
      return imgs.length > 0 && imgs.every(i => i.complete && i.naturalWidth > 0);
    }, null, { timeout: 5000 });
    const detail = await page.evaluate(() => {
      const d = document.querySelector("#serviceDialog");
      const imgs = [...document.querySelectorAll(".service-shot img")];
      return {
        open: d.open,
        title: document.querySelector("#serviceDialogTitle").textContent,
        facilities: document.querySelectorAll("#serviceDialogList li").length,
        shots: imgs.length,
        loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length,
        cta: document.querySelector("#serviceDialogCta").getAttribute("href")
      };
    });
    check("dialog:" + id, detail.open && detail.title === title && detail.facilities >= 4 && detail.shots >= 2 && detail.loaded === detail.shots && Boolean(detail.cta), JSON.stringify(detail));
    await page.click("#serviceDialogClose");
  }

  await page.click("#serviceLauncher");
  const launcherMenu = await page.evaluate(() => {
    const m = document.querySelector("#serviceMenu");
    const b = m.getBoundingClientRect();
    return { visible: !m.hidden, top: b.top, bottom: b.bottom, left: b.left, inView: b.top >= 0 && b.bottom <= window.innerHeight && b.left >= 0 };
  });
  check("launcher-menu", launcherMenu.visible && launcherMenu.inView, JSON.stringify(launcherMenu));
  await page.keyboard.press("Escape");

  await page.click("#navServices");
  const navMenu = await page.evaluate(() => {
    const m = document.querySelector("#serviceMenu");
    const b = m.getBoundingClientRect();
    const h = document.querySelector("#siteHeader").getBoundingClientRect();
    return { visible: !m.hidden, belowHeader: b.top >= h.bottom - 1, inView: b.bottom <= window.innerHeight };
  });
  check("nav-menu", navMenu.visible && navMenu.belowHeader && navMenu.inView, JSON.stringify(navMenu));

  await page.click('.service-menu-item[data-service="car"]');
  const fromMenu = await page.evaluate(() => ({ open: document.querySelector("#serviceDialog").open, title: document.querySelector("#serviceDialogTitle").textContent }));
  check("menu-item-opens-dialog", fromMenu.open && fromMenu.title === "Car Rental", JSON.stringify(fromMenu));
  await page.click("#serviceDialogClose");

  await page.goto(base + "?poster=0&service=hotels");
  await page.waitForLoadState("load");
  const deep = await page.evaluate(() => ({ open: document.querySelector("#serviceDialog").open, title: document.querySelector("#serviceDialogTitle").textContent }));
  check("deep-link", deep.open && deep.title === "Hotels", JSON.stringify(deep));

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "?poster=0");
  await page.click("#serviceLauncher");
  const mobile = await page.evaluate(() => {
    const m = document.querySelector("#serviceMenu");
    const b = m.getBoundingClientRect();
    return { visible: !m.hidden, sheet: m.classList.contains("menu-sheet"), inView: b.top >= 0 && b.bottom <= window.innerHeight && b.left >= 0 && b.right <= window.innerWidth };
  });
  check("mobile-menu", mobile.visible && mobile.sheet && mobile.inView, JSON.stringify(mobile));

  // bookings.html has a pre-existing inline script blocked by the site CSP;
  // ignore that known message and report only errors introduced by this feature.
  const featureErrors = errors.filter(e => !/inline script violates/i.test(e));
  check("console-errors", featureErrors.length === 0, featureErrors.join(" | ") || "none (pre-existing bookings.html CSP message ignored)");
  const failed = results.filter(r => r.status === "FAIL");
  return { total: results.length, passed: results.length - failed.length, failed, results };
}
