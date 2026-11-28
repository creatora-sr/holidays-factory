/* ============================================================
   Holidays Factory — shared interactions (vanilla JS, no deps)
   ============================================================ */
(function () {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  /* ---------- Mobile navigation ---------- */
  const navToggle = $("#navToggle");
  const primaryNav = $("#primaryNav");
  if (navToggle && primaryNav) {
    navToggle.addEventListener("click", () => {
      const open = primaryNav.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    $$("a", primaryNav).forEach((link) =>
      link.addEventListener("click", () => {
        primaryNav.classList.remove("open");
        navToggle.setAttribute("aria-expanded", "false");
      })
    );
  }

  /* ---------- Helpers ---------- */
  function showToast(message) {
    let toast = $("#toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "toast";
      toast.className = "toast";
      toast.setAttribute("role", "status");
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(window.__hfToastTimer);
    window.__hfToastTimer = setTimeout(() => toast.classList.remove("show"), 3500);
  }

  /* Backend first (SQLite via /api), localStorage only as an offline fallback. */
  async function apiPost(endpoint, payload) {
    if (window.location.protocol === "file:") throw new Error("API unavailable for file:// pages");
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) {
      const error = new Error((data.errors || []).join(", ") || data.error || "Request failed");
      error.status = response.status;
      error.apiError = true;
      throw error;
    }
    return data;
  }

  function saveLocal(key, record) {
    let records = [];
    try {
      records = JSON.parse(localStorage.getItem(key) || "[]");
    } catch (error) {
      records = [];
    }
    records.push({ ...record, createdAt: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(records));
  }

  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setFieldError(input, message) {
    const field = input.closest(".field");
    if (!field) return;
    field.classList.toggle("invalid", Boolean(message));
    const error = $(".field-error", field);
    if (error) error.textContent = message || "";
    input.setAttribute("aria-invalid", message ? "true" : "false");
  }

  /* ---------- Quick trip planner (home) ---------- */
  const quickPlanForm = $("#quickPlanForm");
  if (quickPlanForm) {
    quickPlanForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const destination = $("#quickDestination").value;
      const month = $("#quickMonth").value;
      const travelers = $("#quickTravelers").value || "2";
      const params = new URLSearchParams();
      if (destination) params.set("destination", destination);
      if (month) params.set("month", month);
      params.set("travelers", travelers);
      window.location.href = "packages.html?" + params.toString();
    });
  }

  /* ---------- Package filters ---------- */
  const packageGrid = $("#packageGrid");
  if (packageGrid) {
    const cards = $$(".package-card", packageGrid);
    const destinationFilter = $("#filterDestination");
    const durationFilter = $("#filterDuration");
    const budgetFilter = $("#filterBudget");
    const countLabel = $("#packageCount");
    const emptyState = $("#noPackages");
    let activeType = "all";

    function applyFilters() {
      const destination = destinationFilter ? destinationFilter.value : "all";
      const duration = durationFilter ? durationFilter.value : "all";
      const budget = budgetFilter ? budgetFilter.value : "all";
      let visible = 0;

      cards.forEach((card) => {
        const cardDestination = card.dataset.destination || "";
        const cardDuration = Number(card.dataset.days || 0);
        const cardPrice = Number(card.dataset.price || 0);
        const cardType = card.dataset.type || "";
        const matchesDestination = destination === "all" || cardDestination === destination;
        const matchesDuration =
          duration === "all" ||
          (duration === "short" && cardDuration <= 5) ||
          (duration === "week" && cardDuration > 5 && cardDuration <= 8) ||
          (duration === "long" && cardDuration > 8);
        const matchesBudget =
          budget === "all" ||
          (budget === "under50" && cardPrice < 50000) ||
          (budget === "50to90" && cardPrice >= 50000 && cardPrice <= 90000) ||
          (budget === "above90" && cardPrice > 90000);
        const matchesType = activeType === "all" || cardType === activeType;
        const show = matchesDestination && matchesDuration && matchesBudget && matchesType;
        card.hidden = !show;
        if (show) visible += 1;
      });

      if (countLabel) countLabel.textContent = visible + (visible === 1 ? " holiday" : " holidays") + " found";
      if (emptyState) emptyState.classList.toggle("visible", visible === 0);
    }

    [destinationFilter, durationFilter, budgetFilter].forEach((control) => {
      if (control) control.addEventListener("change", applyFilters);
    });

    const filterForm = $("#packageFilters");
    if (filterForm) {
      filterForm.addEventListener("reset", () => {
        activeType = "all";
        $$(".chip").forEach((chip) => chip.classList.toggle("active", chip.dataset.type === "all"));
        setTimeout(applyFilters, 0);
      });
    }

    $$(".chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        activeType = chip.dataset.type || "all";
        $$(".chip").forEach((other) => other.classList.toggle("active", other === chip));
        applyFilters();
      });
    });

    // Pre-fill filters from the home-page planner links.
    const params = new URLSearchParams(window.location.search);
    const fromPlanner = params.get("destination");
    if (fromPlanner && destinationFilter) {
      const option = Array.from(destinationFilter.options).find((opt) => opt.value === fromPlanner);
      if (option) destinationFilter.value = fromPlanner;
      else if (destinationFilter.querySelector('option[value="all"]')) destinationFilter.value = "all";
    }
    if (fromPlanner) showToast("Showing holidays for " + fromPlanner);
    if (params.get("month")) {
      const monthNote = $("#plannerNote");
      if (monthNote) monthNote.textContent = "Trip month: " + params.get("month") + " · Travelers: " + (params.get("travelers") || "2");
    }
    applyFilters();

    /* ---------- Package detail dialog ---------- */
    const dialog = $("#packageDialog");
    if (dialog) {
      $$(".details-btn", packageGrid).forEach((button) => {
        button.addEventListener("click", () => {
          const card = button.closest(".package-card");
          $("#dialogTitle").textContent = card.dataset.title || "Holiday package";
          $("#dialogPrice").textContent = card.dataset.priceLabel || "";
          $("#dialogSummary").textContent = card.dataset.summary || "";
          const iconic = $("#dialogIconic");
          if (iconic) iconic.textContent = card.dataset.iconic ? "Iconic: " + card.dataset.iconic : "";
          const list = $("#dialogList");
          list.innerHTML = "";
          (card.dataset.includes || "").split("|").filter(Boolean).forEach((item) => {
            const li = document.createElement("li");
            li.textContent = item;
            list.appendChild(li);
          });
          if (typeof dialog.showModal === "function") dialog.showModal();
          else dialog.setAttribute("open", "");
        });
      });
      const closeButton = $("#dialogClose");
      if (closeButton) closeButton.addEventListener("click", () => dialog.close());
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
    }
  }

  /* ---------- Enquiry form (contact) ---------- */
  const enquiryForm = $("#enquiryForm");
  if (enquiryForm) {
    const requiredFields = [
      { id: "#enquiryName", message: "Please enter your name." },
      { id: "#enquiryEmail", message: "Please enter a valid email address.", email: true },
      { id: "#enquiryDestination", message: "Please choose a destination." },
      { id: "#enquiryMessage", message: "Please tell us about your trip." }
    ];
    const status = $("#formStatus");

    function validateEnquiry() {
      let valid = true;
      requiredFields.forEach((rule) => {
        const input = $(rule.id);
        if (!input) return;
        const value = input.value.trim();
        let message = "";
        if (!value) message = rule.message;
        else if (rule.email && !emailPattern.test(value)) message = rule.message;
        setFieldError(input, message);
        if (message) valid = false;
      });
      const consent = $("#enquiryConsent");
      if (consent && !consent.checked) {
        valid = false;
        setFieldError(consent, "Please accept the consent checkbox.");
      } else if (consent) {
        setFieldError(consent, "");
      }
      return valid;
    }

    requiredFields.forEach((rule) => {
      const input = $(rule.id);
      if (input) input.addEventListener("input", () => setFieldError(input, ""));
    });

    enquiryForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      status.className = "form-status";
      status.textContent = "";
      status.removeAttribute("data-source");
      if (!validateEnquiry()) {
        status.className = "form-status error";
        status.textContent = "Please fix the highlighted fields and try again.";
        status.scrollIntoView({ block: "nearest" });
        return;
      }
      const payload = {
        name: $("#enquiryName").value.trim(),
        email: $("#enquiryEmail").value.trim(),
        phone: $("#enquiryPhone").value.trim(),
        destination: $("#enquiryDestination").value,
        month: $("#enquiryMonth").value,
        travelers: $("#enquiryTravelers").value,
        message: $("#enquiryMessage").value.trim()
      };
      const submitButton = $("button[type=submit]", enquiryForm);
      if (submitButton) submitButton.disabled = true;
      try {
        const result = await apiPost("/api/enquiries", payload);
        status.dataset.source = "api";
        status.className = "form-status success";
        status.textContent = "Thanks! Enquiry #" + result.id + " is saved in our system. A travel designer will contact you within 24 hours.";
        enquiryForm.reset();
        showToast("Enquiry submitted successfully");
      } catch (error) {
        if (error.status >= 400 && error.status < 500 && error.status !== 404) {
          status.className = "form-status error";
          status.textContent = error.message || "We could not save your enquiry. Please try again.";
          status.scrollIntoView({ block: "nearest" });
        } else {
          saveLocal("hf_enquiries", payload);
          status.dataset.source = "local";
          status.className = "form-status success";
          status.textContent = "Saved on this device (offline mode). We'll sync it when the server is available.";
          enquiryForm.reset();
          showToast("Enquiry submitted successfully");
        }
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    });
  }

  /* ---------- Newsletter (all pages) ---------- */
  const newsletterForm = $("#newsletterForm");
  if (newsletterForm) {
    newsletterForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const input = $("#newsletterEmail");
      const value = input.value.trim();
      if (!emailPattern.test(value)) {
        setFieldError(input, "Enter a valid email address.");
        input.focus();
        return;
      }
      setFieldError(input, "");
      newsletterForm.removeAttribute("data-source");
      try {
        const result = await apiPost("/api/subscribers", { email: value });
        newsletterForm.dataset.source = "api";
        showToast(result.duplicate ? "You're already on the list!" : "You're on the list! Watch your inbox for travel ideas.");
        newsletterForm.reset();
      } catch (error) {
        if (error.status >= 400 && error.status < 500 && error.status !== 404) {
          showToast(error.message || "We could not subscribe you. Please try again.");
        } else {
          saveLocal("hf_subscribers", { email: value });
          newsletterForm.dataset.source = "local";
          showToast("Saved on this device (offline mode).");
          newsletterForm.reset();
        }
      }
    });
  }

  /* ---------- Footer year ---------- */
  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());
})();
