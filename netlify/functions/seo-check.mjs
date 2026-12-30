// Public "free Google check" form on /local-seo/: emails the request to head office, who send the check by hand.
// Not a Netlify form, because its spam filter can hold back a real request without telling anyone.
import * as S from "../lib/site.mjs";

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const go = (path) => new Response(null, { status: 303, headers: { location: path, "cache-control": "no-store" } });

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
    await S.tellOffice(`Free Google check: ${r.business}, ${r.town}`,
      `Send their one-page Google check within 2 business days.\n\nBusiness: ${r.business}\nTown: ${r.town}\nWebsite: ${r.site || "-"}\nSearches they want: ${r.searches || "-"}\nName: ${r.name}\nPhone: ${r.phone || "-"}\nEmail: ${r.email}\nCame from: ${r.from || "-"}`, r.email);
    await S.counts({ requests: 1 }, who).catch((e) => console.error("seo-check count failed", e));
  } catch (e) {
    console.error("seo-check failed", e);
    return go("/local-seo/thanks/?e=1");
  }
  return go("/local-seo/thanks/");
};
export const config = { path: "/api/seo-check" };
