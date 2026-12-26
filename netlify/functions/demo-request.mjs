// Makes a demo on the spot for a logged-in rep. Demos are only ever made when someone asks for one.
// Env vars: HUB_SECRET, REP_PINS (see hub-gate.js), GMAIL_USER, GMAIL_APP_PASSWORD.
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import * as S from "../lib/site.mjs";

async function currentRep(req) {
  await C.loadReps(getStore({ name: "hub-reps", consistency: "strong" }));
  const u = C.currentUser(req);
  return u ? { name: u.name, email: u.email } : null;
}
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);

export default async (req, context) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const rep = await currentRep(req);
  if (!rep) return Response.json({ error: "Please log in again." }, { status: 401 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad request." }, { status: 400 }); }
  const business = clean(body.business, 80), phone = clean(body.phone, 30), town = clean(body.town, 40);
  const trade = clean(body.trade, 40), services = clean(body.services, 300);
  if (business.length < 2 || town.length < 2 || phone.replace(/\D/g, "").length < 10) {
    return Response.json({ error: "Business name, a 10-digit phone number and town are required." }, { status: 400 });
  }
  try {
    const crm = getStore({ name: "crm", consistency: "strong" }), { leads } = await C.load(crm);
    // Already has a demo? Hand back that link instead of making a second one.
    const own = leads.find((l) => l.demo && C.digits(l.phone) === C.digits(phone)), existed = !!own && await S.isLive(own.demo);
    const slug = existed ? own.demo : await S.freeSlug(business, town, phone, leads), url = `${S.SITE}/${slug}/`;
    if (!existed) await S.createSite({ slug, business, phone, town, trade, services }, leads);

    // Put the lead in this rep's CRM, or attach the demo to the lead if it's already there.
    await C.mutate(crm, (all) => {
      const hit = all.find((l) => C.digits(l.phone) === C.digits(phone));
      if (hit) { hit.demo = slug; if (!hit.rep) { hit.rep = rep.name; hit.assignedAt = new Date().toISOString(); hit.assignedWeek = C.weekKey(); } return; }
      C.upsert(all, [{ name: business, city: town, phone, trade, slug, rep: rep.name, source: "own demo", info: services ? `Services: ${services}` : "" }]);
    }).catch((e) => console.error("crm add failed", e));

    if (!existed && rep.email) {
      const mail = S.sendMail({ to: rep.email, subject: `Demo ready: ${business}`, text: `Hi ${rep.name.split(" ")[0]},

The demo for ${business} (${town}) is live:
${url}

It's on your lead in the home base. Only text or email it to the owner after they say yes on the call, then log the call:
${S.SITE}/hub/

${S.FOOT}` }).catch((e) => console.error("rep email failed", e.message));
      if (context?.waitUntil) context.waitUntil(mail); else await mail;
    }
    return Response.json({ slug, url, ready: true, existed });
  } catch (e) {
    console.error("demo failed", e?.stack || e);
    return Response.json({ error: "Couldn't make the demo. Please try again in a minute." }, { status: 500 });
  }
};

export const config = { path: "/hub/api/demo" };
