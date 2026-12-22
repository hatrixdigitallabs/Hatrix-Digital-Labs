// Handles POST /api/enquiry from the demo form and emails it to the team.
// Every other URL is served straight from the static files.
//
// ENQUIRY_TO (a Worker secret) is the inbox that receives enquiries. It must be
// a verified destination address in Cloudflare Email Routing.

const FROM = { email: "website@hatrixdigitallabs.com", name: "Hatrix website" };
const MAX_BYTES = 20_000;
const EMAIL_RE = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/;
const PRODUCTS = ["Clinic Desk", "Rent Car Desk", "EasyPOS", "Explore Sri Lanka", "NextPOS", "SaloonMate", "Custom software"];

const reply = (status, body) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

// One line, no control characters: safe to use in a subject.
const line = (v, max) =>
  (typeof v === "string" ? v : "").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim().slice(0, max);

async function handleEnquiry(request, env) {
  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
  }
  // Only accept the form on our own pages.
  if (request.headers.get("Origin") !== new URL(request.url).origin) return reply(403, { error: "forbidden" });
  if (!(request.headers.get("Content-Type") || "").startsWith("application/json")) return reply(415, { error: "invalid" });

  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (!(await env.ENQUIRY_LIMIT.limit({ key: ip })).success) return reply(429, { error: "rate_limited" });

  let data;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BYTES) return reply(413, { error: "too_large" });
    data = JSON.parse(raw);
  } catch {
    return reply(400, { error: "invalid" });
  }
  if (!data || typeof data !== "object") return reply(400, { error: "invalid" });

  // Hidden field that people never see. Bots fill it in: pretend it worked.
  if (line(data.website, 10)) return reply(200, { ok: true });

  const name = line(data.name, 100);
  const email = line(data.email, 200);
  const company = line(data.company, 150);
  const phone = line(data.phone, 40);
  const message = (typeof data.message === "string" ? data.message : "").trim().slice(0, 5000);
  const product = PRODUCTS.includes(data.product) ? data.product : "Not specified";
  if (name.length < 2 || !EMAIL_RE.test(email)) return reply(400, { error: "invalid" });

  if (!env.ENQUIRY_TO) {
    console.error("ENQUIRY_TO is not set, so the enquiry could not be sent");
    return reply(503, { error: "unavailable" });
  }

  try {
    await env.EMAIL.send({
      to: env.ENQUIRY_TO,
      from: FROM,
      replyTo: email,
      subject: `Demo request: ${product} (${name})`,
      text: [
        `Product:  ${product}`,
        `Name:     ${name}`,
        `Business: ${company || "-"}`,
        `Email:    ${email}`,
        `Phone:    ${phone || "-"}`,
        "",
        "Message:",
        message || "-",
        "",
        "Reply to this email to answer the customer directly.",
      ].join("\n"),
    });
  } catch (err) {
    console.error("Enquiry email failed", err.code, err.message);
    return reply(502, { error: "unavailable" });
  }
  return reply(200, { ok: true });
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname === "/api/enquiry") return handleEnquiry(request, env);
    return new Response("Not found", { status: 404 });
  },
};
