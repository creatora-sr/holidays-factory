/* Backend + database smoke test (zero dependencies).
   Run with the backend started: node tests/api-smoke.js
   Writes evidence/backend-results.json. */
const fs = require("node:fs");
const path = require("node:path");

const base = process.env.BASE_URL || "http://127.0.0.1:4173";
const results = [];
const check = (id, ok, detail) => results.push({ id, status: ok ? "PASS" : "FAIL", detail: String(detail) });

async function request(route, options = {}) {
  const response = await fetch(base + route, {
    method: options.method || "GET",
    headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  return { status: response.status, data };
}

(async () => {
  const stamp = Date.now();
  const email = `api.test.${stamp}@example.com`;
  const adminToken = fs.readFileSync(path.join(__dirname, "..", "data", "admin-token.txt"), "utf8").trim();
  const adminHeaders = { "X-Admin-Token": adminToken };

  const health = await request("/api/health");
  check("API-01 health", health.status === 200 && health.data.status === "healthy" && health.data.counts.packages === 9 && health.data.counts.destinations === 9, JSON.stringify(health.data.counts));

  const packages = await request("/api/packages");
  check("API-02 catalogue", packages.status === 200 && packages.data.count === 9 && packages.data.items.every(p => p.iconic && p.iconic.length > 0), "count=" + packages.data.count);
  const filtered = await request("/api/packages?destination=Singapore&type=city&maxPrice=80000");
  check("API-03 catalogue filters", filtered.status === 200 && filtered.data.count === 1 && filtered.data.items.every(p => p.destination === "Singapore" && p.trip_type === "city" && p.price <= 80000), JSON.stringify(filtered.data.items.map(p => p.title)));
  const destinations = await request("/api/destinations");
  check("API-04 destinations", destinations.status === 200 && destinations.data.count === 9 && destinations.data.items.every(d => d.iconic && d.iconic.length > 0), "count=" + destinations.data.count);

  const enquiryBody = {
    name: "API Test Traveller", email, phone: "9000000000", destination: "Singapore",
    month: "December", travelers: 3, message: "Automated backend verification enquiry"
  };
  const created = await request("/api/enquiries", { method: "POST", body: enquiryBody });
  check("API-05 create enquiry", created.status === 201 && created.data.ok && Number.isInteger(created.data.id), JSON.stringify(created.data));
  const found = await request("/api/enquiries?email=" + encodeURIComponent(email), { headers: adminHeaders });
  const saved = found.data.items.find(row => row.email === email);
  check("API-06 enquiry persisted in SQLite", found.status === 200 && Boolean(saved) && saved.name === "API Test Traveller" && saved.travelers === 3, JSON.stringify(saved || found.data));

  const invalid = await request("/api/enquiries", { method: "POST", body: { name: "A", email: "bad", message: "x" } });
  check("API-07 validation", invalid.status === 400 && invalid.data.errors.length >= 3, JSON.stringify(invalid.data));

  const sub1 = await request("/api/subscribers", { method: "POST", body: { email } });
  const sub2 = await request("/api/subscribers", { method: "POST", body: { email } });
  check("API-08 subscribe + dedupe", sub1.status === 201 && sub2.status === 200 && sub2.data.duplicate === true, JSON.stringify({ sub1, sub2 }));
  const subs = await request("/api/subscribers", { headers: adminHeaders });
  check("API-09 subscriber persisted", subs.status === 200 && subs.data.items.some(row => row.email === email), "count=" + subs.data.count);

  const badRoute = await request("/api/does-not-exist");
  check("API-10 unknown route", badRoute.status === 404 && badRoute.data.ok === false, JSON.stringify(badRoute.data));

  const noAuth = await request("/api/enquiries");
  const withAuth = await request("/api/enquiries", { headers: adminHeaders });
  check("API-11 admin token gate", noAuth.status === 401 && withAuth.status === 200 && withAuth.data.count > 0, JSON.stringify({ noAuth: noAuth.status, withAuth: withAuth.status, count: withAuth.data.count }));

  const privateDb = await fetch(base + "/data/holidays_factory.db");
  const privateSource = await fetch(base + "/server/index.js");
  check("API-12 private files blocked", privateDb.status === 404 && privateSource.status === 404, JSON.stringify({ db: privateDb.status, source: privateSource.status }));

  const report = {
    runAt: new Date().toISOString(),
    base,
    total: results.length,
    passed: results.filter(r => r.status === "PASS").length,
    failed: results.filter(r => r.status === "FAIL").length,
    testEmail: email,
    results
  };
  const target = path.join(__dirname, "..", "evidence", "backend-results.json");
  fs.writeFileSync(target, JSON.stringify(report, null, 2) + "\n", "utf8");
  console.log(JSON.stringify(report, null, 2));
  if (report.failed > 0) process.exitCode = 1;
})().catch(error => {
  console.error("Backend smoke failed:", error);
  process.exitCode = 1;
});
