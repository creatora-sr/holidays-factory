// Frontend runtime config.
// 1) Preferred: deploy the Node backend and point the frontend at it.
window.HF_API_BASE = window.HF_API_BASE || ""; // e.g. "https://your-backend.example.com"

// 2) Formspree for form submissions (recommended for static/public site).
window.HF_FORM_ENDPOINT = window.HF_FORM_ENDPOINT || ""; // e.g. "https://formspree.io/f/xxxxxxx"

// 3) Supabase for storing enquiries/subscribers data (optional, works with static site).
window.HF_SUPABASE_URL = window.HF_SUPABASE_URL || ""; // e.g. "https://xyzcompany.supabase.co"
window.HF_SUPABASE_ANON_KEY = window.HF_SUPABASE_ANON_KEY || ""; // public anon key only
