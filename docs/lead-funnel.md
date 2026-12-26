# Lead funnel (backend)

`POST /api/lead` — validate → normalize phone (IN 10-digit → +91) →
score (hot ≥70 / warm ≥45 / cold) → forward to `LEAD_WEBHOOK_URL`
(Google Sheet/CRM, 2.5s timeout) → return prefilled WhatsApp deep link
to Mishel (+91 62385 98102) with lead ref, so follow-up is one tap.

Payload to webhook: name, phone (normalized), email, project, message,
page_path, utm_*, gclid, fbclid, referrer, source, lead_id, dedupe_key
(phone+project+day hash — drop same-day duplicates in the Sheet/CRM),
score, priority, submitted_at, extra.

Safety: honeypot, 16KB body cap, per-IP rate limit (10/min/instance),
no-store, webhook failure returns 502 + whatsapp_url so the existing
browser fallback (Web3Forms/WhatsApp draft) still runs — no lead blocked.
Without `LEAD_WEBHOOK_URL`, legacy fallback status is returned unchanged.

Health: `GET /api/lead?health=1` → `{ok, site, webhook_configured}`.
Tests: `node tests/lead.test.js`.

To go fully live: set `LEAD_WEBHOOK_URL` in Vercel (both projects) to the
Sheet/CRM webhook, redeploy, submit one test lead per site, confirm row +
alert. Reply to hot leads on WhatsApp within 5 minutes.
