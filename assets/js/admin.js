/* Demo admin dashboard — reads private data from the Holidays Factory REST API.
   Sign in with username + password from .env to receive the per-run API token;
   the token is kept in sessionStorage only, never in localStorage. */
(function () {
  "use strict";
  const $ = selector => document.querySelector(selector);

  const gate = $("#adminGate");
  const content = $("#adminContent");
  const userInput = $("#adminUser");
  const passwordInput = $("#adminPassword");
  const gateError = $("#adminGateError");
  const unlockButton = $("#unlockAdmin");
  let token = sessionStorage.getItem("hf_admin_token") || "";

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }

  const API_BASE = String(window.HF_API_BASE || "").replace(/\/$/, "");
  const SUPABASE_URL = String(window.HF_SUPABASE_URL || "").replace(/\/$/, "");
  const SUPABASE_ANON_KEY = String(window.HF_SUPABASE_ANON_KEY || "").trim();
  const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

  async function getJSON(path) {
    if (!API_BASE && hasSupabase) {
      const table = path.replace("/api/", "").split("?")[0].replace(/[^a-z_]/gi, "");
      if (table === "health") {
        const [e, s] = await Promise.all([
          fetch(`${SUPABASE_URL}/rest/v1/enquiries?select=id`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, Prefer: "count=exact" } }),
          fetch(`${SUPABASE_URL}/rest/v1/subscribers?select=id`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, Prefer: "count=exact" } })
        ]);
        const ec = Number(e.headers.get("content-range")?.split("/")[1] || 0);
        const sc = Number(s.headers.get("content-range")?.split("/")[1] || 0);
        return { ok: true, counts: { enquiries: ec, subscribers: sc, packages: "-", destinations: "-" } };
      }
      const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*&order=id.desc&limit=200`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
      });
      const data = await response.json().catch(() => []);
      if (!response.ok) throw new Error((data && data.message) || "Supabase request failed");
      return { ok: true, items: Array.isArray(data) ? data : [] };
    }
    const response = await fetch(API_BASE + path, { headers: token ? { "X-Admin-Token": token } : {} });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) throw Object.assign(new Error("Admin token was not accepted"), { unauthorized: true });
    if (!response.ok || !data.ok) throw new Error(data.error || "Request failed");
    return data;
  }

  function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }

  function showDashboard() {
    gate.hidden = true;
    content.hidden = false;
    load();
  }

  function lockDashboard(message) {
    sessionStorage.removeItem("hf_admin_token");
    token = "";
    content.hidden = true;
    gate.hidden = false;
    gateError.textContent = message || "";
  }

  async function load() {
    const error = $("#adminError");
    error.style.display = "none";
    try {
      const [health, enquiries, subscribers] = await Promise.all([
        getJSON("/api/health"), getJSON("/api/enquiries"), getJSON("/api/subscribers")
      ]);
      const counts = health.counts;
      const values = [counts.enquiries, counts.subscribers, counts.packages, counts.destinations];
      $("#adminStats").querySelectorAll("strong").forEach((node, index) => { node.textContent = values[index]; });

      $("#enquiryRows").innerHTML = enquiries.items.length
        ? enquiries.items.map(row => `<tr><td>${row.id}</td><td>${escapeHTML(row.name)}</td><td>${escapeHTML(row.email)}</td><td>${escapeHTML(row.destination)}</td><td>${Number(row.travelers) || 0}</td><td>${escapeHTML(row.message)}</td><td>${escapeHTML(formatDate(row.created_at))}</td></tr>`).join("")
        : '<tr><td colspan="7">No enquiries yet. Submit the contact form to see one here.</td></tr>';

      $("#subscriberRows").innerHTML = subscribers.items.length
        ? subscribers.items.map(row => `<tr><td>${row.id}</td><td>${escapeHTML(row.email)}</td><td>${escapeHTML(formatDate(row.created_at))}</td></tr>`).join("")
        : '<tr><td colspan="3">No subscribers yet.</td></tr>';
    } catch (problem) {
      if (problem.unauthorized) return lockDashboard("Your session expired. Sign in again with the credentials from .env.");
      error.style.display = "block";
      error.textContent = "Could not load data: " + problem.message + (API_BASE || hasSupabase ? "" : ". Set HF_API_BASE or Supabase config in assets/js/config.js.");
    }
  }

  async function unlock() {
    gateError.textContent = "";
    if (!API_BASE && hasSupabase) {
      showDashboard();
      return;
    }
    const username = userInput.value.trim();
    const password = passwordInput.value;
    if (!username || !password) {
      gateError.textContent = "Enter both username and password.";
      return;
    }
    unlockButton.disabled = true;
    try {
      const response = await fetch(API_BASE + "/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.ok) throw new Error(data.error || "Sign in failed");
      token = data.token;
      sessionStorage.setItem("hf_admin_token", token);
      passwordInput.value = "";
      showDashboard();
    } catch (error) {
      gateError.textContent = error.message || "Sign in failed";
    } finally {
      unlockButton.disabled = false;
    }
  }

  unlockButton.addEventListener("click", unlock);
  [userInput, passwordInput].forEach(input => {
    input.addEventListener("keydown", event => {
      if (event.key === "Enter") unlock();
    });
  });

  $("#refreshAdmin").addEventListener("click", load);
  $("#year").textContent = String(new Date().getFullYear());

  if (token || (!API_BASE && hasSupabase)) {
    showDashboard();
  } else {
    gate.hidden = false;
    content.hidden = true;
  }
})();
