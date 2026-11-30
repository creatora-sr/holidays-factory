(function () {
  "use strict";
  var tripType = document.getElementById("tripType");
  var wrap = document.getElementById("multiCityWrap");
  var list = document.getElementById("multiCityList");
  var addBtn = document.getElementById("addCityBtn");
  if (!tripType || !wrap || !list || !addBtn) return;
  function toggle() { wrap.style.display = tripType.value === "multi" ? "block" : "none"; }
  tripType.addEventListener("change", toggle);
  toggle();
  function addCity() {
    var div = document.createElement("div");
    div.className = "field";
    div.style.marginBottom = "10px";
    div.innerHTML = "<select aria-label=\"Multi-city stop\"><optgroup label=\"International\"><option>Singapore</option><option>Kuala Lumpur</option><option>Dubai</option><option>Bangkok</option><option>London</option><option>Tokyo</option></optgroup><optgroup label=\"India\"><option>Delhi</option><option>Mumbai</option><option>Goa</option><option>Jaipur</option><option>Manali</option><option>Dharamshala</option><option>Shimla</option><option>Tungnath</option><option>Kashmir</option><option>Kochi</option><option>Varanasi</option><option>Agra</option><option>Udaipur</option><option>Leh</option></optgroup></select>";
    list.appendChild(div);
  }
  addBtn.addEventListener("click", addCity);
  addCity();

  /* ---------- Booking submission ---------- */
  var form = document.getElementById("bookingForm");
  var status = document.getElementById("bookingStatus");
  if (!form) return;

  var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setFieldError(input, message) {
    var field = input && input.closest(".field");
    if (field) {
      field.classList.toggle("invalid", Boolean(message));
      var error = field.querySelector(".field-error");
      if (error) error.textContent = message || "";
    }
    if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
  }

  function setStatus(kind, message) {
    if (!status) return;
    status.className = "form-status" + (kind ? " " + kind : "");
    status.textContent = message || "";
  }

  function localSave(key, record) {
    var api = window.HF || {};
    if (typeof api.saveLocal === "function") { api.saveLocal(key, record); return; }
    var records = [];
    try { records = JSON.parse(window.localStorage.getItem(key) || "[]"); } catch (e) { records = []; }
    records.push(Object.assign({}, record, { createdAt: new Date().toISOString() }));
    window.localStorage.setItem(key, JSON.stringify(records));
  }

  form.addEventListener("submit", async function (event) {
    event.preventDefault(); // never let the browser reload the page natively

    var nameInput = document.getElementById("bookingName");
    var emailInput = document.getElementById("bookingEmail");
    var phoneInput = document.getElementById("bookingPhone");
    var name = nameInput ? nameInput.value.trim() : "";
    var email = emailInput ? emailInput.value.trim() : "";

    /* Client-side validation mirroring server rules. */
    var valid = true;
    if (name.length < 2) { setFieldError(nameInput, "Please enter your name."); valid = false; }
    else setFieldError(nameInput, "");
    if (!emailPattern.test(email)) { setFieldError(emailInput, "Please enter a valid email address."); valid = false; }
    else setFieldError(emailInput, "");
    if (!valid) {
      setStatus("error", "Please fix the highlighted fields and try again.");
      return;
    }

    /* Collect multi-city stops from the dynamically added selects. */
    var stops = [];
    if (tripType.value === "multi" && list) {
      var selects = list.querySelectorAll("select");
      for (var i = 0; i < selects.length; i++) {
        var v = (selects[i].value || "").trim();
        if (v) stops.push(v);
      }
    }

    var num = function (id, fallback) {
      var el = document.getElementById(id);
      var n = el ? parseInt(el.value, 10) : NaN;
      return Number.isInteger(n) ? n : fallback;
    };

    var payload = {
      name: name,
      email: email,
      phone: phoneInput ? phoneInput.value.trim() : "",
      currency: (document.getElementById("currency") || {}).value || "INR",
      tripType: tripType.value,
      transport: (document.getElementById("transport") || {}).value || "flight",
      departure: (document.getElementById("departure") || {}).value || "",
      arrival: (document.getElementById("arrival") || {}).value || "",
      adults: num("adults", 2),
      children: num("children", 0),
      seniors: num("seniors", 0),
      stops: stops
    };

    var submitButton = form.querySelector("button[type=submit]");
    if (submitButton) submitButton.disabled = true;
    setStatus("", "Sending your booking request…");
    try {
      var api = window.HF || {};
      if (typeof api.apiPost !== "function") throw new Error("No backend configured");
      var result = await api.apiPost("/api/bookings", payload);
      var id = result && result.id != null ? result.id : "";
      setStatus("success", "Thanks! Booking request" + (id ? " #" + id : "") + " is saved in our system. A travel designer will confirm your booking and pricing.");
      if (form.dataset) form.dataset.source = "api";
      form.reset();
      toggle();
      if (list) { list.innerHTML = ""; addCity(); }
    } catch (error) {
      if (error && error.status >= 400 && error.status < 500 && error.status !== 404) {
        setStatus("error", error.message || "We could not save your booking. Please check the highlighted details.");
      } else {
        localSave("hf_bookings", payload);
        if (form.dataset) form.dataset.source = "local";
        setStatus("success", "Saved on this device (offline mode). We'll sync it when the server is available.");
      }
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });
})();
