/* Admin dashboard - reads private data from Node backend or Firebase/Firestore (Firebase Auth login). */
(function () {
  "use strict";
  const $ = selector => document.querySelector(selector);

  const gate = $("#adminGate");
  const content = $("#adminContent");
  const userInput = $("#adminUser");
  const passwordInput = $("#adminPassword");
  const gateError = $("#adminGateError");
  const unlockButton = $("#unlockAdmin");
  const logoutButton = $("#logoutAdmin");
  const searchInput = $("#enquirySearch");
  const exportEnquiriesBtn = $("#exportEnquiries");
  const exportSubscribersBtn = $("#exportSubscribers");
  const sourceLabel = $("#adminSource");
  let token = sessionStorage.getItem("hf_admin_token") || "";
  let enquiries = [];
  let subscribers = [];

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }

  const API_BASE = String(window.HF_API_BASE || "").replace(/\/$/, "");
  const FIREBASE_PROJECT_ID = String(window.HF_FIREBASE_PROJECT_ID || "").trim();
  const FIREBASE_API_KEY = String(window.HF_FIREBASE_API_KEY || "").trim();
  const hasFirebase = Boolean(FIREBASE_PROJECT_ID && FIREBASE_API_KEY);
  /* Backend detection. Same-origin Node API on http(s); Firebase/Firestore as fallback. */
  const onHttp = window.location.protocol === "http:" || window.location.protocol === "https:";
  const sameOriginApi = !API_BASE && onHttp; // /api/* may live on this origin (node server/index.js)
  const useBackend = Boolean(API_BASE) || hasFirebase || sameOriginApi;
  let lastSource = "";

  function setSource() {
    if (!sourceLabel) return;
    if (!useBackend) sourceLabel.textContent = "Not configured";
    else sourceLabel.textContent = lastSource === "firebase" ? "Firebase" : (lastSource === "node" ? "Node backend" : (API_BASE || (sameOriginApi && !hasFirebase) ? "Node backend" : "Firebase"));
  }

  async function fetchNode(path) {
    const response = await fetch(API_BASE + path, { headers: token ? { "X-Admin-Token": token } : {} });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) throw Object.assign(new Error("Admin token was not accepted"), { unauthorized: true });
    if (!response.ok || !data.ok) throw new Error(data.error || "Request failed");
    return data;
  }

  /* Firebase Firestore reads (admin = Firebase Auth idToken). */
  const FS_COLLECTIONS = { enquiries: "enquiries", subscribers: "subscribers", bookings: "bookings" };
  function fsUnwrap(field) {
    if (!field) return null;
    if ("stringValue" in field) return field.stringValue;
    if ("integerValue" in field) return Number(field.integerValue);
    if ("doubleValue" in field) return field.doubleValue;
    if ("booleanValue" in field) return field.booleanValue;
    if ("arrayValue" in field) return (field.arrayValue.values || []).map(fsUnwrap);
    return null;
  }
  async function fsList(collection) {
    const url = `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/${collection}?key=${FIREBASE_API_KEY}&limit=500`;
    const response = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error((data && data.error && data.error.message) || "Firebase request failed");
    const docs = (data.documents || []).map(d => {
      const obj = { id: (d.name || "").split("/").pop(), created_at: d.createTime };
      Object.keys(d.fields || {}).forEach(k => { obj[k] = fsUnwrap(d.fields[k]); });
      return obj;
    });
    return docs;
  }
  async function fetchFirebase(path) {
    const table = path.replace("/api/", "").split("?")[0].replace(/[^a-z_]/gi, "");
    if (table === "health") {
      const [enq, subs, bk] = await Promise.all([fsList("enquiries").catch(() => []), fsList("subscribers").catch(() => []), fsList("bookings").catch(() => [])]);
      return { ok: true, counts: { enquiries: enq.length, subscribers: subs.length, bookings: bk.length, packages: "-", destinations: "-" } };
    }
    const collection = FS_COLLECTIONS[table] || table;
    const items = await fsList(collection);
    return { ok: true, items };
  }

  /* Ordered: same-origin/configured Node backend first, then Firebase fallback. */
  async function getJSON(path) {
    let nodeError = null;
    if (API_BASE || sameOriginApi) {
      try { const r = await fetchNode(path); lastSource = "node"; return r; }
      catch (e) { nodeError = e; if (e && e.unauthorized) throw e; if (!hasFirebase) throw e; }
    }
    if (!API_BASE && hasFirebase) {
      try { const r = await fetchFirebase(path); lastSource = "firebase"; return r; }
      catch (e) { if (nodeError) throw nodeError; throw e; }
    }
    if (nodeError) throw nodeError;
    const r = await fetchNode(path); lastSource = "node"; return r;
  }

  function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value || "") : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }

  function downloadCSV(filename, rows) {
    const esc = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const csv = rows.map(r => r.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(a.href);
  }

  function renderEnquiries() {
    const q = String(searchInput?.value || "").trim().toLowerCase();
    const filtered = !q ? enquiries : enquiries.filter(row =>
      [row.name, row.email, row.phone, row.destination, row.message].some(v => String(v || "").toLowerCase().includes(q))
    );
    const tbody = $("#enquiryRows");
    const count = $("#enquiryCount");
    if (count) count.textContent = String(filtered.length);
    tbody.innerHTML = filtered.length
      ? filtered.map(row => `<tr>
          <td>${escapeHTML(row.id)}</td>
          <td>${escapeHTML(row.name)}</td>
          <td>${escapeHTML(row.email)}</td>
          <td>${escapeHTML(row.phone || "-")}</td>
          <td>${escapeHTML(row.destination || "-")}</td>
          <td>${Number(row.travelers) || 0}</td>
          <td>${escapeHTML(row.message)}</td>
          <td>${escapeHTML(formatDate(row.created_at))}</td>
        </tr>`).join("")
      : '<tr><td colspan="8">No enquiries found.</td></tr>';
  }

  function renderSubscribers() {
    const tbody = $("#subscriberRows");
    const count = $("#subscriberCount");
    if (count) count.textContent = String(subscribers.length);
    tbody.innerHTML = subscribers.length
      ? subscribers.map(row => `<tr><td>${escapeHTML(row.id)}</td><td>${escapeHTML(row.email)}</td><td>${escapeHTML(formatDate(row.created_at))}</td></tr>`).join("")
      : '<tr><td colspan="3">No subscribers yet.</td></tr>';
  }

  function showDashboard() {
    gate.hidden = true;
    content.hidden = false;
    if (logoutButton) logoutButton.hidden = false;
    setSource();
    load();
  }

  function lockDashboard(message) {
    sessionStorage.removeItem("hf_admin_token");
    token = "";
    content.hidden = true;
    gate.hidden = false;
    if (logoutButton) logoutButton.hidden = true;
    gateError.textContent = message || "";
  }

  function readCache() {
    try { return JSON.parse(localStorage.getItem("hf_admin_cache") || "null"); } catch { return null; }
  }
  function writeCache(data) {
    try { localStorage.setItem("hf_admin_cache", JSON.stringify(data)); } catch {}
  }
  function renderFromData(data) {
    const counts = (data && data.counts) || {};
    $("#statEnquiries").textContent = counts.enquiries ?? 0;
    $("#statSubscribers").textContent = counts.subscribers ?? 0;
    $("#statPackages").textContent = counts.packages ?? "-";
    $("#statDestinations").textContent = counts.destinations ?? "-";
    enquiries = Array.isArray(data?.enquiries) ? data.enquiries : [];
    subscribers = Array.isArray(data?.subscribers) ? data.subscribers : [];
    renderEnquiries();
    renderSubscribers();
  }

  async function load() {
    const error = $("#adminError");
    error.style.display = "none";
    const cached = readCache();
    if (cached) renderFromData(cached);

    if (!useBackend) {
      const readLocal = key => { try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; } };
      const localEnquiries = readLocal("hf_enquiries").map((r, i) => ({ id: i + 1, created_at: r.createdAt, ...r })).reverse();
      const localSubscribers = readLocal("hf_subscribers").map((r, i) => ({ id: i + 1, created_at: r.createdAt, ...r })).reverse();
      renderFromData({ counts: { enquiries: localEnquiries.length, subscribers: localSubscribers.length, packages: "-", destinations: "-" }, enquiries: localEnquiries, subscribers: localSubscribers });
      error.style.display = "block";
      error.textContent = "Showing browser-local demo data. For real multi-device data, set HF_API_BASE or Firebase config in assets/js/config.js.";
      return;
    }

    try {
      const [health, enquiriesRes, subscribersRes] = await Promise.all([
        getJSON("/api/health"), getJSON("/api/enquiries"), getJSON("/api/subscribers")
      ]);
      const data = {
        counts: health.counts || {},
        enquiries: Array.isArray(enquiriesRes.items) ? enquiriesRes.items : [],
        subscribers: Array.isArray(subscribersRes.items) ? subscribersRes.items : []
      };
      renderFromData(data);
      writeCache(data);
      setSource();
    } catch (problem) {
      if (problem.unauthorized) return lockDashboard("Your session expired. Sign in again.");
      if (!cached) {
        error.style.display = "block";
        error.textContent = "Could not load data: " + problem.message;
      }
    }
  }

  async function unlock() {
    gateError.textContent = "";
    const username = userInput.value.trim();
    const password = passwordInput.value;
    if (!username || !password) { gateError.textContent = "Enter both email and password."; return; }

    const adminEmail = String(window.HF_ADMIN_EMAIL || "").trim();
    const adminPassword = String(window.HF_ADMIN_PASSWORD || ""); // NOT committed; only if a deployment explicitly sets it
    const staticMatch = Boolean(adminEmail && adminPassword && username === adminEmail && password === adminPassword);

    unlockButton.disabled = true;
    try {
      // 1) Node backend admin login (same-origin or configured API base).
      if (API_BASE || sameOriginApi) {
        try {
          const response = await fetch((API_BASE || "") + "/api/admin/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password })
          });
          const data = await response.json().catch(() => ({}));
          if (response.ok && data.ok) {
            token = data.token;
            sessionStorage.setItem("hf_admin_token", token);
            passwordInput.value = "";
            showDashboard();
            return;
          }
          // a working backend rejected the credentials -> don't fall back to a weaker check
          if (response.status === 401) { gateError.textContent = data.error || "Invalid email or password."; return; }
        } catch (e) { /* no Node admin endpoint here -> try Firebase / static fallback */ }
      }

      // 1b) Firebase Authentication (email/password) -> idToken used for Firestore reads.
      if (hasFirebase && !(API_BASE)) {
        try {
          const authDomain = String(window.HF_FIREBASE_AUTH_DOMAIN || "").trim();
          void authDomain; // (authDomain not needed for REST signInWithPassword)
          const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FIREBASE_API_KEY}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: username, password, returnSecureToken: true })
          });
          const data = await response.json().catch(() => ({}));
          if (response.ok && data.idToken) {
            token = data.idToken;
            sessionStorage.setItem("hf_admin_token", token);
            passwordInput.value = "";
            showDashboard();
            return;
          }
          // Firebase Auth rejected credentials -> don't fall back to weaker check
          if (data && data.error && /EMAIL_NOT_FOUND|INVALID|WRONG|OPERATION_NOT_ALLOWED|USER_DISABLED|PASSWORD/.test(data.error.message || "")) {
            gateError.textContent = "Invalid email or password."; return;
          }
        } catch (e) { /* Firebase Auth unreachable -> try static fallback */ }
      }

      // 2) Static admin fallback (e.g. Firebase/offline mode) when a deployment provides credentials.
      if (staticMatch || !useBackend) {
        if (staticMatch) {
          sessionStorage.setItem("hf_admin_token", "local-admin");
          token = "local-admin";
          passwordInput.value = "";
          showDashboard();
          return;
        }
      }

      gateError.textContent = "Invalid email or password.";
    } finally {
      unlockButton.disabled = false;
    }
  }

  unlockButton.addEventListener("click", unlock);
  [userInput, passwordInput].forEach(input => input?.addEventListener("keydown", e => { if (e.key === "Enter") unlock(); }));
  $("#refreshAdmin")?.addEventListener("click", load);
  logoutButton?.addEventListener("click", () => lockDashboard("Logged out."));
  searchInput?.addEventListener("input", renderEnquiries);
  exportEnquiriesBtn?.addEventListener("click", () => {
    const rows = [["ID","Name","Email","Phone","Destination","Travelers","Message","Received"], ...enquiries.map(r => [r.id,r.name,r.email,r.phone,r.destination,r.travelers,r.message,r.created_at])];
    downloadCSV("enquiries.csv", rows);
  });
  exportSubscribersBtn?.addEventListener("click", () => {
    const rows = [["ID","Email","Subscribed"], ...subscribers.map(r => [r.id,r.email,r.created_at])];
    downloadCSV("subscribers.csv", rows);
  });
  $("#year").textContent = String(new Date().getFullYear());
  setSource();

  if (token) showDashboard();
  else { gate.hidden = false; content.hidden = true; }
})();
