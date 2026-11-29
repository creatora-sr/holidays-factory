/* ============================================================
   Holidays Factory — travel services (Flights, Bus, Car, Hotels, ...)
   Adds a home-page grid, a launcher/nav entry on every page and a
   detail dialog with facility photos cropped from IMAGES\.
   ============================================================ */
(function () {
  "use strict";

  const IMG = "assets/images/services/";
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const services = [
    {
      id: "flights",
      title: "Flights",
      icon: "✈️",
      accent: "#2563eb",
      tagline: "Best flights at the best prices",
      summary: "Reach your holiday faster with flights chosen for your route, dates and budget.",
      images: [
        { src: "flight-best.jpg", alt: "Airplane flying above the clouds" },
        { src: "flight-sky.jpg", alt: "Passenger aircraft in flight" },
        { src: "skyline-dubai.jpg", alt: "Dubai skyline after landing" }
      ],
      facilities: [
        "Top airlines at competitive fares",
        "Flexible dates and route options",
        "Baggage and check-in guidance",
        "24/7 help if your plans change"
      ],
      cta: "Plan my flight",
      ctaHref: "contact.html"
    },
    {
      id: "bus",
      title: "Bus Booking",
      icon: "🚌",
      accent: "#16a34a",
      tagline: "Comfortable road trips across India",
      summary: "AC sleeper and Volvo coaches for the hill stations and nearby getaways.",
      images: [
        { src: "bus-highway.jpg", alt: "Volvo bus cruising on a highway" },
        { src: "bus-fleet.jpg", alt: "Fleet of white intercity buses" },
        { src: "bus-fleet-2.jpg", alt: "White intercity buses lined up" },
        { src: "bus-fleet-3.jpg", alt: "Close-up of an intercity bus" }
      ],
      facilities: [
        "AC sleeper and Volvo coaches",
        "Choose your seat while booking",
        "Live trip updates and planned halts",
        "Experienced drivers on every route"
      ],
      cta: "Book a bus",
      ctaHref: "contact.html"
    },
    {
      id: "car",
      title: "Car Rental",
      icon: "🚗",
      accent: "#0891b2",
      tagline: "Safe arrivals, peace of mind",
      summary: "A car waiting at the airport, a friendly meet and greet, and a smooth start to the trip.",
      images: [
        { src: "car-pickup.jpg", alt: "Traveller being greeted at the airport by a chauffeur" },
        { src: "car-terminal.jpg", alt: "Car waiting outside the airport terminal" },
        { src: "car-vip.jpg", alt: "VIP airport pickup with a driver" }
      ],
      facilities: [
        "Airport meet and greet",
        "Chauffeur-driven or self-drive options",
        "Multiple car classes to choose from",
        "Transparent, all-inclusive pricing"
      ],
      cta: "Arrange a pickup",
      ctaHref: "contact.html"
    },
    {
      id: "hotels",
      title: "Hotels",
      icon: "🛏️",
      accent: "#7c3aed",
      tagline: "Stays you will love coming back to",
      summary: "See the rooms, bathrooms, pool and dining before you book — we only pick stays we would stay in ourselves.",
      images: [
        { src: "hotel-room.jpg", alt: "Comfortable hotel bedroom with a chandelier" },
        { src: "hotel-exterior.jpg", alt: "Hotel exterior with palm trees" },
        { src: "hotel-pool.jpg", alt: "Outdoor hotel swimming pool with loungers" },
        { src: "hotel-bath-1.jpg", alt: "Modern hotel bathroom" },
        { src: "hotel-restaurant.jpg", alt: "Hotel restaurant buffet" },
        { src: "resort-lake.jpg", alt: "Lakeside resort at dusk" }
      ],
      facilities: [
        "Handpicked, clean and comfortable rooms",
        "Swimming pool and leisure areas",
        "Multi-cuisine restaurant and room service",
        "Modern bathrooms with premium amenities",
        "24/7 front desk and housekeeping",
        "Close to the sights you came to see"
      ],
      cta: "Find my stay",
      ctaHref: "contact.html"
    },
    {
      id: "multi-city",
      title: "Multi-City Trips",
      icon: "🌍",
      accent: "#0d9488",
      tagline: "One holiday, many cities",
      summary: "Link Singapore, Kuala Lumpur and Dubai — or any mix you like — into one seamless itinerary.",
      images: [
        { src: "city-singapore.jpg", alt: "Singapore skyline at dusk" },
        { src: "city-kl.jpg", alt: "Petronas Twin Towers in Kuala Lumpur" },
        { src: "city-dubai.jpg", alt: "Burj Khalifa in Dubai" }
      ],
      facilities: [
        "Custom routes across countries",
        "Intercity flights and transfers arranged",
        "Curated stays at every stop",
        "Local guides in each city"
      ],
      cta: "Build my route",
      ctaHref: "contact.html"
    },
    {
      id: "packages",
      title: "Travel Packages",
      icon: "🎁",
      accent: "#f59e0b",
      tagline: "Ready-made, never ordinary",
      summary: "Thoughtful itineraries with the boring bits taken care of — just show up and enjoy.",
      images: [
        { src: "resort-night.jpg", alt: "Resort and pool lit up at night" },
        { src: "resort-interior.jpg", alt: "Hotel room with a valley view" },
        { src: "resort-lake.jpg", alt: "Resort swimming pool beside the hotel" }
      ],
      facilities: [
        "Curated day-by-day itineraries",
        "Stays, transfers and sightseeing included",
        "Honest pricing with no surprises",
        "Options for every budget"
      ],
      cta: "See all packages",
      ctaHref: "packages.html"
    },
    {
      id: "offers",
      title: "Special Offers",
      icon: "🏷️",
      accent: "#ef4444",
      tagline: "Deals worth packing for",
      summary: "Seasonal fares, early-bird prices and group offers — the good kind of impulse decision.",
      images: [
        { src: "skyline-dubai.jpg", alt: "Dubai skyline at night" },
        { src: "resort-interior.jpg", alt: "Warm resort interior" },
        { src: "city-singapore.jpg", alt: "Singapore skyline" }
      ],
      facilities: [
        "Seasonal and festive deals",
        "Early-bird discounts",
        "Group and family offers",
        "Flexible cancellation on select trips"
      ],
      cta: "Ask about current offers",
      ctaHref: "contact.html"
    },
    {
      id: "bookings",
      title: "My Bookings",
      icon: "📋",
      accent: "#6366f1",
      tagline: "All your trips in one place",
      summary: "Tickets, vouchers and itineraries together — so the answer is always one click away.",
      images: [
        { src: "skyline-singapore.jpg", alt: "Singapore skyline over Marina Bay" },
        { src: "resort-interior.jpg", alt: "Hotel room with a city view" },
        { src: "car-terminal.jpg", alt: "Airport terminal pickup point" }
      ],
      facilities: [
        "View every trip in one dashboard",
        "Download vouchers and tickets",
        "Request changes to dates or rooms",
        "24/7 support while you travel"
      ],
      cta: "Open my bookings",
      ctaHref: "bookings.html"
    }
  ];

  const byId = Object.fromEntries(services.map((service) => [service.id, service]));

  /* ---------- Build the shared UI ---------- */
  function buildUi() {
    const menu = document.createElement("div");
    menu.className = "service-menu";
    menu.id = "serviceMenu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Travel services");
    menu.hidden = true;
    menu.innerHTML = '<div class="service-menu-head">Choose a service</div><div class="service-menu-grid">' +
      services.map((service) =>
        '<button type="button" class="service-menu-item" role="menuitem" data-service="' + service.id + '" style="--service-accent:' + service.accent + '">' +
          '<span class="service-menu-icon" aria-hidden="true">' + service.icon + '</span>' +
          '<span>' + service.title + '</span>' +
        '</button>'
      ).join("") + "</div>";
    // Mount on <html>, not <body>: the body's page-fade transform would
    // otherwise become the containing block for these fixed elements.
    document.documentElement.appendChild(menu);

    const launcher = document.createElement("button");
    launcher.className = "service-launcher";
    launcher.id = "serviceLauncher";
    launcher.type = "button";
    launcher.setAttribute("aria-haspopup", "true");
    launcher.setAttribute("aria-expanded", "false");
    launcher.setAttribute("aria-controls", "serviceMenu");
    launcher.innerHTML = '<span class="service-launcher-icon" aria-hidden="true">🧭</span><span class="service-launcher-label">Travel services</span>';
    document.documentElement.appendChild(launcher);

    const nav = $("#primaryNav");
    if (nav && !$("#navServices")) {
      const link = document.createElement("button");
      link.className = "nav-service-btn";
      link.id = "navServices";
      link.type = "button";
      link.setAttribute("aria-haspopup", "true");
      link.setAttribute("aria-expanded", "false");
      link.innerHTML = '<span aria-hidden="true">🧭</span> Services';
      nav.appendChild(link);
    }

    const dialog = document.createElement("dialog");
    dialog.className = "service-dialog";
    dialog.id = "serviceDialog";
    dialog.setAttribute("aria-labelledby", "serviceDialogTitle");
    dialog.innerHTML =
      '<div class="service-dialog-inner">' +
        '<button class="dialog-close service-dialog-close" id="serviceDialogClose" type="button" aria-label="Close">&times;</button>' +
        '<div class="service-dialog-head">' +
          '<span class="service-dialog-icon" id="serviceDialogIcon" aria-hidden="true"></span>' +
          '<div>' +
            '<span class="eyebrow" id="serviceDialogTag"></span>' +
            '<h2 id="serviceDialogTitle"></h2>' +
            '<p id="serviceDialogSummary"></p>' +
          '</div>' +
        '</div>' +
        '<h3 class="service-subhead">What you get</h3>' +
        '<ul class="service-facilities" id="serviceDialogList"></ul>' +
        '<h3 class="service-subhead">A closer look</h3>' +
        '<div class="service-gallery" id="serviceDialogGallery"></div>' +
        '<div class="service-dialog-actions">' +
          '<a class="btn btn-primary" id="serviceDialogCta"></a>' +
          '<button class="btn btn-outline" id="serviceDialogAll" type="button">See all services</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(dialog);

    return { menu, launcher, dialog };
  }

  const ui = buildUi();
  let lastTrigger = null;

  function closeMenu() {
    ui.menu.hidden = true;
    ui.launcher.setAttribute("aria-expanded", "false");
    const navButton = $("#navServices");
    if (navButton) navButton.setAttribute("aria-expanded", "false");
  }

  function positionMenu(trigger) {
    const inHeader = Boolean(trigger.closest(".site-header"));
    const narrow = window.matchMedia && window.matchMedia("(max-width: 720px)").matches;
    ui.menu.classList.toggle("menu-sheet", narrow);
    ui.menu.style.top = "";
    ui.menu.style.left = "";
    ui.menu.style.right = "";

    if (narrow) return; // CSS handles the bottom sheet
    const box = ui.menu.getBoundingClientRect();
    const anchor = trigger.getBoundingClientRect();
    const margin = 12;
    if (inHeader) {
      const headerBottom = trigger.closest(".site-header").getBoundingClientRect().bottom;
      const top = headerBottom + margin;
      const left = Math.max(margin, Math.min(anchor.right - box.width, window.innerWidth - box.width - margin));
      ui.menu.style.top = top + "px";
      ui.menu.style.left = left + "px";
    } else {
      const top = Math.max(margin, anchor.top - box.height - margin);
      const left = Math.max(margin, Math.min(anchor.left, window.innerWidth - box.width - margin));
      ui.menu.style.top = top + "px";
      ui.menu.style.left = left + "px";
    }
  }

  function openMenu(trigger) {
    lastTrigger = trigger;
    const alreadyOpen = !ui.menu.hidden;
    if (alreadyOpen) { closeMenu(); return; }
    ui.menu.hidden = false;
    ui.launcher.setAttribute("aria-expanded", "true");
    const navButton = $("#navServices");
    if (navButton) navButton.setAttribute("aria-expanded", "true");
    positionMenu(trigger);
    const first = $(".service-menu-item", ui.menu);
    if (first) first.focus({ preventScroll: true });
  }

  function openService(id, trigger) {
    const service = byId[id];
    if (!service) return;
    closeMenu();
    lastTrigger = trigger || lastTrigger;

    ui.dialog.style.setProperty("--service-accent", service.accent);
    $("#serviceDialogIcon").textContent = service.icon;
    $("#serviceDialogTag").textContent = service.tagline;
    $("#serviceDialogTitle").textContent = service.title;
    $("#serviceDialogSummary").textContent = service.summary;

    const list = $("#serviceDialogList");
    list.innerHTML = service.facilities.map((item) => "<li>" + item + "</li>").join("");

    const gallery = $("#serviceDialogGallery");
    gallery.innerHTML = service.images.map((image) =>
      '<figure class="service-shot"><img src="' + IMG + image.src + '" alt="' + image.alt + '" /></figure>'
    ).join("");
    // Keep the gallery tidy if a photo ever fails to load: hide that tile
    // instead of showing an empty broken-image placeholder.
    $$("img", gallery).forEach((image) => {
      image.addEventListener("error", () => {
        const shot = image.closest(".service-shot");
        if (shot) shot.hidden = true;
      });
    });

    const cta = $("#serviceDialogCta");
    cta.textContent = service.cta + " →";
    cta.href = service.ctaHref;

    if (typeof ui.dialog.showModal === "function") ui.dialog.showModal();
    else ui.dialog.setAttribute("open", "");
    $("#serviceDialogClose").focus({ preventScroll: true });
  }

  function closeDialog() {
    if (typeof ui.dialog.close === "function") ui.dialog.close();
    else ui.dialog.removeAttribute("open");
  }

  /* ---------- Events ---------- */
  ui.launcher.addEventListener("click", () => openMenu(ui.launcher));

  const navButton = $("#navServices");
  if (navButton) navButton.addEventListener("click", () => openMenu(navButton));

  $("#serviceDialogClose").addEventListener("click", closeDialog);
  $("#serviceDialogAll").addEventListener("click", () => {
    closeDialog();
    openMenu(lastTrigger && lastTrigger.isConnected ? lastTrigger : ui.launcher);
  });
  ui.dialog.addEventListener("click", (event) => {
    if (event.target === ui.dialog) closeDialog();
  });

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-service]");
    if (trigger) {
      event.preventDefault();
      openService(trigger.dataset.service, trigger);
      return;
    }
    if (!ui.menu.hidden && !event.target.closest("#serviceMenu") &&
        !event.target.closest("#serviceLauncher") && !event.target.closest("#navServices")) {
      closeMenu();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !ui.menu.hidden) closeMenu();
  });

  window.addEventListener("resize", () => {
    if (!ui.menu.hidden && lastTrigger) positionMenu(lastTrigger);
  });

  // Optional deep link: any page can open a service with ?service=hotels
  const requested = new URLSearchParams(window.location.search).get("service");
  if (requested && byId[requested]) {
    window.addEventListener("load", () => openService(requested, ui.launcher), { once: true });
  }
})();
