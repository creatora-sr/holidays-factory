// Frontend runtime config.
// 1) Preferred: deploy the Node backend and point the frontend at it.
window.HF_API_BASE = window.HF_API_BASE || ""; // e.g. "https://your-backend.example.com"

// 2) Formspree for form submissions (recommended for static/public site).
window.HF_FORM_ENDPOINT = window.HF_FORM_ENDPOINT || ""; // e.g. "https://formspree.io/f/xxxxxxx"

// 3) Supabase for storing enquiries/subscribers data (optional, works with static site).
window.HF_SUPABASE_URL = window.HF_SUPABASE_URL || "https://snulpkbgujcltzhlxmaf.supabase.co";
window.HF_SUPABASE_ANON_KEY = window.HF_SUPABASE_ANON_KEY || "sb_publishable_2yxaK-wZuR1j_BvrngIY8w_ULzwKrGR";

// 4) Static admin login fallback (used when no Node backend is configured).
// For real security, use the Node backend with .env credentials.
window.HF_ADMIN_EMAIL = window.HF_ADMIN_EMAIL || "holidaysfactory26@gmail.com";
window.HF_ADMIN_PASSWORD = window.HF_ADMIN_PASSWORD || "hodlidays@2026#factory";
