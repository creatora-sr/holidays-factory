// Frontend runtime config.
// 1) Preferred: deploy the Node backend and point the frontend at it.
window.HF_API_BASE = window.HF_API_BASE || ""; // e.g. "https://your-backend.example.com"

// 2) Formspree for form submissions (recommended for static/public site).
window.HF_FORM_ENDPOINT = window.HF_FORM_ENDPOINT || ""; // e.g. "https://formspree.io/f/xxxxxxx"

// 3) Supabase for storing enquiries/subscribers data (optional, works with static site).
window.HF_SUPABASE_URL = window.HF_SUPABASE_URL || "https://snulpkbgujcltzhlxmaf.supabase.co";
window.HF_SUPABASE_ANON_KEY = window.HF_SUPABASE_ANON_KEY || "sb_publishable_2yxaK-wZuR1j_BvrngIY8w_ULzwKrGR";

// 4) Admin login. Real security: use the Node backend (POST /api/admin/login)
//    with ADMIN_USERNAME / ADMIN_PASSWORD in the server-side .env (gitignored).
//    NOTHING secret is committed in client JS. window.HF_ADMIN_EMAIL is only a
//    non-secret UI hint for the email field; a static admin password is NOT shipped.
window.HF_ADMIN_EMAIL = window.HF_ADMIN_EMAIL || "holidaysfactory26@gmail.com";
window.HF_ADMIN_PASSWORD = window.HF_ADMIN_PASSWORD || ""; // intentionally empty; never commit a password
