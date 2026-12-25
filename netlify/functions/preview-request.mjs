// Public "free preview" form (home page and trade pages): saves the request, starts the build, and emails both sides.
// Env vars: GH_DISPATCH_TOKEN, GMAIL_USER, GMAIL_APP_PASSWORD.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import * as S from "../lib/site.mjs";

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const go = (q) => new Response(null, { status: 303, headers: { location: `/preview/?${q}`, "cache-control": "no-store" } });

/** Find the demo address: reuse this business's own demo if there is one, never another business's. */
async function pickSlug(r, leads) {
  const digits = C.digits(r.phone), own = leads.find((l) => l.demo && C.digits(l.phone) === digits);
  if (own && await S.isLive(own.demo)) return { slug: own.demo, live: true };
  const base = C.slugify(r.business).slice(0, 40), town = C.slugify(r.town).slice(0, 15);
  const tries = [base, `${base}-${town}`, `${base}-${town}-${digits.slice(-4)}`];
  for (const slug of tries) {
    if (!S.SLUG.test(slug) || S.RESERVED.has(slug) || leads.some((l) => l.demo === slug)) continue;
    if ((await S.recordsFor(slug)).length || await S.isLive(slug)) continue;
    return { slug, live: false };
  }
  return { slug: `${base || "site"}-${crypto.randomBytes(3).toString("hex")}`, live: false };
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
    l.demo = l.demo || r.slug; l.ownerName = r.name; l.ownerEmail = r.email; l.updated = r.at;
    l.history.unshift({ at: r.at, by: "website", type: "note", note: "Owner asked for a free preview on the website" });
    r.rep = l.rep || "";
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
    for (const k of await S.recordsFor(slug)) { const old = k !== key && await st.get(k, { type: "json" }); if (old && old.email === r.email) await st.setJSON(k, { ...old, followups: 9 }); }
    let status = "ready";
    if (!live) {
      const ok = lim.canBuild && await S.startBuild(r);
      status = ok ? "building" : lim.canBuild ? "failed" : "queued";
      if (ok) await st.setJSON(key, { ...r, buildAt: r.at });
    }
    await S.counts({ requests: 1, builds: status === "building" ? 1 : 0 }, who);
    await addToCrm(r).catch((e) => console.error("crm add failed", e));

    const note = { ready: "Their demo already existed, so they got the link right away.", building: "The preview is building now and the link will be emailed to them automatically.",
      queued: "Today's automatic build limit is reached. It will be built by the next daily run.", failed: "THE BUILD DID NOT START. The next daily run will try again." }[status];
    const jobs = [S.tellOffice(`${status === "failed" ? "ACTION: " : ""}Preview request: ${r.business}, ${r.town}`,
      `${note}\n\nBusiness: ${r.business}\nName: ${r.name}\nEmail: ${r.email}\nPhone: ${r.phone}\nTown: ${r.town}\nTrade: ${r.trade || "-"}\nServices: ${r.services || "-"}\nPage: ${r.from || "-"}\nRep on this lead: ${r.rep || "none (house)"}\n\nPreview: ${S.SITE}/${slug}/`, r.email)];
    if (live) jobs.push(S.markReady(key));
    else jobs.push(S.sendMail({ to: r.email, subject: "We got your preview request", text: `Hi ${r.name},

Thanks for asking for a free website preview. We're on it, and we'll email you the link as soon as it's ready. That's usually within minutes, and at most one business day.

If you didn't ask for this, you can ignore this email.

${S.FOOT}` }));
    for (const j of await Promise.allSettled(jobs)) if (j.status === "rejected") console.error("email failed", j.reason?.message);
    return go(`s=${slug}${status === "building" || status === "ready" ? "" : "&later=1"}`);
  } catch (e) {
    console.error("preview request failed", e?.stack || e);
    return go("e=busy");
  }
};

export const config = { path: "/api/preview", rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] } };
