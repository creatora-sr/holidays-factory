// Frontend runtime config.
// 1) Preferred: deploy the Node backend and point the frontend at it.
window.HF_API_BASE = window.HF_API_BASE || ""; // e.g. "https://your-backend.example.com"

// 2) Optional static-host fallback: Formspree/Getform-style endpoint that accepts JSON POST.
// Use this only when you do not have the Node backend deployed. Admin dashboard will not work.
window.HF_FORM_ENDPOINT = window.HF_FORM_ENDPOINT || ""; // e.g. "https://formspree.io/f/xxxxxxx"
