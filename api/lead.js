// Fast lead funnel endpoint (Vercel serverless). No UI dependency.
// Flow: validate -> normalize -> score/route -> webhook (Sheet/CRM) ->
// return a prefilled WhatsApp deep link to Mishel for instant follow-up.
// Env: LEAD_WEBHOOK_URL (optional but recommended; Sheet/CRM JSON POST).
// Without it we return the site's legacy fallback status so the existing
// browser form still runs Web3Forms/WhatsApp-draft exactly as before.
const crypto = require("crypto");

const SITE = "ovalpalaceresort.com";
const PREFIX = "OV";
const FALLBACK_STATUS = 501;
const WHATSAPP = "916238598102"; // Mishel — lead generation number
const MAX_BODY = 16384;
const WEBHOOK_TIMEOUT_MS = 2500;
const FIELDS = ["name","phone","email","project","interest","message",
  "page_path","page_url","utm_source","utm_medium","utm_campaign",
  "utm_term","utm_content","gclid","fbclid","referrer","source"];
const hits = new Map(); // best-effort per-instance rate limit

const clean = (v, max = 300) =>
  typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";

function normalizePhone(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10) d = "91" + d; // Indian mobile without country code
  return d.length >= 7 && d.length <= 15 ? d : "";
}

function scoreLead(lead) {
  let s = 30; // valid name + phone
  if (lead.email) s += 10;
  if (lead.project) s += 15;
  if (lead.message.length >= 20) s += 15;
  else if (lead.message) s += 5;
  if (lead.gclid || lead.fbclid || lead.utm_campaign) s += 10;
  if (/greens|villa|oval|investment|partner|site.?visit|price/i.test(
      lead.project + " " + lead.page_path + " " + lead.message)) s += 20;
  return Math.min(s, 100);
}

function rateLimited(req) {
  const ip = clean((req.headers && (req.headers["x-forwarded-for"] || "")) , 80)
    .split(",")[0] || "unknown";
  const now = Date.now(), win = (hits.get(ip) || []).filter(t => now - t < 60000);
  win.push(now); hits.set(ip, win);
  if (hits.size > 5000) hits.clear();
  return win.length > 10;
}

module.exports = async function handler(req, res) {
  const t0 = Date.now();
  res.setHeader("Cache-Control", "no-store");
  const done = (status, body) => {
    res.setHeader("X-Lead-Ms", String(Date.now() - t0));
    res.status(status).json(body);
  };
  if (req.method === "GET" && /[?&]health=1\b/.test(req.url || "")) {
    return done(200, { ok: true, site: SITE,
      webhook_configured: Boolean(process.env.LEAD_WEBHOOK_URL) });
  }
  if (req.method !== "POST")
    return done(405, { ok: false, error: "method_not_allowed" });
  if (Number(req.headers && req.headers["content-length"] || 0) > MAX_BODY)
    return done(413, { ok: false, error: "payload_too_large" });
  if (rateLimited(req))
    return done(429, { ok: false, error: "rate_limited" });

  let body = req.body;
  if (typeof body === "string") {
    if (body.length > MAX_BODY) return done(413, { ok: false, error: "payload_too_large" });
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  body = body && typeof body === "object" ? body : {};
  if (clean(body.company_website, 200)) // honeypot: pretend success
    return done(200, { ok: true, stored: false });

  const lead = {};
  for (const f of FIELDS) lead[f] = clean(body[f], f === "message" ? 2000 : 300);
  lead.project = lead.project || lead.interest;
  lead.page_path = lead.page_path || lead.page_url;
  lead.phone = normalizePhone(lead.phone);
  if (!lead.name || !lead.phone)
    return done(400, { ok: false, error: "name_and_valid_phone_required" });
  if (lead.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email))
    return done(400, { ok: false, error: "invalid_email" });

  const extra = {};
  if (body.extra && typeof body.extra === "object")
    for (const [k, v] of Object.entries(body.extra).slice(0, 20))
      if (["string","number","boolean"].includes(typeof v))
        extra[clean(k, 60)] = clean(String(v), 300);

  const now = new Date();
  lead.lead_id = PREFIX + "-" + now.toISOString().slice(2,10).replace(/-/g,"") +
    "-" + crypto.randomBytes(3).toString("hex").toUpperCase();
  lead.dedupe_key = crypto.createHash("sha256")
    .update(lead.phone + "|" + lead.project.toLowerCase() + "|" +
      now.toISOString().slice(0,10)).digest("hex").slice(0, 24);
  lead.score = scoreLead(lead);
  lead.priority = lead.score >= 70 ? "hot" : lead.score >= 45 ? "warm" : "cold";
  lead.source = SITE;
  lead.submitted_at = now.toISOString();
  lead.extra = extra;

  const text = "Hi, I'm " + lead.name + ". I'm interested in " +
    (lead.project || SITE) + ". Ref: " + lead.lead_id +
    (lead.page_path ? " (" + lead.page_path + ")" : "");
  const whatsapp_url = "https://wa.me/" + WHATSAPP + "?text=" +
    encodeURIComponent(text);
  const out = { ok: true, lead_id: lead.lead_id, priority: lead.priority,
    score: lead.score, whatsapp_url };

  const url = process.env.LEAD_WEBHOOK_URL;
  if (!url) // legacy fallback: browser runs Web3Forms/WhatsApp draft
    return done(FALLBACK_STATUS, { ...out, ok: false, stored: false,
      configured: false, error: "lead_webhook_not_configured" });

  try {
    const r = await fetch(url, { method: "POST",
      headers: { "Content-Type": "application/json", "X-Lead-Id": lead.lead_id },
      body: JSON.stringify(lead),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS) });
    if (!r.ok) throw new Error("webhook_" + r.status);
    return done(200, { ...out, stored: true });
  } catch {
    // Non-2xx keeps the browser fallback alive; whatsapp_url still routes
    // the visitor straight to Mishel so the lead is never blocked.
    return done(502, { ...out, ok: false, stored: false,
      error: "lead_webhook_failed" });
  }
};
