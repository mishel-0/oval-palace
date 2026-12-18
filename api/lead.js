// Oval Palace lead endpoint (Vercel serverless function).
//
// Purpose: give form leads a server-side copy (CRM / Google Sheet / any
// webhook) instead of relying only on Web3Forms email + browser localStorage.
//
// Setup (Mishel): in Vercel project settings -> Environment Variables, set
//   LEAD_WEBHOOK_URL = https://...   (your CRM/Sheet webhook that accepts
//                                     a JSON POST)
// Until that variable is set this endpoint returns 501 {configured:false}
// and the site's forms fall back to Web3Forms exactly as before. No lead
// is lost either way: the browser tries this endpoint first, then Web3Forms.
//
// Payload forwarded: { name, email, phone, source, page_url, referrer,
// utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid,
// fbclid, extra, received_at }

const MAX = 500;

function clean(value) {
  return typeof value === 'string' ? value.trim().slice(0, MAX) : '';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'method_not_allowed' });
    return;
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};

  // Honeypot: real visitors never fill this hidden field. Pretend success
  // so bots learn nothing, but store nothing.
  if (clean(body.company_website)) {
    res.status(200).json({ ok: true, stored: false });
    return;
  }

  const lead = {
    name: clean(body.name),
    email: clean(body.email),
    phone: clean(body.phone),
    source: clean(body.source) || 'website',
    page_url: clean(body.page_url),
    referrer: clean(body.referrer),
    utm_source: clean(body.utm_source),
    utm_medium: clean(body.utm_medium),
    utm_campaign: clean(body.utm_campaign),
    utm_term: clean(body.utm_term),
    utm_content: clean(body.utm_content),
    gclid: clean(body.gclid),
    fbclid: clean(body.fbclid),
    extra: (body.extra && typeof body.extra === 'object') ? body.extra : {},
    received_at: new Date().toISOString()
  };

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email);
  const phoneDigits = lead.phone.replace(/\D/g, '');
  if (!lead.name || (!emailOk && phoneDigits.length < 7)) {
    res.status(400).json({ ok: false, error: 'invalid_lead' });
    return;
  }

  const webhook = process.env.LEAD_WEBHOOK_URL;
  if (!webhook) {
    // Not configured yet: tell the browser to use the Web3Forms fallback.
    res.status(501).json({ ok: false, configured: false });
    return;
  }

  try {
    const upstream = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(lead)
    });
    if (!upstream.ok) {
      res.status(502).json({ ok: false, error: 'webhook_failed', status: upstream.status });
      return;
    }
    res.status(200).json({ ok: true, stored: true });
  } catch (err) {
    res.status(502).json({ ok: false, error: 'webhook_unreachable' });
  }
};
