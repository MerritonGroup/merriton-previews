// The "send request" form on a paid customer's site: emails the request to that business.
import * as S from "../lib/site.mjs";
import { clean } from "../lib/crm.mjs";
import { e } from "../lib/render.mjs";
import { addRequest } from "../lib/client-crm.mjs";

export default async (req) => {
  const slug = new URL(req.url).searchParams.get("s") || "", site = await S.getSite(slug);
  if (req.method !== "POST" || !site?.paid) return new Response("Not found", { status: 404 });
  const f = await req.formData().catch(() => null), done = new Response(null, { status: 303, headers: { location: `/site/${slug}/thanks/` } });
  if (!f || f.get("company")) return done; // honeypot
  const v = (k, n) => clean(f.get(k), n), name = v("name", 80), phone = v("phone", 40);
  try {
    if (!name || !phone) throw new Error("name or phone missing");
    const saved = await addRequest(slug, site, { name, phone, service: v("type", 80), details: v("message", 3000) }); // does nothing unless they have the CRM
    const mail = S.sendMail({ to: site.leadsEmail, subject: `Website request from ${name.replace(/\s+/g, " ")}`, text: `Someone sent a request on the ${site.lead.name} website.\n\nName: ${name}\nPhone: ${phone}\nNeeds: ${v("type", 80) || "-"}\n\n${v("message", 3000) || "(no details)"}\n\nCall them back at ${phone}. Replies to this email go to Merriton, not to the customer.${saved ? `\n\nIt's in your CRM too: ${S.SITE}/crm/${slug}/` : ""}` });
    // With the request safe in their CRM, a failed email must not tell the customer it didn't send.
    await (saved ? mail.catch((err) => console.error("site-form email failed", slug, err.message)) : mail);
    return done;
  } catch (err) {
    console.error("site-form failed", slug, err.message);
    return new Response(`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Not sent</title><body style="font-family:system-ui;max-width:480px;margin:15vh auto;padding:0 20px"><h1>That didn't send.</h1><p>Please call ${e(site.lead.name)} at <a href="tel:${e(site.lead.phone)}">${e(site.lead.phone)}</a>.</p></body>`, { status: 500, headers: { "content-type": "text/html; charset=utf-8" } });
  }
};
export const config = { path: "/api/site-form", rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] } };
