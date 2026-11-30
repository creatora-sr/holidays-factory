# Supabase Connection Proof

Date: 2026-11-30

## What was tested
- Submitted a test enquiry from the live contact form (`https://creatora-sr.github.io/holidays-factory/contact.html`).
- Verified the record in Supabase via REST API.
- Verified the same record appears in the live Admin Panel connected to Supabase.

## Form submission result
The live contact form showed:

> Thanks! Enquiry #1 is saved in our system. A travel designer will contact you within 24 hours.

## Supabase REST verification
Request:

```bash
curl "https://snulpkbgujcltzhlxmaf.supabase.co/rest/v1/enquiries?select=*&order=id.desc&limit=5" \
  -H "apikey: sb_publishable_2yxaK-wZuR1j_BvrngIY8w_ULzwKrGR" \
  -H "Authorization: Bearer sb_publishable_2yxaK-wZuR1j_BvrngIY8w_ULzwKrGR"
```

Response:

```json
[
  {
    "id": 1,
    "name": "Supabase Test",
    "email": "test.demo@holidaysfactory.in",
    "phone": "+91 93183 86781",
    "destination": "Singapore",
    "month": "December",
    "travelers": 2,
    "message": "This is a Supabase connection test enquiry from admin verification.",
    "created_at": "2026-11-30T04:02:39.627003+00:00"
  }
]
```

## Admin panel verification
- Admin URL: https://creatora-sr.github.io/holidays-factory/admin.html
- Data source shown: **Supabase**
- Dashboard showed **1 Enquiries**, **0 Subscribers**
- Enquiry row visible: `#1 Supabase Test / test.demo@holidaysfactory.in / +91 93183 86781 / Singapore / 2 / This is a Supabase connection test enquiry from admin verification.`

Screenshot: `evidence/supabase-admin-proof.jpeg`
