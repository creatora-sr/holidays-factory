/* ============================================================
   Forms end-to-end check — contact/enquiry, newsletter, booking.
   Zero test-runner; uses playwright-core bundled with @playwright/cli.

   Requires backend: node server/index.js  (http://127.0.0.1:4173)
   Run:  node tests/forms-check.js

   Collects evidence in evidence/forms/:
     forms-results.json        assertion report
     *.png                     screenshots (before/after submit per form)
     network.log               captured /api/* requests + statuses
   ============================================================ */
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { DatabaseSync } = require("node:sqlite");

/* --- locate playwright-core (local install, else global @playwright/cli) --- */
function loadChromium() {
  const candidates = [
    "playwright-core",
    "playwright",
    path.join(__dirname, "..", "node_modules", "playwright-core"),
    path.join(__dirname, "..", "node_modules", "playwright")
  ];
  // global npm root (node_modules next to the `node` binary)
  const globalRoots = [
    path.join(process.execPath, "..", "node_modules"),
    path.join(os.homedir(), "AppData", "Local", "Microsoft", "WinGet", "Packages")
  ];
  for (const root of globalRoots) {
    try {
      if (fs.existsSync(root)) {
        for (const entry of fs.readdirSync(root)) {
          candidates.push(path.join(root, entry));
        }
      }
    } catch { /* ignore */ }
  }
  // search @playwright/cli nested node_modules
  const found = [];
  const seen = new Set();
  function scan(dir, depth) {
    if (depth < 0 || seen.has(dir)) return;
    seen.add(dir);
    let entries = [];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name === "playwright-core" || e.name === "playwright") found.push(p);
        scan(p, depth - 1);
      }
    }
  }
  for (const c of candidates) {
    try { const ch = require(c).chromium; if (ch) return ch; } catch { /* try next */ }
  }
  for (const root of globalRoots) scan(root, 5);
  for (const p of found) {
    try { const ch = require(p).chromium; if (ch) return ch; } catch { /* try next */ }
  }
  throw new Error("Could not locate playwright-core. Install @playwright/cli or playwright.");
}

const chromium = loadChromium();
const BASE = process.env.BASE_URL || "http://127.0.0.1:4173";
const ROOT = path.resolve(__dirname, "..");
const EVIDENCE = path.join(ROOT, "evidence", "forms");
fs.mkdirSync(EVIDENCE, { recursive: true });

const results = [];
const networkLog = [];
const check = (id, ok, detail) => results.push({ id, status: ok ? "PASS" : "FAIL", detail: String(detail) });

const stamp = Date.now();
const contactEmail = `e2e.contact.${stamp}@example.com`;
const newsletterEmail = `e2e.newsletter.${stamp}@example.com`;
const bookingEmail = `e2e.booking.${stamp}@example.com`;
const newsletterEmail2 = `e2e.newsletter.bookings.${stamp}@example.com`;

function dbCounts() {
  const db = new DatabaseSync(path.join(ROOT, "data", "holidays_factory.db"), { readOnly: true });
  try {
    const count = t => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
    return { enquiries: count("enquiries"), subscribers: count("subscribers"), bookings: count("bookings") };
  } finally { db.close(); }
}

function dbFind(table, where, params) {
  const db = new DatabaseSync(path.join(ROOT, "data", "holidays_factory.db"), { readOnly: true });
  try { return db.prepare(`SELECT * FROM ${table} WHERE ${where} ORDER BY id DESC LIMIT 5`).all(...params); }
  finally { db.close(); }
}

