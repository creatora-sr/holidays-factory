"""The eight travel services shown on the home page and in every page's menu.

Python owns this catalogue: it is exposed through /api/services, injected into
each page as window.HF_PY_SERVICES, and can regenerate the home-page grid with
generate_static.py. The photo files live in assets/images/services/.
"""
from __future__ import annotations

from dataclasses import dataclass, field, asdict
from html import escape

IMAGE_BASE = "assets/images/services/"


@dataclass(frozen=True)
class Photo:
    file: str
    alt: str

    @property
    def src(self) -> str:
        return IMAGE_BASE + self.file


@dataclass(frozen=True)
class Service:
    id: str
    title: str
    icon: str
    accent: str
    tagline: str
    summary: str
    card_description: str
    images: tuple[Photo, ...]
    facilities: tuple[str, ...]
    cta: str
    cta_href: str

    def to_dict(self) -> dict:
        data = asdict(self)
        data["images"] = [
            {"src": photo.src, "alt": photo.alt} for photo in self.images
        ]
        return data


SERVICES: tuple[Service, ...] = (
    Service(
        "flights", "Flights", "✈️", "#2563eb",
        "Best flights at the best prices",
        "Reach your holiday faster with flights chosen for your route, dates and budget.",
        "Top airlines at prices worth boarding for.",
        (
            Photo("flight-best.jpg", "Airplane flying above the clouds"),
            Photo("flight-sky.jpg", "Passenger aircraft in flight"),
            Photo("skyline-dubai.jpg", "Dubai skyline after landing"),
        ),
        ("Top airlines at competitive fares", "Flexible dates and route options",
         "Baggage and check-in guidance", "24/7 help if your plans change"),
        "Plan my flight", "contact.html",
    ),
    Service(
        "bus", "Bus Booking", "🚌", "#16a34a",
        "Comfortable road trips across India",
        "AC sleeper and Volvo coaches for the hill stations and nearby getaways.",
        "AC sleeper and Volvo coaches across India.",
        (
            Photo("bus-highway.jpg", "Volvo bus cruising on a highway"),
            Photo("bus-fleet.jpg", "Fleet of white intercity buses"),
            Photo("bus-fleet-2.jpg", "White intercity buses lined up"),
            Photo("bus-fleet-3.jpg", "Close-up of an intercity bus"),
        ),
        ("AC sleeper and Volvo coaches", "Choose your seat while booking",
         "Live trip updates and planned halts", "Experienced drivers on every route"),
        "Book a bus", "contact.html",
    ),
    Service(
        "car", "Car Rental", "🚗", "#0891b2",
        "Safe arrivals, peace of mind",
        "A car waiting at the airport, a friendly meet and greet, and a smooth start to the trip.",
        "A car and a friendly face waiting at arrivals.",
        (
            Photo("car-pickup.jpg", "Traveller being greeted at the airport by a chauffeur"),
            Photo("car-terminal.jpg", "Car waiting outside the airport terminal"),
            Photo("car-vip.jpg", "VIP airport pickup with a driver"),
        ),
        ("Airport meet and greet", "Chauffeur-driven or self-drive options",
         "Multiple car classes to choose from", "Transparent, all-inclusive pricing"),
        "Arrange a pickup", "contact.html",
    ),
    Service(
        "hotels", "Hotels", "🛏️", "#7c3aed",
        "Stays you will love coming back to",
        "See the rooms, bathrooms, pool and dining before you book — we only pick stays we would stay in ourselves.",
        "Rooms, pools and dining — see before you book.",
        (
            Photo("hotel-room.jpg", "Comfortable hotel bedroom with a chandelier"),
            Photo("hotel-exterior.jpg", "Hotel exterior with palm trees"),
            Photo("hotel-pool.jpg", "Outdoor hotel swimming pool with loungers"),
            Photo("hotel-bath-1.jpg", "Modern hotel bathroom"),
            Photo("hotel-restaurant.jpg", "Hotel restaurant buffet"),
            Photo("resort-lake.jpg", "Lakeside resort at dusk"),
        ),
        ("Handpicked, clean and comfortable rooms", "Swimming pool and leisure areas",
         "Multi-cuisine restaurant and room service", "Modern bathrooms with premium amenities",
         "24/7 front desk and housekeeping", "Close to the sights you came to see"),
        "Find my stay", "contact.html",
    ),
    Service(
        "multi-city", "Multi-City Trips", "🌍", "#0d9488",
        "One holiday, many cities",
        "Link Singapore, Kuala Lumpur and Dubai — or any mix you like — into one seamless itinerary.",
        "Many cities, one beautifully planned holiday.",
        (
            Photo("city-singapore.jpg", "Singapore skyline at dusk"),
            Photo("city-kl.jpg", "Petronas Twin Towers in Kuala Lumpur"),
            Photo("city-dubai.jpg", "Burj Khalifa in Dubai"),
        ),
        ("Custom routes across countries", "Intercity flights and transfers arranged",
         "Curated stays at every stop", "Local guides in each city"),
        "Build my route", "contact.html",
    ),
    Service(
        "packages", "Travel Packages", "🎁", "#f59e0b",
        "Ready-made, never ordinary",
        "Thoughtful itineraries with the boring bits taken care of — just show up and enjoy.",
        "Ready-made itineraries, never ordinary.",
        (
            Photo("resort-night.jpg", "Resort and pool lit up at night"),
            Photo("resort-interior.jpg", "Hotel room with a valley view"),
            Photo("resort-lake.jpg", "Resort swimming pool beside the hotel"),
        ),
        ("Curated day-by-day itineraries", "Stays, transfers and sightseeing included",
         "Honest pricing with no surprises", "Options for every budget"),
        "See all packages", "packages.html",
    ),
    Service(
        "offers", "Special Offers", "🏷️", "#ef4444",
        "Deals worth packing for",
        "Seasonal fares, early-bird prices and group offers — the good kind of impulse decision.",
        "Seasonal deals and early-bird prices.",
        (
            Photo("skyline-dubai.jpg", "Dubai skyline at night"),
            Photo("resort-interior.jpg", "Warm resort interior"),
            Photo("city-singapore.jpg", "Singapore skyline"),
        ),
        ("Seasonal and festive deals", "Early-bird discounts",
         "Group and family offers", "Flexible cancellation on select trips"),
        "Ask about current offers", "contact.html",
    ),
    Service(
        "bookings", "My Bookings", "📋", "#6366f1",
        "All your trips in one place",
        "Tickets, vouchers and itineraries together — so the answer is always one click away.",
        "Tickets and vouchers in one handy place.",
        (
            Photo("skyline-singapore.jpg", "Singapore skyline over Marina Bay"),
            Photo("resort-interior.jpg", "Hotel room with a city view"),
            Photo("car-terminal.jpg", "Airport terminal pickup point"),
        ),
        ("View every trip in one dashboard", "Download vouchers and tickets",
         "Request changes to dates or rooms", "24/7 support while you travel"),
        "Open my bookings", "bookings.html",
    ),
)


