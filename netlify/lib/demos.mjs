// Make a demo site for a lead, only when someone asks for one (a rep in the home base, or head office for an owner who said yes).
import { getStore } from "@netlify/blobs";
import * as C from "./crm.mjs";
import * as S from "./site.mjs";

const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);

/** rep = the rep to credit, or "" for head office (the lead's rep, if any, stays). Returns {slug, url, existed} or {error}. */
export async function makeDemo(body, rep = "") {
  const business = clean(body.business, 80), phone = clean(body.phone, 30), town = clean(body.town, 40);
  const trade = clean(body.trade, 40), services = clean(body.services, 300);
  // Head office only: a demo we send to an owner who hasn't asked, with visit counts and a "Claim this site" form (lib/claim.mjs).
  const claim = !rep && body.claim === true;
  if (business.length < 2 || town.length < 2 || phone.replace(/\D/g, "").length < 10) {
    return { error: "Business name, a 10-digit phone number and town are required." };
  }
  const crm = getStore({ name: "crm", consistency: "strong" }), { leads } = await C.load(crm);
  // Already has a demo? Hand back that link instead of making a second one.
  // A claim demo can't reuse one without the form: it gets its own address and the old one stays up.
  const own = leads.find((l) => l.demo && C.digits(l.phone) === C.digits(phone)), usable = !!own && (!claim || !!(await S.getSite(own.demo))?.lead?.claim);
  const existed = usable && await S.isLive(own.demo);
  const slug = existed ? own.demo : await S.freeSlug(business, town, phone, leads), url = `${S.SITE}/${slug}/`;
  if (!existed) await S.createSite({ slug, business, phone, town, trade, services, claim }, leads);

  // Put the lead in this rep's CRM, or attach the demo to the lead if it's already there.
  await C.mutate(crm, (all) => {
    const hit = all.find((l) => C.digits(l.phone) === C.digits(phone));
    if (hit) { hit.demo = slug; if (rep && !hit.rep && !hit.visit) { hit.rep = rep; hit.assignedAt = new Date().toISOString(); hit.assignedWeek = C.weekKey(); } if (!rep && !hit.rep) hit.paused = true; return; }
    C.upsert(all, [{ name: business, city: town, phone, trade, slug, rep: rep, source: rep ? "own demo" : "head office", paused: !rep, // head office is working this owner, so the weekly split leaves it alone
      info: services ? `Services: ${services}` : "" }]);
  }).catch((e) => console.error("crm add failed", e));
  return { slug, url, existed, business, town };
}
