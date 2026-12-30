// Visits, button taps and "Claim this site" requests from demos sent to owners (see lib/claim.mjs). Saved on the CRM lead.
// Two visits or one tap marks the lead warm. No IP address or device details are stored.
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import * as S from "../lib/site.mjs";
import { record } from "../lib/claim.mjs";

const json = (d, s = 200) => Response.json(d, { status: s, headers: { "cache-control": "no-store" } });
const BOT = /bot|crawl|spider|preview|scan|headless|curl|wget|python|monitor|facebookexternalhit|barracuda|proofpoint|mimecast/i;

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Not found." }, 404);
  let b;
  try { b = Object(JSON.parse((await req.text()).slice(0, 2000))); } catch { return json({ error: "Not valid." }, 400); }
  const slug = String(b.s || ""), t = b.t, id = String(b.id || "").replace(/[^a-z0-9]/g, "").slice(0, 40);
  if (!["view", "click", "claim"].includes(t) || !id) return json({ error: "Not valid." }, 400);
  if (BOT.test(req.headers.get("user-agent") || "bot") || b.company) return json({ ok: true });
  const name = C.clean(b.name, 80).replace(/\s+/g, " "), contact = C.clean(b.contact, 120).replace(/\s+/g, " ");
  if (t === "claim" && (!name || !(/^\S+@\S+\.\S+$/.test(contact) || contact.replace(/\D/g, "").length >= 10))) return json({ error: "Please add your name and a full phone number or email." }, 400);
  const site = await S.getSite(slug);
  if (!site?.lead?.claim || site.paid) return json({ error: "Not found." }, 404);

  let saved = false, full = false;
  try {
    const { out } = await C.mutate(getStore({ name: "crm", consistency: "strong" }), (leads) => {
      const l = leads.find((x) => x.demo === slug);
      return l ? record(l, { t, id, name, contact }) : { __skip: true, none: true };
    });
    saved = !out.none; full = !!out.full;
  } catch (e) { console.error("demo-signal save failed", slug, t, e.message); }
  if (t !== "claim") return json({ ok: true });
  if (full) return json({ error: "We already have your request. Please call or text 587-366-0999." }, 429);
  try {
    await S.tellOffice(`Demo claimed: ${site.lead.name}, ${site.lead.city}`, `Someone claimed their demo site. Answer today.\n\nBusiness: ${site.lead.name}\nName: ${name}\nPhone or email: ${contact}\nDemo: ${S.SITE}/${slug}/\nOrder link: ${S.SITE}/buy/?site=${slug}\nSaved in the CRM: ${saved ? "yes" : "NO, add it by hand"}`,
      /^[^\s,;<>]+@[^\s,;<>]+\.[^\s,;<>]+$/.test(contact) ? contact : undefined);
  } catch (e) {
    console.error("demo-signal email failed", slug, e.message);
    if (!saved) return json({ error: "That didn't send. Please call or text 587-366-0999." }, 500);
  }
  return json({ ok: true });
};
export const config = { path: "/api/demo-signal", rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] } };
