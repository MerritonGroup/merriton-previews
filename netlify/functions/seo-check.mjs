// Public "free Google check" form on /local-seo/: emails the request to head office, who send the check by hand.
// Not a Netlify form, because its spam filter can hold back a real request without telling anyone.
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import * as S from "../lib/site.mjs";
import * as M from "../lib/marketing.mjs";

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const go = (path) => new Response(null, { status: 303, headers: { location: path, "cache-control": "no-store" } });

// The CRM needs a phone number. Without one, the request still shows in the Marketing tab's inbox.
async function addToCrm(r, at) {
  if (C.digits(r.phone).length !== 10) return;
  await C.mutate(getStore({ name: "crm", consistency: "strong" }), (leads) => {
    const find = () => leads.find((x) => C.digits(x.phone) === C.digits(r.phone));
    let l = find();
    // Stage "Contacted" keeps it out of the weekly rep split: this owner came to us.
    if (!l) { C.upsert(leads, [{ name: r.business, city: r.town, phone: r.phone, web: r.site, source: "website", stage: "Contacted" }]); l = find(); }
    if (!l) return { __skip: true };
    M.tag(l, r.from, at);
    l.ownerName ||= r.name; l.ownerEmail ||= r.email; l.updated = at; r.leadId = l.id;
    l.history.unshift({ at, by: "website", type: "note", note: `Owner asked for a free Google check. Came from: ${l.mkt.src}. Searches: ${r.searches || "not given"}` });
  });
}

export default async (req, context) => {
  if (req.method !== "POST") return go("/local-seo/");
  let f;
  try { f = await req.formData(); } catch { return go("/local-seo/thanks/?e=1"); }
  if (f.get("website_url")) return go("/local-seo/thanks/"); // honeypot
  const t = Number(f.get("started")), age = Date.now() - t, v = (k, n) => clean(f.get(k), n);
  const r = { business: v("business", 80), town: v("town", 40), site: v("site", 120), searches: v("searches", 300), name: v("name", 60), phone: v("phone", 30), email: v("email", 120).toLowerCase(), from: v("from", 40) };
  if (!t || age < 3000 || age > 864e5 || r.business.length < 2 || r.town.length < 2 || !r.name || !/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(r.email)) return go("/local-seo/thanks/?e=1");
  try {
    const who = [context?.ip];
    if (!(await S.counts({}, who)).canRequest) return go("/local-seo/thanks/?e=1");
    const at = new Date().toISOString();
    await addToCrm(r, at).catch((e) => console.error("seo-check crm add failed", e));
    const saved = await M.inquiry({ ...r, at, subject: "Free Google check", text: `${r.business} in ${r.town}. Website: ${r.site || "none given"}. Searches: ${r.searches || "not given"}. Their one-page check is due within 2 business days.` });
    await S.tellOffice(`Free Google check: ${r.business}, ${r.town}`,
      `Send their one-page Google check within 2 business days.\n\nBusiness: ${r.business}\nTown: ${r.town}\nWebsite: ${r.site || "-"}\nSearches they want: ${r.searches || "-"}\nName: ${r.name}\nPhone: ${r.phone || "-"}\nEmail: ${r.email}\nCame from: ${r.from || "-"}`, r.email).catch((e) => { if (!saved) throw e; console.error("seo-check email failed", e?.message); }); // it's in the Marketing inbox either way
    await S.counts({ requests: 1 }, who).catch((e) => console.error("seo-check count failed", e));
  } catch (e) {
    console.error("seo-check failed", e);
    return go("/local-seo/thanks/?e=1");
  }
  return go("/local-seo/thanks/");
};
export const config = { path: "/api/seo-check" };
