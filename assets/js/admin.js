/* Demo admin dashboard — reads private data from the Holidays Factory REST API.
   A per-run admin token is required; it is never stored in localStorage. */
(function () {
  "use strict";
  const $ = selector => document.querySelector(selector);

  const gate = $("#adminGate");
  const content = $("#adminContent");
  const tokenInput = $("#adminToken");
  const gateError = $("#adminGateError");
  const unlockButton = $("#unlockAdmin");
  let token = sessionStorage.getItem("hf_admin_token") || "";

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  }

  async function getJSON(path) {
    const response = await fetch(path, { headers: token ? { "X-Admin-Token": token } : {} });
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
      if (problem.unauthorized) return lockDashboard("That token was not accepted. Check data/admin-token.txt and try again.");
      error.style.display = "block";
      error.textContent = "Could not load data: " + problem.message + ". Make sure you opened the site through node server/index.js (not file:// or GitHub Pages).";
    }
  }

  unlockButton.addEventListener("click", () => {
    const entered = tokenInput.value.trim();
    if (!entered) {
      gateError.textContent = "Enter the admin token to continue.";
      return;
    }
    token = entered;
    sessionStorage.setItem("hf_admin_token", token);
    gateError.textContent = "";
    showDashboard();
  });
  tokenInput.addEventListener("keydown", event => {
    if (event.key === "Enter") unlockButton.click();
  });

  $("#refreshAdmin").addEventListener("click", load);
  $("#year").textContent = String(new Date().getFullYear());

  if (token) {
    tokenInput.value = token;
    showDashboard();
  } else {
    gate.hidden = false;
    content.hidden = true;
  }
})();
