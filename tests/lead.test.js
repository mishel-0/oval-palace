// Run: node tests/lead.test.js
const assert = require("assert");
const handler = require("../api/lead.js");
function mock(body, method = "POST", url = "/api/lead") {
  const res = { headers: {}, code: 0, body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; } };
  return handler({ method, url, body, headers: {} }, res).then(() => res);
}
(async () => {
  delete process.env.LEAD_WEBHOOK_URL;
  let r = await mock({ name: "Test", phone: "62385 98102",
    project: "Greens Villa", message: "Site visit this weekend please",
    page_path: "/projects/greens-villa/", utm_source: "google" });
  assert(r.code === 503 || r.code === 501, "fallback status");
  assert(r.body.whatsapp_url.startsWith("https://wa.me/916238598102?text="));
  assert(r.body.priority === "hot" && r.body.lead_id);
  r = await mock({ name: "Bot", phone: "9999999999", company_website: "x" });
  assert(r.code === 200 && r.body.stored === false, "honeypot");
  r = await mock({ name: "", phone: "123" });
  assert(r.code === 400, "validation");
  r = await mock({}, "GET", "/api/lead?health=1");
  assert(r.code === 200 && r.body.webhook_configured === false, "health");
  // Webhook success path
  process.env.LEAD_WEBHOOK_URL = "https://example.invalid/hook";
  let sent = null;
  global.fetch = async (u, o) => { sent = JSON.parse(o.body);
    return { ok: true, status: 200 }; };
  r = await mock({ name: "Asha", phone: "+91 98765 43210", email: "a@b.com" });
  assert(r.code === 200 && r.body.stored === true, "stored");
  assert(sent.phone === "919876543210" && sent.dedupe_key && sent.score > 0);
  // Webhook failure keeps fallback + WhatsApp route
  global.fetch = async () => ({ ok: false, status: 500 });
  r = await mock({ name: "Asha", phone: "9876543210" });
  assert(r.code === 502 && r.body.whatsapp_url, "webhook fail fallback");
  console.log("lead funnel tests: PASS");
})().catch(e => { console.error(e); process.exit(1); });