(async () => {
  const adminToken = fs.readFileSync(path.join(ROOT, "data", "admin-token.txt"), "utf8").trim();
  const before = dbCounts();

  const browser = await chromium.launch({ headless: true, channel: "chrome" });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", msg => { if (msg.type() === "error") consoleErrors.push(msg.text()); });
  page.on("pageerror", err => pageErrors.push(String(err)));
  page.on("request", req => { if (req.url().includes("/api/")) networkLog.push(`[req] ${req.method()} ${req.url()}`); });
  page.on("response", res => { if (res.url().includes("/api/")) networkLog.push(`[res] ${res.status()} ${res.url()}`); });

  /* ================= CONTACT / ENQUIRY FORM ================= */
  await page.goto(BASE + "/contact.html", { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(EVIDENCE, "01-contact-page.png"), fullPage: true });

  check("CONTACT-01 form present", await page.locator("#enquiryForm").count() === 1, "selector #enquiryForm");
  check("CONTACT-02 newsletter present on contact page", await page.locator("#newsletterForm").count() === 1, "selector #newsletterForm");

  // Empty submit -> 5 inline errors, no API call, nothing stored
  const apiCallsBefore = networkLog.filter(l => l.includes("POST")).length;
  await page.click('#enquiryForm button[type="submit"]');
  await page.waitForTimeout(300);
  const invalid = await page.evaluate(() => ({
    errors: [...document.querySelectorAll("#enquiryForm .field-error")].filter(e => e.textContent.trim()).map(e => e.textContent.trim()),
    statusClass: document.querySelector("#formStatus").className,
    statusText: document.querySelector("#formStatus").textContent,
    stored: JSON.parse(localStorage.getItem("hf_enquiries") || "[]").length
  }));
  check("CONTACT-03 empty submit blocked", invalid.errors.length === 5 && invalid.statusClass.includes("error") && invalid.stored === 0, JSON.stringify(invalid));
  check("CONTACT-04 no API call on invalid", networkLog.filter(l => l.includes("POST")).length === apiCallsBefore, "POST count unchanged");
  await page.screenshot({ path: path.join(EVIDENCE, "02-contact-validation-errors.png"), fullPage: true });

  // Invalid email
  await page.fill("#enquiryName", "E2E Traveller");
  await page.fill("#enquiryEmail", "not-an-email");
  await page.selectOption("#enquiryDestination", "Singapore");
  await page.fill("#enquiryMessage", "Two adults in December");
  await page.check("#enquiryConsent");
  await page.click('#enquiryForm button[type="submit"]');
  await page.waitForTimeout(300);
  const badEmail = await page.evaluate(() => ({
    err: document.querySelector("#emailError").textContent,
    statusClass: document.querySelector("#formStatus").className
  }));
  check("CONTACT-05 invalid email blocked", badEmail.err.length > 0 && badEmail.statusClass.includes("error"), JSON.stringify(badEmail));

  // Valid submit -> real API persistence
  await page.fill("#enquiryEmail", contactEmail);
  await page.fill("#enquiryPhone", "+91 98765 43210");
  await page.selectOption("#enquiryMonth", "December");
  await page.fill("#enquiryTravelers", "3");
  await page.fill("#enquiryMessage", "Two adults plus one child, 5 nights in December, honeymoon style");
  await page.click('#enquiryForm button[type="submit"]');
  await page.waitForSelector('#formStatus[data-source="api"]', { timeout: 8000 });
  const good = await page.evaluate(() => ({
    statusClass: document.querySelector("#formStatus").className,
    msg: document.querySelector("#formStatus").textContent,
    nameAfterReset: document.querySelector("#enquiryName").value,
    source: document.querySelector("#formStatus").dataset.source
  }));
  check("CONTACT-06 valid submit saved via API", good.statusClass.includes("success") && good.source === "api" && good.msg.includes("Enquiry #"), JSON.stringify(good));
  check("CONTACT-07 form reset after success", good.nameAfterReset === "", JSON.stringify(good));
  const toastText = await page.evaluate(() => document.querySelector("#toast") ? document.querySelector("#toast").textContent : "");
  check("CONTACT-08 toast shown", toastText.length > 0, `toast="${toastText}"`);
  await page.screenshot({ path: path.join(EVIDENCE, "03-contact-success.png"), fullPage: true });

  // Server-side persistence + admin read-back
  const savedEnquiry = dbFind("enquiries", "email = ?", [contactEmail])[0];
  check("CONTACT-09 persisted in SQLite", Boolean(savedEnquiry) && savedEnquiry.name === "E2E Traveller" && savedEnquiry.destination === "Singapore" && savedEnquiry.travelers === 3 && savedEnquiry.message.includes("honeymoon") && savedEnquiry.phone.includes("98765"), JSON.stringify(savedEnquiry || null));
  const adminEnq = await (await page.request.get(BASE + "/api/enquiries?email=" + encodeURIComponent(contactEmail), { headers: { "X-Admin-Token": adminToken } })).json();
  check("CONTACT-10 admin API read-back", adminEnq.ok && adminEnq.items.length === 1 && adminEnq.items[0].email === contactEmail, JSON.stringify(adminEnq));

  /* ================= NEWSLETTER (contact page) ================= */
  // Invalid email
  await page.fill("#newsletterEmail", "nope");
  await page.click('#newsletterForm button[type="submit"]');
  await page.waitForTimeout(250);
  const nlBad = await page.evaluate(() => document.querySelector("#newsletterError").textContent);
  check("NEWS-01 invalid email blocked", nlBad.length > 0, nlBad);

  // Valid email -> API + persisted
  await page.fill("#newsletterEmail", newsletterEmail);
  await page.click('#newsletterForm button[type="submit"]');
  await page.waitForSelector('#newsletterForm[data-source="api"]', { timeout: 8000 });
  const nlGood = await page.evaluate(() => ({
    toast: document.querySelector("#toast") ? document.querySelector("#toast").textContent : "",
    value: document.querySelector("#newsletterEmail").value,
    source: document.querySelector("#newsletterForm").dataset.source
  }));
  check("NEWS-02 subscribed via API", nlGood.source === "api" && nlGood.toast.length > 0 && nlGood.value === "", JSON.stringify(nlGood));
  await page.screenshot({ path: path.join(EVIDENCE, "04-newsletter-success.png"), fullPage: true });

  const savedSub = dbFind("subscribers", "email = ?", [newsletterEmail])[0];
  check("NEWS-03 persisted in SQLite", Boolean(savedSub) && savedSub.email === newsletterEmail, JSON.stringify(savedSub || null));

  // Duplicate subscription -> duplicate=true, still one row
  await page.fill("#newsletterEmail", newsletterEmail);
  await page.click('#newsletterForm button[type="submit"]');
  await page.waitForTimeout(700);
  const dup = await page.evaluate(() => document.querySelector("#toast") ? document.querySelector("#toast").textContent : "");
  const dupCount = dbFind("subscribers", "email = ?", [newsletterEmail]).length;
  check("NEWS-04 duplicate handled", dup.toLowerCase().includes("already") && dupCount === 1, `toast="${dup}" rows=${dupCount}`);

  // Admin read-back
  const adminSubs = await (await page.request.get(BASE + "/api/subscribers", { headers: { "X-Admin-Token": adminToken } })).json();
  check("NEWS-05 admin API read-back", adminSubs.ok && adminSubs.items.some(r => r.email === newsletterEmail), "count=" + adminSubs.count);

  /* ================= BOOKING FORM (bookings.html) ================= */
  await page.goto(BASE + "/bookings.html", { waitUntil: "networkidle" });
  await page.screenshot({ path: path.join(EVIDENCE, "05-booking-page.png"), fullPage: true });

  check("BOOK-01 form present", await page.locator("#bookingForm").count() === 1, "selector #bookingForm");
  check("BOOK-02 novalidate + status", await page.locator("#bookingForm[novalidate]").count() === 1 && await page.locator("#bookingStatus").count() === 1, "form-status + novalidate");
  check("BOOK-03 contact fields", await page.locator("#bookingName").count() === 1 && await page.locator("#bookingEmail").count() === 1, "name+email");
  check("BOOK-04 multi-city default stop", await page.locator("#multiCityList select").count() >= 1, "count=" + await page.locator("#multiCityList select").count());
  check("BOOK-05 newsletter on bookings page", await page.locator("#newsletterForm").count() === 1, "selector #newsletterForm");

  // Native reload tracking
  let nativeReload = false;
  const onNav = frame => { if (frame === page.mainFrame() && page.url().includes("?")) nativeReload = true; };
  page.on("framenavigated", onNav);
  const urlBefore = page.url();

  // Empty submit -> inline error, no reload, no POST
  const bookPostsBefore = networkLog.filter(l => l.includes("POST") && l.includes("/api/bookings")).length;
  await page.click('#bookingForm button[type="submit"]');
  await page.waitForTimeout(300);
  const bookInvalid = await page.evaluate(() => ({
    nameErr: document.querySelector("#bookingNameError").textContent,
    emailErr: document.querySelector("#bookingEmailError").textContent,
    statusClass: document.querySelector("#bookingStatus").className,
    statusText: document.querySelector("#bookingStatus").textContent
  }));
  check("BOOK-06 empty submit blocked", bookInvalid.nameErr.length > 0 && bookInvalid.emailErr.length > 0 && bookInvalid.statusClass.includes("error"), JSON.stringify(bookInvalid));
  check("BOOK-07 no native page reload", !nativeReload && page.url() === urlBefore, `url=${page.url()}`);
  check("BOOK-08 no API call when invalid", networkLog.filter(l => l.includes("POST") && l.includes("/api/bookings")).length === bookPostsBefore, "POST count unchanged");
  await page.screenshot({ path: path.join(EVIDENCE, "06-booking-validation-errors.png"), fullPage: true });

  // Invalid email
  await page.fill("#bookingName", "Ria Booking");
  await page.fill("#bookingEmail", "bad-email");
  await page.click('#bookingForm button[type="submit"]');
  await page.waitForTimeout(250);
  const bookBadEmail = await page.evaluate(() => document.querySelector("#bookingEmailError").textContent);
  check("BOOK-09 invalid email blocked", bookBadEmail.length > 0, bookBadEmail);

  // Valid single-city booking
  await page.fill("#bookingEmail", bookingEmail);
  await page.fill("#bookingPhone", "+91 93183 86781");
  await page.selectOption("#currency", "INR");
  await page.selectOption("#transport", "flight");
  await page.selectOption("#departure", "DEL");
  await page.selectOption("#arrival", "SIN");
  await page.selectOption("#adults", "2");
  await page.selectOption("#children", "1");
  await page.selectOption("#seniors", "0");
  await page.click('#bookingForm button[type="submit"]');
  await page.waitForSelector('#bookingStatus.success', { timeout: 8000 });
  const bookGood = await page.evaluate(() => ({
    statusClass: document.querySelector("#bookingStatus").className,
    msg: document.querySelector("#bookingStatus").textContent,
    source: document.querySelector("#bookingForm").dataset.source || "",
    nameAfterReset: document.querySelector("#bookingName").value
  }));
  check("BOOK-10 booking saved via API", bookGood.statusClass.includes("success") && bookGood.source === "api" && /#\d+/.test(bookGood.msg), JSON.stringify(bookGood));
  check("BOOK-11 form reset after success", bookGood.nameAfterReset === "", JSON.stringify(bookGood));
  await page.screenshot({ path: path.join(EVIDENCE, "07-booking-success.png"), fullPage: true });

  const savedBooking = dbFind("bookings", "email = ?", [bookingEmail])[0];
  check("BOOK-12 persisted in SQLite", Boolean(savedBooking) && savedBooking.name === "Ria Booking" && savedBooking.departure === "DEL" && savedBooking.arrival === "SIN" && savedBooking.adults === 2 && savedBooking.children === 1 && savedBooking.currency === "INR" && savedBooking.transport === "flight", JSON.stringify(savedBooking || null));
  const adminBookings = await (await page.request.get(BASE + "/api/bookings", { headers: { "X-Admin-Token": adminToken } })).json();
  check("BOOK-13 admin API read-back", adminBookings.ok && adminBookings.items.some(r => r.email === bookingEmail), "count=" + adminBookings.count);

  // Multi-city booking
  await page.selectOption("#tripType", "multi");
  await page.fill("#bookingName", "Multi City Traveller");
  await page.fill("#bookingEmail", `e2e.multi.${stamp}@example.com`);
  await page.selectOption("#departure", "DEL");
  await page.selectOption("#arrival", "SIN");
  const stopsBefore = await page.locator("#multiCityList select").count();
  await page.click("#addCityBtn");
  const stopsAfter = await page.locator("#multiCityList select").count();
  // choose distinct stops
  const stopSelects = page.locator("#multiCityList select");
  const nStops = await stopSelects.count();
  if (nStops >= 1) await stopSelects.nth(0).selectOption("Dubai");
  if (nStops >= 2) await stopSelects.nth(1).selectOption("Bangkok");
  await page.click('#bookingForm button[type="submit"]');
  await page.waitForSelector('#bookingStatus.success', { timeout: 8000 });
  const multiRows = dbFind("bookings", "email = ?", [`e2e.multi.${stamp}@example.com`]);
  let multiStops = null;
  try { multiStops = JSON.parse((multiRows[0] || {}).stops || "[]"); } catch { multiStops = "parse-error"; }
  check("BOOK-14 multi-city add stop", stopsAfter === stopsBefore + 1, `before=${stopsBefore} after=${stopsAfter}`);
  check("BOOK-15 multi-city persisted", multiRows.length === 1 && multiRows[0].trip_type === "multi" && Array.isArray(multiStops) && multiStops.length >= 1, JSON.stringify(multiRows[0] || null));
  await page.screenshot({ path: path.join(EVIDENCE, "08-booking-multicity-success.png"), fullPage: true });

  /* ================= NEWSLETTER on bookings page ================= */
  await page.fill("#newsletterEmail", newsletterEmail2);
  await page.click('#newsletterForm button[type="submit"]');
  await page.waitForSelector('#newsletterForm[data-source="api"]', { timeout: 8000 });
  const nl2 = dbFind("subscribers", "email = ?", [newsletterEmail2]).length;
  check("NEWS-06 bookings-page newsletter persisted", nl2 === 1, `rows=${nl2}`);

  /* ================= API validation (direct) ================= */
  const badBooking = await page.request.post(BASE + "/api/bookings", { data: { name: "A", email: "bad", departure: "", arrival: "" } });
  const badBookingJson = await badBooking.json().catch(() => ({}));
  check("BOOK-16 server validation 400", badBooking.status() === 400 && badBookingJson.ok === false && (badBookingJson.errors || []).length >= 3, `status=${badBooking.status()} ${JSON.stringify(badBookingJson)}`);

  const noAuth = await page.request.get(BASE + "/api/bookings");
  check("BOOK-17 admin gate 401", noAuth.status() === 401, `status=${noAuth.status()}`);

  /* ================= Console / network cleanliness ================= */
  check("META-01 no console errors", consoleErrors.length === 0, JSON.stringify(consoleErrors));
  check("META-02 no page errors", pageErrors.length === 0, JSON.stringify(pageErrors));

  const after = dbCounts();
  check("META-03 counts increased", after.enquiries === before.enquiries + 1 && after.subscribers === before.subscribers + 2 && after.bookings === before.bookings + 2, `before=${JSON.stringify(before)} after=${JSON.stringify(after)}`);

  await browser.close();

  const report = {
    runAt: new Date().toISOString(),
    base: BASE,
    testData: { contactEmail, newsletterEmail, newsletterEmail2, bookingEmail },
    total: results.length,
    passed: results.filter(r => r.status === "PASS").length,
    failed: results.filter(r => r.status === "FAIL").length,
    before, after,
    consoleErrors, pageErrors,
    results
  };
  fs.writeFileSync(path.join(EVIDENCE, "forms-results.json"), JSON.stringify(report, null, 2) + "\n");
  fs.writeFileSync(path.join(EVIDENCE, "network.log"), networkLog.join("\n") + "\n");
  console.log(JSON.stringify(report, null, 2));
  if (report.failed > 0) process.exitCode = 1;
})().catch(err => {
  console.error("forms-check failed:", err);
  process.exitCode = 1;
});
