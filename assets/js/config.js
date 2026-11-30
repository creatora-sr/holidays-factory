// Frontend runtime config.
// 1) Preferred: deploy the Node backend and point the frontend at it.
window.HF_API_BASE = window.HF_API_BASE || ""; // e.g. "https://your-backend.example.com"

// 2) Formspree for form submissions (recommended for static/public site).
window.HF_FORM_ENDPOINT = window.HF_FORM_ENDPOINT || ""; // e.g. "https://formspree.io/f/xxxxxxx"

// 3) Firebase / Firestore for storing enquiries/subscribers/bookings (holidays-factory Firebase backend).
//    Firebase web apiKey is NOT secret; security is via Firestore rules (firebase/firestore.rules).
//    Firebase Auth admin login uses these too. NOTHING secret is committed.
window.HF_FIREBASE_PROJECT_ID = window.HF_FIREBASE_PROJECT_ID || "holidays-factory";
window.HF_FIREBASE_API_KEY = window.HF_FIREBASE_API_KEY || "AIzaSyCqf4wPkodySP32mlIuB50M3tXs6q15UmQ";
window.HF_FIREBASE_AUTH_DOMAIN = window.HF_FIREBASE_AUTH_DOMAIN || "holidays-factory.firebaseapp.com";

// 4) Admin login. Real security: use the Node backend (POST /api/admin/login)
//    with ADMIN_USERNAME / ADMIN_PASSWORD in the server-side .env (gitignored).
//    NOTHING secret is committed in client JS. window.HF_ADMIN_EMAIL is only a
//    non-secret UI hint for the email field; a static admin password is NOT shipped.
window.HF_ADMIN_EMAIL = window.HF_ADMIN_EMAIL || "holidaysfactory26@gmail.com";
window.HF_ADMIN_PASSWORD = window.HF_ADMIN_PASSWORD || ""; // intentionally empty; never commit a password
