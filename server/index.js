/* ============================================================
   Holidays Factory — backend + SQLite database (zero npm deps)
   Run: node server/index.js   (default http://127.0.0.1:4173)
   Node 24+ provides node:sqlite; no external packages required.
   Admin read endpoints require the token printed at startup
   (also written to data/admin-token.txt, which is gitignored).
   ============================================================ */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const root = path.resolve(__dirname, "..");

/* Optional .env support: real environment variables always win. The .env
   file is gitignored, so tokens/keys never need to live in the repository. */
const envPath = path.join(root, ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    const value = match[2].replace(/^["']|["']$/g, "");
    if (process.env[match[1]] === undefined) process.env[match[1]] = value;
  }
}

const dataDir = path.join(root, "data");
const dbPath = path.join(dataDir, "holidays_factory.db");
const port = Number(process.argv[2] || process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";
const allowedOrigins = new Set(String(process.env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean));
const resendApiKey = process.env.RESEND_API_KEY || "";
const notifyEmail = process.env.NOTIFY_EMAIL || process.env.ADMIN_USERNAME || "";
const notifyWebhook = process.env.NOTIFY_WEBHOOK_URL || "";
const MAX_BODY = 1024 * 1024;
const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 10 * 60 * 1000;

fs.mkdirSync(dataDir, { recursive: true });

/* Demo admin credential: generated per run unless explicitly supplied. */
const adminToken = process.env.ADMIN_TOKEN || crypto.randomBytes(18).toString("hex");
/* Login credentials come from .env (gitignored). Without a configured password
   the generated token doubles as the password, so the demo still works. */
const adminUsername = process.env.ADMIN_USERNAME || "admin";
const adminPassword = process.env.ADMIN_PASSWORD || adminToken;
const adminTokenPath = path.join(dataDir, "admin-token.txt");
fs.writeFileSync(adminTokenPath, adminToken + "\n", { mode: 0o600 });

const db = new DatabaseSync(dbPath);
db.exec("PRAGMA journal_mode = WAL;");

db.exec(`
  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS destinations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    region TEXT NOT NULL,
    best_season TEXT NOT NULL,
    tagline TEXT NOT NULL,
    iconic TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS packages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL UNIQUE,
    destination TEXT NOT NULL,
    days INTEGER NOT NULL,
    price INTEGER NOT NULL,
    trip_type TEXT NOT NULL,
    rating REAL NOT NULL,
    summary TEXT NOT NULL,
    image TEXT NOT NULL,
    tag TEXT NOT NULL,
    iconic TEXT NOT NULL DEFAULT ''
  );
  CREATE TABLE IF NOT EXISTS enquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    destination TEXT NOT NULL DEFAULT '',
    month TEXT NOT NULL DEFAULT '',
    travelers INTEGER NOT NULL DEFAULT 2,
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS bookings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    currency TEXT NOT NULL DEFAULT 'INR',
    trip_type TEXT NOT NULL DEFAULT 'single',
    transport TEXT NOT NULL DEFAULT 'flight',
    departure TEXT NOT NULL DEFAULT '',
    arrival TEXT NOT NULL DEFAULT '',
    adults INTEGER NOT NULL DEFAULT 2,
    children INTEGER NOT NULL DEFAULT 0,
    seniors INTEGER NOT NULL DEFAULT 0,
    stops TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL
  );
`);

/* Add new columns to databases created by earlier versions (schema migration). */
for (const [table, column] of [["destinations", "iconic"], ["packages", "iconic"]]) {
  const hasColumn = db.prepare(`PRAGMA table_info(${table})`).all().some(row => row.name === column);
  if (!hasColumn) db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} TEXT NOT NULL DEFAULT ''`);
}

/* ---------- Seed catalogue (idempotent) ---------- */
/* Only the nine requested destinations are seeded. seed_version 2 replaces the old catalogue. */
const destinations = [
  ["Singapore", "International", "Year-round", "A futuristic city-island where hawker food, gardens and waterfront skyline meet.", "Marina Bay Sands · Gardens by the Bay · Sentosa · hawker centres"],
  ["Malaysia", "International", "Year-round", "Kuala Lumpur's skyline, Penang's street food and rainforest hill stations in one trip.", "Petronas Twin Towers · Batu Caves · George Town · Cameron Highlands"],
  ["Dubai", "International", "November - March", "Desert city of sky-high towers, golden souks and big-day adventures.", "Burj Khalifa · Desert safari · Dubai Mall · Dubai Marina"],
  ["Thailand", "International", "November - March", "Golden temples, island hopping and markets that stay lively after dark.", "Wat Arun · Phi Phi Islands · Chatuchak Market · Thai street food"],
  ["Manali & Kasol", "Domestic", "March - June, October - December", "Pine forests, river valleys and cafe mornings in the heart of Himachal.", "Rohtang Pass · Parvati Valley · Kasol cafes · Solang Valley"],
  ["Dharamshala & McLeodGanj", "Domestic", "March - June, September - November", "Tibetan culture, monastery mornings and trails above the clouds.", "Dalai Lama Temple · Namgyal Monastery · Triund trek · Tibetan markets"],
  ["Shimla", "Domestic", "April - June, October - December", "Colonial lanes, ridge walks and a toy train through the hills.", "Mall Road · Jakhoo Temple · Kalka-Shimla toy train · The Ridge"],
  ["Jibi Tungnath", "Domestic", "May - October", "A high-altitude temple trek with Himalayan views at every turn.", "Tungnath Temple · Chandrashila peak · Deoria Tal · Rhododendron trails"],
  ["Kashmir", "Domestic", "April - October", "Houseboats, snow peaks and green valleys framed by the Himalayas.", "Dal Lake shikaras · Gulmarg gondola · Pahalgam · Mughal Gardens"]
];
const packages = [
  ["Singapore City Break", "Singapore", 5, 72000, "city", 4.8, "Five days of skyline views, garden walks and the best hawker courts in the city.", "assets/images/singapore.jpg", "Bestseller", "Marina Bay Sands · Gardens by the Bay · Sentosa"],
  ["Malaysia Highlights", "Malaysia", 6, 68000, "city", 4.7, "Kuala Lumpur, Penang and a cool hill-station overnight.", "assets/images/malaysia.jpg", "Culture", "Petronas Towers · Batu Caves · George Town food trail"],
  ["Dubai City Lights", "Dubai", 6, 76000, "city", 4.7, "Burj Khalifa views, golden souks and a desert safari under the stars.", "assets/images/dubai.jpg", "City break", "Burj Khalifa · Desert safari · Dubai Marina"],
  ["Thailand Escape", "Thailand", 7, 58000, "beach", 4.8, "Bangkok temples, a night market and three easy island days.", "assets/images/thailand.jpg", "Islands", "Wat Arun · Phi Phi Islands · Chatuchak Market"],
  ["Manali & Kasol Himalaya", "Manali & Kasol", 7, 34500, "mountain", 4.9, "Rohtang roads, Parvati Valley cafes and a star-filled riverside night.", "assets/images/manali-kasol.jpg", "Bestseller", "Rohtang Pass · Parvati Valley · Kasol"],
  ["Dharamshala & McLeodGanj", "Dharamshala & McLeodGanj", 6, 29500, "heritage", 4.8, "Monastery mornings, Tibetan markets and a sunrise trek to Triund.", "assets/images/dharamshala.jpg", "Culture", "Dalai Lama Temple · Triund · Tibetan markets"],
  ["Shimla Hill Escape", "Shimla", 4, 21000, "mountain", 4.6, "A quick hill reset with the toy train, Mall Road and ridge sunsets.", "assets/images/shimla.jpg", "Quick trip", "Kalka-Shimla toy train · Mall Road · The Ridge"],
  ["Jibi Tungnath Trek", "Jibi Tungnath", 5, 26000, "mountain", 4.9, "Trek to the world's highest Shiva temple and on to Chandrashila for sunrise.", "assets/images/tungnath.jpg", "Adventure", "Tungnath Temple · Chandrashila peak · Deoria Tal"],
  ["Kashmir Paradise", "Kashmir", 8, 48000, "mountain", 4.9, "Shikara mornings on Dal Lake, Gulmarg gondola rides and Pahalgam valleys.", "assets/images/kashmir.jpg", "Bestseller", "Dal Lake · Gulmarg · Pahalgam"]
];
const insertDestination = db.prepare("INSERT INTO destinations (name, region, best_season, tagline, iconic) VALUES (?, ?, ?, ?, ?)");
const insertPackage = db.prepare("INSERT INTO packages (title, destination, days, price, trip_type, rating, summary, image, tag, iconic) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
const seedVersion = db.prepare("SELECT value FROM meta WHERE key = 'seed_version'").get();
if (!seedVersion || seedVersion.value !== "2") {
  db.exec("DELETE FROM packages; DELETE FROM destinations;");
  destinations.forEach(row => insertDestination.run(...row));
  packages.forEach(row => insertPackage.run(...row));
  db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('seed_version', '2')").run();
}

/* ---------- Helpers ---------- */
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const mime = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".webp": "image/webp", ".ico": "image/x-icon",
  ".ttf": "font/ttf", ".woff": "font/woff", ".woff2": "font/woff2"
};
const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY"
};
/* CSP connect-src also allows the configured Supabase project origin. */
let SUPABASE_ORIGIN = "";
try { SUPABASE_ORIGIN = new URL(String(process.env.HF_SUPABASE_URL || "https://snulpkbgujcltzhlxmaf.supabase.co")).origin; } catch { SUPABASE_ORIGIN = ""; }

const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self' " + (SUPABASE_ORIGIN || "").trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'"
].join("; ");

const publicPages = new Set(["index.html", "destinations.html", "packages.html", "about.html", "contact.html", "bookings.html", "admin.html", "game.html", "bus-game.html", "favicon.ico", "favicon.png", "favicon.svg"]);
const publicAssetExt = new Set([".css", ".js", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".ico", ".ttf", ".woff", ".woff2"]);
const publicRootImages = new Set(["aeroplane.png", "bus.png", "logo.png", "bus-game.js"]);
const rateBuckets = new Map();

function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin)) return true;
  if (allowedOrigins.has(origin)) return true;
  if (allowedOrigins.has("*")) return true;
  return false;
}

function setRequestContext(req, res) {
  const origin = String(req.headers.origin || "");
  res.corsHeaders = isAllowedOrigin(origin)
    ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" }
    : {};
}

function sendJSON(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "Access-Control-Allow-Headers": "Content-Type, X-Admin-Token",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    ...res.corsHeaders,
    ...securityHeaders
  });
  res.end(body);
}

function sendText(res, status, text, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, ...securityHeaders });
  res.end(text);
}

function safeEqualStrings(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

function isAdmin(req) {
  const supplied = String(req.headers["x-admin-token"] || "");
  const a = Buffer.from(supplied);
  const b = Buffer.from(adminToken);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function rateLimited(req) {
  const ip = req.socket.remoteAddress || "unknown";
  const now = Date.now();
  let bucket = rateBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + RATE_WINDOW_MS };
    rateBuckets.set(ip, bucket);
  }
  bucket.count += 1;
  return bucket.count > RATE_LIMIT;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let tooLarge = false;
    const chunks = [];
    req.on("data", chunk => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY) {
        tooLarge = true;
        chunks.length = 0;
      } else chunks.push(chunk);
    });
    req.on("end", () => {
      if (tooLarge) {
        const error = new Error("Request body too large");
        error.code = "BODY_TOO_LARGE";
        return reject(error);
      }
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch (error) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

const text = (value, max = 2000) => String(value == null ? "" : value).trim().slice(0, max);

const BOOKING_CURRENCIES = new Set(["INR", "USD", "EUR", "GBP"]);
const BOOKING_TRIP_TYPES = new Set(["single", "multi"]);
const BOOKING_TRANSPORTS = new Set(["flight", "bus"]);

function clampInt(value, min, max, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  const n = Number(value);
  if (!Number.isInteger(n)) return NaN;
  return Math.min(Math.max(n, min), max);
}

function validateBooking(body) {
  const currencyRaw = text(body.currency, 8).toUpperCase();
  const tripTypeRaw = text(body.tripType, 16).toLowerCase();
  const transportRaw = text(body.transport, 16).toLowerCase();
  const adults = clampInt(body.adults, 1, 20, 2);
  const children = clampInt(body.children, 0, 20, 0);
  const seniors = clampInt(body.seniors, 0, 20, 0);

  /* Multi-city stops: array of city names (strings). */
  let stops = [];
  if (Array.isArray(body.stops)) {
    stops = body.stops.map(s => text(s, 100)).filter(Boolean).slice(0, 10);
  } else if (typeof body.stops === "string" && body.stops.trim()) {
    stops = body.stops.split(",").map(s => text(s, 100)).filter(Boolean).slice(0, 10);
  }

  const record = {
    name: text(body.name, 80),
    email: text(body.email, 254).toLowerCase(),
    phone: text(body.phone, 40),
    currency: BOOKING_CURRENCIES.has(currencyRaw) ? currencyRaw : "INR",
    tripType: BOOKING_TRIP_TYPES.has(tripTypeRaw) ? tripTypeRaw : "single",
    transport: BOOKING_TRANSPORTS.has(transportRaw) ? transportRaw : "flight",
    departure: text(body.departure, 100),
    arrival: text(body.arrival, 100),
    adults,
    children,
    seniors,
    stops
  };

  const errors = [];
  if (record.name.length < 2) errors.push("name must be at least 2 characters");
  if (!emailPattern.test(record.email)) errors.push("email must be valid");
  if (!record.departure) errors.push("departure is required");
  if (!record.arrival) errors.push("arrival is required");
  if (!Number.isInteger(adults) || adults < 1 || adults > 20) errors.push("adults must be between 1 and 20");
  if (!Number.isInteger(children) || children < 0 || children > 20) errors.push("children must be between 0 and 20");
  if (!Number.isInteger(seniors) || seniors < 0 || seniors > 20) errors.push("seniors must be between 0 and 20");
  if (currencyRaw && !BOOKING_CURRENCIES.has(currencyRaw)) errors.push("currency must be one of INR, USD, EUR, GBP");
  if (tripTypeRaw && !BOOKING_TRIP_TYPES.has(tripTypeRaw)) errors.push("tripType must be single or multi");
  if (transportRaw && !BOOKING_TRANSPORTS.has(transportRaw)) errors.push("transport must be flight or bus");
  return { record, errors };
}

function validateEnquiry(body) {
  const rawTravelers = body.travelers;
  const travelers = rawTravelers === undefined || rawTravelers === null || rawTravelers === "" ? 2 : Number(rawTravelers);
  const record = {
    name: text(body.name, 80),
    email: text(body.email, 254).toLowerCase(),
    phone: text(body.phone, 40),
    destination: text(body.destination, 100),
    month: text(body.month, 40),
    travelers,
    message: text(body.message, 2000)
  };
  const errors = [];
  if (record.name.length < 2) errors.push("name must be at least 2 characters");
  if (!emailPattern.test(record.email)) errors.push("email must be valid");
  if (!record.destination) errors.push("destination is required");
  if (record.message.length < 5) errors.push("message must be at least 5 characters");
  if (!Number.isInteger(record.travelers) || record.travelers < 1 || record.travelers > 20) errors.push("travelers must be between 1 and 20");
  return { record, errors };
}

async function notifySubmission(kind, record) {
  const summary = {
    kind,
    name: record.name,
    email: record.email,
    phone: record.phone,
    destination: record.destination,
    message: record.message,
    created_at: new Date().toISOString()
  };
  try {
    if (notifyWebhook) {
      await fetch(notifyWebhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(summary)
      }).catch(() => {});
    }
    if (resendApiKey && notifyEmail) {
      await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          from: "Holidays Factory <onboarding@resend.dev>",
          to: [notifyEmail],
          subject: `New ${kind} from ${record.name || "website"}`,
          text: Object.entries(summary).map(([k, v]) => `${k}: ${v ?? ""}`).join("\n")
        })
      }).catch(() => {});
    }
  } catch {}
}

/* ---------- Routes ---------- */
async function handleAPI(req, res, url) {
  const route = url.pathname;

  if (req.method === "OPTIONS") return sendJSON(res, 204, { ok: true });

  if (route === "/api/health" && req.method === "GET") {
    const counts = {
      destinations: db.prepare("SELECT COUNT(*) AS n FROM destinations").get().n,
      packages: db.prepare("SELECT COUNT(*) AS n FROM packages").get().n,
      enquiries: db.prepare("SELECT COUNT(*) AS n FROM enquiries").get().n,
      subscribers: db.prepare("SELECT COUNT(*) AS n FROM subscribers").get().n,
      bookings: db.prepare("SELECT COUNT(*) AS n FROM bookings").get().n
    };
    return sendJSON(res, 200, { ok: true, status: "healthy", database: path.basename(dbPath), counts, at: new Date().toISOString() });
  }

  if (route === "/api/destinations" && req.method === "GET") {
    const items = db.prepare("SELECT name, region, best_season, tagline, iconic FROM destinations ORDER BY id").all();
    return sendJSON(res, 200, { ok: true, count: items.length, items });
  }

  if (route === "/api/packages" && req.method === "GET") {
    const clauses = [];
    const params = [];
    const destination = url.searchParams.get("destination");
    const type = url.searchParams.get("type");
    const maxPrice = Number(url.searchParams.get("maxPrice"));
    const minDays = Number(url.searchParams.get("minDays"));
    if (destination) { clauses.push("destination = ?"); params.push(destination); }
    if (type) { clauses.push("trip_type = ?"); params.push(type); }
    if (Number.isFinite(maxPrice) && maxPrice > 0) { clauses.push("price <= ?"); params.push(maxPrice); }
    if (Number.isFinite(minDays) && minDays > 0) { clauses.push("days >= ?"); params.push(minDays); }
    const where = clauses.length ? " WHERE " + clauses.join(" AND ") : "";
    const items = db.prepare("SELECT * FROM packages" + where + " ORDER BY id").all(...params);
    return sendJSON(res, 200, { ok: true, count: items.length, items });
  }

  if (route === "/api/admin/login" && req.method === "POST") {
    if (rateLimited(req)) return sendJSON(res, 429, { ok: false, error: "Too many requests. Please try again in 10 minutes." });
    const body = await readBody(req);
    const username = text(body.username, 80);
    const password = String(body.password == null ? "" : body.password);
    if (!safeEqualStrings(username, adminUsername) || !safeEqualStrings(password, adminPassword)) {
      return sendJSON(res, 401, { ok: false, error: "Invalid username or password" });
    }
    return sendJSON(res, 200, { ok: true, username: adminUsername, token: adminToken });
  }

  if (route === "/api/enquiries" && req.method === "POST") {
    if (rateLimited(req)) return sendJSON(res, 429, { ok: false, error: "Too many requests. Please try again in 10 minutes." });
    const body = await readBody(req);
    const { record, errors } = validateEnquiry(body);
    if (errors.length) return sendJSON(res, 400, { ok: false, errors });
    const result = db.prepare(`INSERT INTO enquiries (name, email, phone, destination, month, travelers, message, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(record.name, record.email, record.phone, record.destination, record.month, record.travelers, record.message, new Date().toISOString());
    notifySubmission("enquiry", { ...record, id: Number(result.lastInsertRowid) });
    return sendJSON(res, 201, { ok: true, id: Number(result.lastInsertRowid), message: "Enquiry saved" });
  }

  if (route === "/api/enquiries" && req.method === "GET") {
    if (!isAdmin(req)) return sendJSON(res, 401, { ok: false, error: "Admin token required" });
    const limit = Math.min(Number(url.searchParams.get("limit")) || 100, 500);
    const email = url.searchParams.get("email");
    const rows = email
      ? db.prepare("SELECT * FROM enquiries WHERE email = ? ORDER BY id DESC LIMIT ?").all(email, limit)
      : db.prepare("SELECT * FROM enquiries ORDER BY id DESC LIMIT ?").all(limit);
    return sendJSON(res, 200, { ok: true, count: rows.length, items: rows });
  }

  if (route === "/api/bookings" && req.method === "POST") {
    if (rateLimited(req)) return sendJSON(res, 429, { ok: false, error: "Too many requests. Please try again in 10 minutes." });
    const body = await readBody(req);
    const { record, errors } = validateBooking(body);
    if (errors.length) return sendJSON(res, 400, { ok: false, errors });
    const result = db.prepare(`INSERT INTO bookings (name, email, phone, currency, trip_type, transport, departure, arrival, adults, children, seniors, stops, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        record.name, record.email, record.phone, record.currency, record.tripType, record.transport,
        record.departure, record.arrival, record.adults, record.children, record.seniors,
        JSON.stringify(record.stops), new Date().toISOString());
    notifySubmission("booking", { ...record, id: Number(result.lastInsertRowid) });
    return sendJSON(res, 201, { ok: true, id: Number(result.lastInsertRowid), message: "Booking saved" });
  }

  if (route === "/api/bookings" && req.method === "GET") {
    if (!isAdmin(req)) return sendJSON(res, 401, { ok: false, error: "Admin token required" });
    const limit = Math.min(Number(url.searchParams.get("limit")) || 100, 500);
    const rows = db.prepare("SELECT * FROM bookings ORDER BY id DESC LIMIT ?").all(limit);
    return sendJSON(res, 200, { ok: true, count: rows.length, items: rows });
  }

  if (route === "/api/subscribers" && req.method === "POST") {
    if (rateLimited(req)) return sendJSON(res, 429, { ok: false, error: "Too many requests. Please try again in 10 minutes." });
    const body = await readBody(req);
    const email = text(body.email, 254).toLowerCase();
    if (!emailPattern.test(email)) return sendJSON(res, 400, { ok: false, errors: ["email must be valid"] });
    const result = db.prepare("INSERT OR IGNORE INTO subscribers (email, created_at) VALUES (?, ?)").run(email, new Date().toISOString());
    if (result.changes === 0) return sendJSON(res, 200, { ok: true, duplicate: true, message: "Already subscribed" });
    return sendJSON(res, 201, { ok: true, id: Number(result.lastInsertRowid), message: "Subscribed" });
  }

  if (route === "/api/subscribers" && req.method === "GET") {
    if (!isAdmin(req)) return sendJSON(res, 401, { ok: false, error: "Admin token required" });
    const items = db.prepare("SELECT id, email, created_at FROM subscribers ORDER BY id DESC LIMIT 500").all();
    return sendJSON(res, 200, { ok: true, count: items.length, items });
  }

  return sendJSON(res, 404, { ok: false, error: "Unknown API route" });
}

function serveStatic(res, url, method) {
  let requested;
  try {
    requested = decodeURIComponent(url.pathname);
  } catch (error) {
    return sendText(res, 400, "Bad request");
  }
  if (requested === "/") requested = "/index.html";
  const clean = requested.replace(/^\/+/, "");
  const isPage = publicPages.has(clean);
  const isRootImage = publicRootImages.has(clean);
  const isAsset = (clean.startsWith("assets/") || isRootImage) && publicAssetExt.has(path.extname(clean).toLowerCase());
  if (!isPage && !isAsset) return sendText(res, 404, "Not found");

  const file = path.resolve(root, clean);
  if (!file.startsWith(root + path.sep)) return sendText(res, 403, "Forbidden");

  fs.readFile(file, (error, data) => {
    if (error) return sendText(res, 404, "Not found");
    const headers = {
      "Content-Type": mime[path.extname(file).toLowerCase()] || "application/octet-stream",
      ...securityHeaders
    };
    if (clean.endsWith(".html")) headers["Content-Security-Policy"] = contentSecurityPolicy;
    res.writeHead(200, headers);
    res.end(method === "HEAD" ? undefined : data);
  });
}

http.createServer(async (req, res) => {
  try {
    setRequestContext(req, res);
    const url = new URL(req.url, `http://127.0.0.1:${port}`);
    if (url.pathname.startsWith("/api/")) return await handleAPI(req, res, url);
    if (req.method !== "GET" && req.method !== "HEAD") return sendText(res, 405, "Method not allowed");
    serveStatic(res, url, req.method);
  } catch (error) {
    console.error("[server error]", error.message);
    if (!res.headersSent) {
      const status = error.code === "BODY_TOO_LARGE" ? 413 : error.message === "Invalid JSON body" ? 400 : 500;
      const message = status === 500 ? "Internal server error" : error.message;
      sendJSON(res, status, { ok: false, error: message });
    }
  }
}).listen(port, host, () => {
  const shownHost = host === "0.0.0.0" ? "localhost" : host;
  console.log(`Holidays Factory backend + database running at http://${shownHost}:${port}`);
  console.log(`SQLite database: ${dbPath}`);
  console.log(`Admin token: ${adminToken}`);
  console.log(`Admin token file: ${adminTokenPath}`);
});

function shutdown() {
  try {
    db.exec("PRAGMA wal_checkpoint(TRUNCATE);");
    db.close();
  } catch (error) {
    console.error("[shutdown]", error.message);
  }
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
