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

  /* Backend first, then Supabase/Formspree, then localStorage fallback. */
  const API_BASE = String(window.HF_API_BASE || "").replace(/\/$/, "");
  const FORM_ENDPOINT = String(window.HF_FORM_ENDPOINT || "").trim();
  const SUPABASE_URL = String(window.HF_SUPABASE_URL || "").replace(/\/$/, "");
  const SUPABASE_ANON_KEY = String(window.HF_SUPABASE_ANON_KEY || "").trim();
  const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

  async function postSupabase(endpoint, payload) {
    const table = endpoint.replace("/api/", "").replace(/[^a-z_]/gi, "");
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Prefer: "return=representation"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error((data && data.message) || "Supabase request failed");
      error.status = response.status;
      error.apiError = true;
      throw error;
    }
    const row = Array.isArray(data) ? data[0] : data;
    return { ok: true, id: row && row.id, data: row, duplicate: false };
  }

  async function postFormEndpoint(endpoint, payload) {
    const response = await fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ ...payload, _form: endpoint.replace("/api/", ""), _subject: `Holidays Factory ${endpoint.replace("/api/", "")}` })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error((data && (data.error || data.message)) || "Form submission failed");
      error.status = response.status;
      error.apiError = true;
      throw error;
    }
    return { ok: true, ...data };
  }

  async function postToBackend(base, endpoint, payload) {
    const response = await fetch(base + endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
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

  async function apiPost(endpoint, payload) {
    if (window.location.protocol === "file:" && !API_BASE && !FORM_ENDPOINT && !hasSupabase) throw new Error("API unavailable for file:// pages");
    // 1) Explicitly configured backend base wins.
    if (API_BASE) return postToBackend(API_BASE, endpoint, payload);

    const tasks = [];
    // 2) Same-origin backend: when the page is served over http(s) with no
    //    other backend configured, the Holidays Factory API lives on this
    //    origin (node server/index.js). On static hosting the request 404s /
    //    405s and we fall through to (3) or reject so callers can go offline.
    if (window.location.protocol !== "file:" && !FORM_ENDPOINT && !hasSupabase) {
      tasks.push(
        postToBackend("", endpoint, payload)
          .then(r => ({ source: "api", r }))
          .catch(error => {
            const status = error && error.status;
            // real API response from our backend (e.g. 400 validation, 429) -> surface it;
            // 404/405/501 or no structured response -> no same-origin backend -> offline fallback
            if (error && error.apiError && status !== 404 && status !== 405 && status !== 501) throw error;
            throw new Error("No backend configured");
          })
      );
    }
    // 3) Formspree-style endpoint and Supabase (both, in parallel).
    if (FORM_ENDPOINT) tasks.push(postFormEndpoint(endpoint, payload).then(r => ({ source: "form", r })));
    if (hasSupabase) tasks.push(postSupabase(endpoint, payload).then(r => ({ source: "supabase", r })));
    if (!tasks.length) throw new Error("No backend configured");

    const results = await Promise.allSettled(tasks);
    const ok = results.find(x => x.status === "fulfilled");
    if (ok) return ok.value.r;
    const firstErr = results.find(x => x.status === "rejected");
    throw (firstErr && firstErr.reason) || new Error("Submission failed");
  }

  /* Expose for standalone page scripts (e.g. bookings.js). */
  window.HF = window.HF || {};
  window.HF.apiPost = apiPost;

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

  window.HF.saveLocal = saveLocal;

  /* ---------- Travel mode: India = Bus, overseas = Flight ---------- */
  const DOMESTIC_DESTINATIONS = ["Manali & Kasol", "Dharamshala & McLeodGanj", "Shimla", "Jibi Tungnath", "Kashmir"];

  function travelModeFor(destination) {
    if (!destination || destination === "all") return "all";
    return DOMESTIC_DESTINATIONS.indexOf(destination) !== -1 ? "bus" : "flight";
  }

  function travelModeFromSelect(select) {
    if (!select) return "all";
    const option = select.options[select.selectedIndex];
    if (!option || !option.value || option.value === "all") return "all";
    const group = option.parentElement ? option.parentElement.label : "";
    if (group === "Domestic") return "bus";
    if (group === "International") return "flight";
    return travelModeFor(option.value);
  }

  function travelModeMarkup(mode) {
    if (mode === "bus") return '<span class="mode-icon" aria-hidden="true">🚌</span> Bus · Road trip within India';
    if (mode === "flight") return '<span class="mode-icon" aria-hidden="true">✈️</span> Flight · International holiday';
    return "Pick a destination to see the best way to get there.";
  }

  /* Drive/fly the vehicle along the curved SVG route, slowly and smoothly. */
  function initTravelRoute(select) {
    const map = $("#routeMap");
    const track = $("#routeTrack");
    const vehicle = $("#routeVehicle");
    const destination = $("#routeDestination");
    const trail = $("#routeTrailFlight");
    if (!select || !map || !track || !vehicle || !destination) return;

    let route = null;
    let routeLength = 0;
    let trailLength = 0;
    let frame = 0;
    let resetTimer = 0;
    let startedAt = 0;
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function placeAt(progress) {
      if (!route || typeof route.getPointAtLength !== "function") return;
      const distance = routeLength * progress;
      const point = route.getPointAtLength(distance);
      const before = route.getPointAtLength(Math.max(0, distance - 2));
      const after = route.getPointAtLength(Math.min(routeLength, distance + 2));
      const box = track.getBoundingClientRect();
      if (!box.width) return;
      const x = (point.x / 600) * box.width;
      const y = (point.y / 60) * box.height;
      let angle = (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI;
      if (map.dataset.mode === "bus") angle *= 0.25; // buses stay mostly upright
      vehicle.style.left = x.toFixed(1) + "px";
      vehicle.style.top = y.toFixed(1) + "px";
      vehicle.style.transform = "translate(-50%, -50%) rotate(" + angle.toFixed(1) + "deg)";
      if (trail && trailLength && map.dataset.mode === "flight") {
        trail.style.strokeDashoffset = (trailLength * (1 - progress)).toFixed(1);
      }
    }

    function step(timestamp) {
      if (!startedAt) startedAt = timestamp;
      const duration = map.dataset.mode === "bus" ? 3000 : 4200;
      const progress = Math.min((timestamp - startedAt) / duration, 1);
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * progress); // gentle take-off and landing
      placeAt(eased);
      if (progress < 1) frame = requestAnimationFrame(step);
    }

    const update = () => {
      const option = select.options[select.selectedIndex];
      const mode = travelModeFromSelect(select);
      cancelAnimationFrame(frame);
      clearTimeout(resetTimer);
      vehicle.classList.remove("moving"); // fade out, then restart from the runway
      map.dataset.mode = mode;
      destination.textContent = option && option.value && option.value !== "all"
        ? option.textContent.trim()
        : "Select a destination";
      if (mode === "all") {
        route = null;
        vehicle.textContent = "";
        return;
      }
      route = $(mode === "bus" ? "#routePathBus" : "#routePathFlight");
      if (!route || typeof route.getPointAtLength !== "function") return;
      routeLength = route.getTotalLength();
      if (trail && trail.getTotalLength) {
        trailLength = trail.getTotalLength();
        trail.style.strokeDasharray = trailLength;
        trail.style.strokeDashoffset = trailLength;
      }
      const begin = () => {
        vehicle.textContent = mode === "bus" ? "🚌" : "✈️";
        placeAt(0);
        vehicle.classList.add("moving");
        startedAt = 0;
        if (reduced) placeAt(1);
        else frame = requestAnimationFrame(step);
      };
      if (reduced) begin();
      else resetTimer = setTimeout(begin, 180);
    };
    select.addEventListener("change", update);
    window.addEventListener("resize", () => placeAt(1));
    update();
  }

  const quickDestination = $("#quickDestination");
  const travelModeHint = $("#travelModeHint");
  if (quickDestination && travelModeHint) {
    const updateTravelModeHint = () => {
      const mode = travelModeFromSelect(quickDestination);
      travelModeHint.dataset.mode = mode;
      travelModeHint.innerHTML = travelModeMarkup(mode);
    };
    quickDestination.addEventListener("change", updateTravelModeHint);
    updateTravelModeHint();
    initTravelRoute(quickDestination);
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
    const travelMode = $("#travelMode");
    let activeType = "all";

    // Show the recommended travel mode on each result card.
    cards.forEach((card) => {
      if (card.querySelector(".travel-tag")) return;
      const tag = document.createElement("span");
      const mode = travelModeFor(card.dataset.destination || "");
      tag.className = "travel-tag";
      tag.dataset.mode = mode;
      tag.innerHTML = mode === "bus"
        ? '<span class="mode-icon" aria-hidden="true">🚌</span> Bus'
        : '<span class="mode-icon" aria-hidden="true">✈️</span> Flight';
      const meta = $(".meta", card);
      if (meta) meta.appendChild(tag);
    });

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
      if (travelMode) {
        const mode = travelModeFromSelect(destinationFilter);
        travelMode.dataset.mode = mode;
        travelMode.innerHTML = mode === "all"
          ? '<span class="mode-icon" aria-hidden="true">🚌</span> India by bus · <span class="mode-icon" aria-hidden="true">✈️</span> overseas by flight'
          : travelModeMarkup(mode);
      }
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
    initTravelRoute(destinationFilter);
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

  /* ---------- Hero slideshow (auto-rotate iconic places) ---------- */
  const heroSlides = $$(".hero-slide");
  const heroCaption = $(".hero-slide-caption");
  if (heroSlides.length > 1) {
    let current = 0;
    setInterval(() => {
      heroSlides[current].classList.remove("active");
      current = (current + 1) % heroSlides.length;
      heroSlides[current].classList.add("active");
      if (heroCaption) heroCaption.textContent = heroSlides[current].dataset.caption || "";
    }, 4000);
  }

  /* ---------- Footer year ---------- */
  const year = $("#year");
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------- Opening poster / advertisement ---------- */
  /* Drop the poster image at assets/images/poster.jpg (png/webp/jpeg also work),
     or set window.HF_POSTER = { src, alt, href, label } before this script runs.
     Shows once per browser session; use ?poster=1 to force and ?poster=0 to skip. */
  function initOpeningPoster() {
    const config = window.HF_POSTER || {};
    const sources = config.src
      ? [config.src]
      : [
          "assets/images/poster.jpeg",
          "assets/images/poster.jpg",
          "assets/images/poster.png",
          "assets/images/poster.webp"
        ];
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("poster");
    if (mode === "0" || mode === "off") return;

    /* never interrupt the full-screen games */
    const pageName = (window.location.pathname.split("/").pop() || "").toLowerCase();
    if (mode !== "1" && (pageName === "game.html" || pageName === "bus-game.html")) return;

    const seenKey = "hf_poster_seen";
    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem(seenKey) === "1";
    } catch (error) {
      alreadySeen = false;
    }
    const forced = mode === "1";
    if (!forced && (alreadySeen || navigator.webdriver === true)) return;

    function showPoster(source) {
      const overlay = document.createElement("div");
      overlay.className = "poster-overlay";
      overlay.id = "openingPoster";
      overlay.setAttribute("role", "dialog");
      overlay.setAttribute("aria-modal", "true");
      overlay.setAttribute("aria-label", config.label || "Holidays Factory advertisement");

      const card = document.createElement("div");
      card.className = "poster-card";

      const closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.className = "poster-close";
      closeButton.setAttribute("aria-label", "Close advertisement");
      closeButton.innerHTML = "&times;";

      const image = document.createElement("img");
      image.className = "poster-image";
      image.src = source;
      image.alt = config.alt || "Holidays Factory travel advertisement";
      image.decoding = "async";      card.appendChild(closeButton);
      if (config.href) {
        const link = document.createElement("a");
        link.className = "poster-link";
        link.href = config.href;
        link.setAttribute("aria-label", config.alt || "View the advertised offer");
        link.appendChild(image);
        card.appendChild(link);
      } else {
        card.appendChild(image);
      }

      const cta = document.createElement("a");
      cta.className = "btn btn-primary poster-cta";
      cta.href = config.href || "packages.html";
      cta.setAttribute("aria-label", config.cta || "View the advertised holiday package");
      cta.textContent = config.ctaLabel || "View This Holiday →";

      const ctaWrap = document.createElement("div");
      ctaWrap.className = "poster-cta-wrap";
      ctaWrap.appendChild(cta);
      card.appendChild(ctaWrap);

      overlay.appendChild(card);
      // Mounted on <html> so the body's page-fade transform cannot become
      // the containing block for this fixed overlay.
      document.documentElement.appendChild(overlay);

      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      try {
        sessionStorage.setItem(seenKey, "1");
      } catch (error) {
        /* private mode: just show it again next time */
      }

      let closed = false;
      function closePoster() {
        if (closed) return;
        closed = true;
        overlay.classList.remove("open");
        document.body.style.overflow = previousOverflow;
        document.removeEventListener("keydown", onKeyDown);
        setTimeout(() => overlay.remove(), 320);
      }
      function onKeyDown(event) {
        if (event.key === "Escape") {
          closePoster();
          return;
        }
        if (event.key !== "Tab") return;
        const focusables = $$("button, a[href]", overlay);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }

      closeButton.addEventListener("click", closePoster);
      overlay.addEventListener("click", (event) => {
        if (event.target === overlay) closePoster();
      });
      document.addEventListener("keydown", onKeyDown);

      requestAnimationFrame(() => {
        overlay.classList.add("open");
        closeButton.focus({ preventScroll: true });
      });
    }

    let index = 0;
    const probe = new Image();
    probe.onload = () => showPoster(probe.src);
    probe.onerror = () => {
      index += 1;
      if (index < sources.length) probe.src = sources[index];
    };
    probe.src = sources[index];
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initOpeningPoster);
  } else {
    initOpeningPoster();
  }

  /* ---------- Animated overseas backgrounds ---------- */
  function initBackgroundAnimations() {
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    document.querySelectorAll(".hero").forEach((hero) => {
      if (hero.querySelector(".hero-anim")) return;
      const layer = document.createElement("div");
      layer.className = "hero-anim";
      layer.setAttribute("aria-hidden", "true");

      // clouds
      for (let i = 0; i < 5; i++) {
        const cloud = document.createElement("div");
        cloud.className = "cloud cloud-" + (i % 3);
        cloud.style.top = (8 + i * 11) + "%";
        cloud.style.left = (-25 + i * 22) + "%";
        cloud.style.width = (110 + i * 55) + "px";
        cloud.style.animationDelay = (i * 7) + "s";
        cloud.style.setProperty("--cloud-dur", (40 + i * 6) + "s");
        layer.appendChild(cloud);
      }

      // stars
      for (let i = 0; i < 42; i++) {
        const star = document.createElement("div");
        star.className = "star";
        star.style.top = (Math.random() * 86) + "%";
        star.style.left = (Math.random() * 100) + "%";
        star.style.animationDelay = (Math.random() * 3).toFixed(2) + "s";
        star.style.opacity = (0.25 + Math.random() * 0.7).toFixed(2);
        layer.appendChild(star);
      }

      // airplane with contrail
      const trail = document.createElement("div");
      trail.className = "plane-trail";
      layer.appendChild(trail);

      const plane = document.createElement("div");
      plane.className = "plane";
      plane.innerHTML = '<svg viewBox="0 0 128 64" aria-hidden="true" focusable="false"><defs><linearGradient id="planeGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#dbeafe"/></linearGradient></defs><path d="M4 34 L108 18 L100 34 L108 50 Z" fill="url(#planeGrad)" stroke="rgba(11,31,58,.18)" stroke-width="1"/><path d="M46 34 L62 6 L70 6 L58 34 Z" fill="url(#planeGrad)" opacity=".92"/><path d="M46 34 L62 62 L70 62 L58 34 Z" fill="url(#planeGrad)" opacity=".92"/><circle cx="86" cy="30" r="3" fill="rgba(11,31,58,.35)"/><circle cx="78" cy="32" r="2.4" fill="rgba(11,31,58,.28)"/><circle cx="70" cy="34" r="2" fill="rgba(11,31,58,.22)"/></svg>';
      layer.appendChild(plane);

      // floating globe
      const globe = document.createElement("div");
      globe.className = "globe";
      globe.textContent = "\uD83C\uDF0D";
      layer.appendChild(globe);

      // wave
      const wave = document.createElement("div");
      wave.className = "wave";
      layer.appendChild(wave);

      hero.insertBefore(layer, hero.firstChild);
    });

    document.querySelectorAll(".page-banner").forEach((banner) => {
      if (banner.querySelector(".banner-anim")) return;
      const layer = document.createElement("div");
      layer.className = "banner-anim";
      layer.setAttribute("aria-hidden", "true");

      for (let i = 0; i < 3; i++) {
        const cloud = document.createElement("div");
        cloud.className = "cloud cloud-" + (i % 3);
        cloud.style.top = (18 + i * 22) + "%";
        cloud.style.left = (-12 + i * 34) + "%";
        cloud.style.width = (90 + i * 40) + "px";
        cloud.style.animationDelay = (i * 8) + "s";
        cloud.style.setProperty("--cloud-dur", (44 + i * 5) + "s");
        layer.appendChild(cloud);
      }

      for (let i = 0; i < 28; i++) {
        const spark = document.createElement("div");
        spark.className = "spark";
        spark.style.top = (Math.random() * 100) + "%";
        spark.style.left = (Math.random() * 100) + "%";
        spark.style.animationDelay = (Math.random() * 4).toFixed(2) + "s";
        layer.appendChild(spark);
      }

      banner.insertBefore(layer, banner.firstChild);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initBackgroundAnimations);
  } else {
    initBackgroundAnimations();
  }

  /* ---------- Professional site-wide motion ---------- */
  function initProfessionalMotion() {
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.body.classList.add("js-enhanced");

    // scroll-reveal targets
    const revealSelectors = "section, .dest-card, .package-card, .feature-card, .quote-card, .info-card, .team-card, .person-card, .service-card, .service-shot, .stat-strip > div, .section-head, .people-category";
    const targets = Array.from(document.querySelectorAll(revealSelectors));
    targets.forEach((el, index) => {
      el.classList.add("reveal");
      if (index % 3 === 1) el.classList.add("reveal-delay-1");
      else if (index % 3 === 2) el.classList.add("reveal-delay-2");
    });

    if (!reduced && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("in-view");
            io.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
      targets.forEach((el) => io.observe(el));
    } else {
      targets.forEach((el) => el.classList.add("in-view"));
    }

    // back-to-top button
    var backToTop = document.createElement("button");
    backToTop.className = "back-to-top";
    backToTop.type = "button";
    backToTop.setAttribute("aria-label", "Back to top");
    backToTop.textContent = "↑";
    backToTop.addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }));
    document.body.appendChild(backToTop);

    // header elevation on scroll
    var header = document.getElementById("siteHeader");
    const onScroll = () => {
      if (header) header.classList.toggle("scrolled", window.scrollY > 16);
      backToTop.classList.toggle("visible", window.scrollY > 420);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // animated counters for trust row (home)
    const trustNumbers = document.querySelectorAll(".trust-row strong");
    trustNumbers.forEach((el) => {
      const raw = el.textContent.trim();
      const match = raw.match(/^([\d,]+)(.*)$/);
      if (!match) return;
      const target = parseInt(match[1].replace(/,/g, ""), 10);
      if (isNaN(target) || target === 0) return;
      const suffix = match[2] || "";
      if (reduced) return;
      let start = null;
      const duration = 1100;
      const step = (ts) => {
        if (start === null) start = ts;
        const progress = Math.min((ts - start) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const value = Math.round(target * eased);
        el.textContent = value.toLocaleString("en-IN") + suffix;
        if (progress < 1) requestAnimationFrame(step);
        else el.textContent = raw;
      };
      // start after a short delay
      setTimeout(() => requestAnimationFrame(step), 250);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initProfessionalMotion);
  } else {
    initProfessionalMotion();
  }
})();
