// Public "free preview" form (home page and trade pages): makes the preview, sends the owner straight to it, and emails both sides.
// Env vars: GMAIL_USER, GMAIL_APP_PASSWORD.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import * as R from "../lib/render.mjs";
import * as S from "../lib/site.mjs";
import * as M from "../lib/marketing.mjs";

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const go = (q) => new Response(null, { status: 303, headers: { location: `/preview/?${q}`, "cache-control": "no-store" } });

/** Find the demo address: reuse this business's own demo if there is one, never another business's. */
async function pickSlug(r, leads) {
  const digits = C.digits(r.phone), own = leads.find((l) => l.demo && C.digits(l.phone) === digits);
  if (own && await S.isLive(own.demo)) return { slug: own.demo, live: true };
  return { slug: await S.freeSlug(r.business, r.town, r.phone, leads), live: false };
}

async function addToCrm(r) {
  await C.mutate(getStore({ name: "crm", consistency: "strong" }), (leads) => {
    let l = leads.find((x) => C.digits(x.phone) === C.digits(r.phone));
    if (!l) {
      // Stage "Demo sent" keeps it out of the weekly rep split: this owner came to us.
      C.upsert(leads, [{ id: r.slug, name: r.business, city: r.town, phone: r.phone, trade: r.trade, slug: r.slug, source: "website", stage: "Demo sent", info: r.services ? `Services: ${r.services}` : "" }]);
      l = leads.find((x) => C.digits(x.phone) === C.digits(r.phone));
    }
    if (!l) return;
    if (["New", "Contacted", "Call back", "Lost"].includes(l.stage)) l.stage = "Demo sent";
    l.demo = r.slug; l.ownerName = r.name; l.ownerEmail = r.email; l.updated = r.at;
    l.history.unshift({ at: r.at, by: "website", type: "note", note: `Owner asked for a free preview on the website. Came from: ${M.tag(l, r.from, r.at).src}, ${l.mkt.page || "home"} page` });
    r.rep = l.rep || ""; r.leadId = l.id;
  });
}

export default async (req, context) => {
  if (req.method !== "POST") return go("e=fields");
  let f;
  try { f = await req.formData(); } catch { return go("e=fields"); }
  if (f.get("website_url")) return go("s=thanks"); // honeypot
  // Filled in by the page's script when a person starts typing. Simple bots post without it, or instantly.
  const t = Number(f.get("started")), age = Date.now() - t;
  if (!t || age < 3000 || age > 864e5) return go("e=busy");
  const r = {
    business: clean(f.get("business"), 80), name: clean(f.get("name"), 60), email: clean(f.get("email"), 120).toLowerCase(),
    phone: clean(f.get("phone"), 30), town: clean(f.get("town"), 40), trade: clean(f.get("trade"), 40), services: clean(f.get("services"), 300),
    from: clean(f.get("from"), 40), at: new Date().toISOString(),
  };
  const linky = /https?:|www\.|\/\//i;
  if (r.business.length < 2 || !r.name || r.town.length < 2 || C.digits(r.phone).length !== 10 || !/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(r.email)
    || [r.business, r.name, r.town, r.services].some((x) => linky.test(x))) return go("e=fields");

  try {
    const who = [context?.ip, r.email], lim = await S.counts({}, who);
    if (!lim.canRequest) return go("e=busy");
    const { leads } = await C.load(getStore({ name: "crm", consistency: "strong" }));
    const { slug, live } = await pickSlug(r, leads);
    r.slug = slug;
    const key = `${slug}/${crypto.randomBytes(9).toString("hex")}`, st = S.previews();
    await st.setJSON(key, r); // saved before anything that can fail
    // Asked again? Only the newest request gets follow-ups.
    let mine = false;
    for (const k of await S.recordsFor(slug)) { const old = k !== key && await st.get(k, { type: "json" }); if (old && old.email === r.email) mine = true, await st.setJSON(k, { ...old, followups: 9 }); }
    if (!live) await S.createSite(r, leads);
    else await S.editSite(slug, async (site) => { // asked again with corrections: redraw it, but only for the same person
      if (!site || site.paid || !mine) return null;
      return { ...site, lead: { ...R.newLead(r), layout: site.lead.layout, headline: site.lead.headline, hero: site.lead.hero } };
    });
    await S.counts({ requests: 1 }, who);

    // The owner doesn't wait for any of this. The daily run sends the ready email if it fails here.
    const after = async () => {
      await addToCrm(r).catch((e) => console.error("crm add failed", e));
      await M.inquiry({ ...r, subject: "Free website preview", text: `${r.trade || "Business"} in ${r.town}. Services: ${r.services || "not given"}. Their preview was made and emailed on the spot.` });
      const jobs = [S.markReady(key), S.tellOffice(`Preview request: ${r.business}, ${r.town}`,
        `${live ? "They already had a demo" : "Their preview was made on the spot"}, and they were sent straight to it. The link was emailed to them too.\n\nBusiness: ${r.business}\nName: ${r.name}\nEmail: ${r.email}\nPhone: ${r.phone}\nTown: ${r.town}\nTrade: ${r.trade || "-"}\nServices: ${r.services || "-"}\nPage: ${r.from || "-"}\nRep on this lead: ${r.rep || "none (house)"}\n\nPreview: ${S.SITE}/${slug}/`, r.email)];
      for (const j of await Promise.allSettled(jobs)) if (j.status === "rejected") console.error("email failed", j.reason?.message);
    };
    if (context?.waitUntil) context.waitUntil(after()); else await after();
    return new Response(null, { status: 303, headers: { location: `/${slug}/?new=1`, "cache-control": "no-store" } });
  } catch (e) {
    console.error("preview request failed", e?.stack || e);
    return go("e=busy");
  }
};

export const config = { path: "/api/preview", rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] } };