def by_id(service_id: str) -> Service | None:
    """Return a service by its id, or None when the id is unknown."""
    return next((item for item in SERVICES if item.id == service_id), None)


def to_json_payload() -> list[dict]:
    """Payload for /api/services and window.HF_PY_SERVICES."""
    return [service.to_dict() for service in SERVICES]


def menu_html() -> str:
    """The small service menu injected into every page header."""
    items = "".join(
        '<button type="button" class="service-menu-item" role="menuitem" '
        f'data-service="{escape(service.id)}" style="--service-accent:{escape(service.accent)}">'
        f'<span class="service-menu-icon" aria-hidden="true">{escape(service.icon)}</span>'
        f'<span>{escape(service.title)}</span></button>'
        for service in SERVICES
    )
    return f'<div class="service-menu-head">Choose a service</div><div class="service-menu-grid">{items}</div>'


def card_html(service: Service) -> str:
    """One home-page service card, generated from Python data."""
    photo = service.images[0]
    return (
        f'<button class="service-card" type="button" data-service="{escape(service.id)}" '
        f'style="--service-accent:{escape(service.accent)}">'
        f'<span class="service-thumb"><img src="{escape(photo.src)}" alt="{escape(photo.alt)}" loading="lazy" /></span>'
        f'<span class="service-icon" aria-hidden="true">{escape(service.icon)}</span>'
        f'<span class="service-name">{escape(service.title)}</span>'
        f'<span class="service-desc">{escape(service.card_description)}</span>'
        f'<span class="service-more">View facilities &rarr;</span>'
        f'</button>'
    )


def section_html() -> str:
    """The whole home-page 'Travel services' section, generated by Python."""
    cards = "".join(card_html(service) for service in SERVICES)
    return (
        '<!-- Travel services -->\n'
        '<section class="section section-services" id="services" aria-labelledby="servicesHeading">\n'
        '  <div class="container">\n'
        '    <div class="section-head">\n'
        '      <span class="eyebrow">Everything for the journey</span>\n'
        '      <h2 id="servicesHeading">Travel services, all in one place</h2>\n'
        '      <p>Flights, stays, transfers and more. Tap any card to see what is included and the photos behind it.</p>\n'
        '    </div>\n'
        f'    <div class="services-grid">\n{cards}\n    </div>\n'
        '  </div>\n'
        '</section>\n'
    )
