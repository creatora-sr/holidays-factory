/* Automated Playwright CLI smoke check for Holidays Factory.
   Run: playwright-cli run-code --filename=tests/smoke.js
   Returns a JSON report; the same cases are documented in docs/test-cases.md. */
async page => {
  const results = [];
  const consoleErrors = [];
  const failedLocalRequests = [];
  const base = "http://127.0.0.1:4173/";
  const check = (id, ok, detail) => results.push({ id, status: ok ? "PASS" : "FAIL", detail: String(detail) });

  page.on("console", msg => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("requestfailed", req => {
    if (req.url().startsWith(base)) failedLocalRequests.push(req.url() + " :: " + (req.failure() || {}).errorText);
  });

  await page.setViewportSize({ width: 1440, height: 900 });

  /* TC-01, TC-02, TC-18, TC-19 (desktop): every page */
  const pageNames = ["index.html", "destinations.html", "packages.html", "about.html", "contact.html"];
  for (const name of pageNames) {
    const response = await page.goto(base + name);
    const info = await page.evaluate(() => ({
      title: document.title,
      lang: document.documentElement.lang,
      nav: document.querySelectorAll("#primaryNav a").length,
      active: [...document.querySelectorAll('#primaryNav [aria-current="page"]')].map(a => a.textContent.trim()),
      mail: Boolean(document.querySelector('a[href^="mailto:"]')),
      tel: Boolean(document.querySelector('a[href^="tel:"]')),
      year: document.querySelector("#year").textContent,
      overflow: document.documentElement.scrollWidth > window.innerWidth
    }));
    check("TC-01:" + name, response.status() === 200 && info.title.length > 10 && info.lang === "en", JSON.stringify(info));
    /* nav count varies per page (5-8 links); require a populated nav + one active link */
    check("TC-02:" + name, info.nav >= 5 && info.active.length === 1 && info.mail && info.tel, "nav=" + info.nav + " active=" + info.active.join(",") + " mail=" + info.mail + " tel=" + info.tel);
    check("TC-18:" + name, info.year === String(new Date().getFullYear()), info.year);
    check("TC-19-desktop:" + name, !info.overflow, "overflow=" + info.overflow);
  }

  /* TC-03, TC-17: home content */
  await page.goto(base);
  const hero = await page.evaluate(() => ({
    h1: document.querySelector("h1").textContent.replace(/\s+/g, " ").trim(),
    ctas: [...document.querySelectorAll(".hero-actions a")].map(a => a.getAttribute("href")),
    stats: document.querySelectorAll(".trust-row > div").length,
    testimonials: document.querySelectorAll(".quote-card").length
  }));
  check("TC-03", hero.h1.includes("good stories") && hero.ctas[0] === "packages.html" && hero.ctas[1] === "destinations.html", JSON.stringify(hero));
  check("TC-17", hero.stats === 3 && hero.testimonials === 3, JSON.stringify(hero));

  /* TC-04: planner routes to pre-filtered packages */
  await page.selectOption("#quickDestination", "Singapore");
  await page.selectOption("#quickMonth", "December");
  await page.fill("#quickTravelers", "3");
  await page.click('#quickPlanForm button[type="submit"]');
  await page.waitForURL("**/packages.html?*");
  const planner = await page.evaluate(() => ({
    query: location.search,
    dest: document.querySelector("#filterDestination").value,
    note: document.querySelector("#plannerNote").textContent,
    count: document.querySelector("#packageCount").textContent
  }));
  check("TC-04", planner.query.includes("destination=Singapore") && planner.query.includes("month=December") && planner.query.includes("travelers=3") && planner.dest === "Singapore" && planner.note.includes("December") && planner.note.includes("3"), JSON.stringify(planner));

  /* TC-05: destinations catalogue */
  await page.goto(base + "destinations.html");
  const dest = await page.evaluate(() => ({
    cards: document.querySelectorAll(".dest-card").length,
    links: [...document.querySelectorAll(".dest-card a")].map(a => a.getAttribute("href"))
  }));
  check("TC-05", dest.cards === 9 && dest.links.length === 9 && dest.links.every(h => h.startsWith("packages.html?destination=")), JSON.stringify(dest));

  /* TC-06, TC-11 (packages): catalogue */
  await page.goto(base + "packages.html");
  const pkg = await page.evaluate(() => ({
    cards: document.querySelectorAll("#packageGrid .package-card").length,
    complete: [...document.querySelectorAll("#packageGrid .package-card")].every(c => c.querySelector(".price") && c.querySelector(".rating") && c.querySelector("img") && c.querySelector(".details-btn")),
    faq: document.querySelectorAll(".faq details").length
  }));
  check("TC-06", pkg.cards === 9 && pkg.complete, JSON.stringify(pkg));
  check("TC-11-pkg", pkg.faq === 4, "faq=" + pkg.faq);

  const visible = () => page.evaluate(() => [...document.querySelectorAll("#packageGrid .package-card")].filter(c => !c.hidden).map(c => c.dataset.destination));

  /* TC-07: destination filter */
  await page.selectOption("#filterDestination", "Kashmir");
  const v1 = await visible();
  const c1 = await page.textContent("#packageCount");
  check("TC-07", v1.length === 1 && v1[0] === "Kashmir" && c1 === "1 holiday found", v1.join(",") + " | " + c1);

  /* TC-08: empty state + reset */
  await page.selectOption("#filterDestination", "Singapore");
  await page.selectOption("#filterBudget", "under50");
  const v2 = await visible();
  const empty = await page.locator("#noPackages").isVisible();
  const c2 = await page.textContent("#packageCount");
  check("TC-08", v2.length === 0 && empty && c2 === "0 holidays found", "visible=" + v2.length + " empty=" + empty + " count=" + c2);
  await page.click("#resetFilters");
  await page.waitForTimeout(60);
  const v3 = await visible();
  check("TC-08-reset", v3.length === 9, "visible=" + v3.length);

  /* TC-09: style chips */
  await page.click('.chip[data-type="city"]');
  const v4 = await visible();
  await page.click('.chip[data-type="beach"]');
  const v5 = await visible();
  check("TC-09", v4.length === 3 && v5.length === 1 && v5[0] === "Thailand", "city=" + v4.length + " beach=" + v5.length);
  await page.click('.chip[data-type="all"]');

  /* TC-10: detail dialog */
  await page.click("#packageGrid .package-card:first-child .details-btn");
  const dialog = await page.evaluate(() => ({
    open: document.querySelector("#packageDialog").open,
    title: document.querySelector("#dialogTitle").textContent,
    price: document.querySelector("#dialogPrice").textContent,
    items: document.querySelectorAll("#dialogList li").length
  }));
  await page.click("#dialogClose");
  const closed = await page.evaluate(() => !document.querySelector("#packageDialog").open);
  check("TC-10", dialog.open && dialog.title.includes("Singapore City Break") && dialog.price.includes("72,000") && dialog.items === 5 && closed, JSON.stringify(dialog) + " closed=" + closed);

  /* TC-11 (FAQ): accordion */
  await page.click(".faq details:first-child summary");
  const faqOpen = await page.evaluate(() => document.querySelector(".faq details").open);
  check("TC-11-faq", faqOpen, "open=" + faqOpen);

  /* TC-15: newsletter invalid then valid (persisted through the API) */
  await page.evaluate(() => localStorage.clear());
  const newsletterEmail = `smoke.sub.${Date.now()}@example.com`;
  await page.fill("#newsletterEmail", "bad-email");
  await page.click('#newsletterForm button[type="submit"]');
  const badSub = await page.evaluate(() => ({
    err: document.querySelector("#newsletterError").textContent,
    source: document.querySelector("#newsletterForm").dataset.source || ""
  }));
  await page.fill("#newsletterEmail", newsletterEmail);
  await page.click('#newsletterForm button[type="submit"]');
  await page.waitForSelector('#newsletterForm[data-source="api"]');
  const goodSub = await page.evaluate(async email => {
    const token = sessionStorage.getItem("hf_admin_token") || "";
    const response = await fetch("/api/subscribers", { headers: { "X-Admin-Token": token } });
    const data = await response.json();
    return {
      toast: document.querySelector("#toast") ? document.querySelector("#toast").textContent : "",
      records: data.items.filter(row => row.email === email)
    };
  }, newsletterEmail);
  check("TC-15", badSub.err.length > 0 && badSub.source === "" && goodSub.records.length === 1 && goodSub.toast.length > 0, JSON.stringify({ badSub, goodSub, newsletterEmail }));

  /* TC-12, TC-13, TC-14, TC-11 (contact): enquiry form */
  await page.goto(base + "contact.html");
  await page.click('#enquiryForm button[type="submit"]');
  const invalid = await page.evaluate(() => ({
    errors: [...document.querySelectorAll("#enquiryForm .field-error")].filter(e => e.textContent.trim()).map(e => e.textContent.trim()),
    status: document.querySelector("#formStatus").className,
    stored: JSON.parse(localStorage.getItem("hf_enquiries") || "[]").length
  }));
  check("TC-12", invalid.errors.length === 5 && invalid.status.includes("error") && invalid.stored === 0, JSON.stringify(invalid));

  const contactEmail = `contact.smoke.${Date.now()}@example.com`;
  await page.fill("#enquiryName", "Test Traveller");
  await page.fill("#enquiryEmail", "abc");
  await page.selectOption("#enquiryDestination", "Singapore");
  await page.fill("#enquiryMessage", "Two adults in December");
  await page.check("#enquiryConsent");
  await page.click('#enquiryForm button[type="submit"]');
  const badEmail = await page.evaluate(() => ({
    err: document.querySelector("#emailError").textContent,
    status: document.querySelector("#formStatus").className
  }));
  check("TC-13", badEmail.err.length > 0 && badEmail.status.includes("error"), JSON.stringify(badEmail));

  await page.fill("#enquiryEmail", contactEmail);
  await page.click('#enquiryForm button[type="submit"]');
  await page.waitForSelector('#formStatus[data-source="api"]');
  const good = await page.evaluate(async email => {
    const token = sessionStorage.getItem("hf_admin_token") || "";
    const response = await fetch("/api/enquiries?email=" + encodeURIComponent(email), { headers: { "X-Admin-Token": token } });
    const data = await response.json();
    return {
      status: document.querySelector("#formStatus").className,
      msg: document.querySelector("#formStatus").textContent,
      name: document.querySelector("#enquiryName").value,
      records: data.items.filter(row => row.email === email)
    };
  }, contactEmail);
  check("TC-14", good.status.includes("success") && good.name === "" && good.records.length === 1 && good.records[0].name === "Test Traveller", JSON.stringify({ good, contactEmail }));
  const contactFaq = await page.evaluate(() => document.querySelectorAll(".faq details").length);
  check("TC-11-contact", contactFaq === 3, "faq=" + contactFaq);

  /* TC-16, TC-19 (mobile): menu + overflow */
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "contact.html");
  const menuBefore = await page.locator("#primaryNav").isVisible();
  await page.click("#navToggle");
  const menuAfter = await page.locator("#primaryNav").isVisible();
  const expanded = await page.getAttribute("#navToggle", "aria-expanded");
  await page.click('#primaryNav a[href="packages.html"]');
  await page.waitForURL("**/packages.html");
  const menuClosed = !(await page.locator("#primaryNav").isVisible());
  const mobileOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check("TC-16", !menuBefore && menuAfter && expanded === "true" && menuClosed, "before=" + menuBefore + " after=" + menuAfter + " expanded=" + expanded + " closed=" + menuClosed);
  check("TC-19-mobile-packages", !mobileOverflow, "overflow=" + mobileOverflow);

  /* TC-19 (tablet) + TC-22: console cleanliness */
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto(base + "index.html");
  const tabletOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check("TC-19-tablet", !tabletOverflow, "overflow=" + tabletOverflow);
  await page.goto(base + "packages.html");
  check("TC-22", consoleErrors.length === 0 && failedLocalRequests.length === 0, "console=" + JSON.stringify(consoleErrors) + " failedLocal=" + JSON.stringify(failedLocalRequests));

  return {
    runAt: new Date().toISOString(),
    total: results.length,
    passed: results.filter(r => r.status === "PASS").length,
    failed: results.filter(r => r.status === "FAIL").length,
    results
  };
}
