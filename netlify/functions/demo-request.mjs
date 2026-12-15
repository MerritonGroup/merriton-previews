// Starts an instant demo build for a logged-in rep.
// Env vars (Netlify): HUB_SECRET, REP_PINS (see hub-gate.js), GH_DISPATCH_TOKEN
// (a fine-grained GitHub token for MerritonGroup/merriton-previews with only "Actions: read and write").
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";

const SITE = "https://merriton-previews.netlify.app";
const REPO = "MerritonGroup/merriton-previews";
const RESERVED = new Set(["hub", "rep", "start", "tools", "clients", "netlify", "live-test"]);

async function currentRep(req) {
  await C.loadReps(getStore({ name: "hub-reps", consistency: "strong" }));
  const u = C.currentUser(req);
  return u ? { name: u.name, email: u.email } : null;
}
const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ")
  .replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50).replace(/-+$/, "");
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]+/g, " ").trim().slice(0, n);

export default async (req) => {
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
  let slug = slugify(business);
  if (slug.length < 2 || RESERVED.has(slug)) slug = `${slug || "demo"}-${slugify(town)}`;

  // Put the lead in this rep's CRM straight away (or attach the demo to the lead if it's already there).
  try {
    await C.mutate(getStore({ name: "crm", consistency: "strong" }), (leads) => {
      const hit = leads.find((l) => C.digits(l.phone) === C.digits(phone));
      if (hit) { if (!hit.demo) hit.demo = slug; if (!hit.rep) { hit.rep = rep.name; hit.assignedAt = new Date().toISOString(); hit.assignedWeek = C.weekKey(); } return; }
      C.upsert(leads, [{ name: business, city: town, phone, trade, slug, rep: rep.name, source: "own demo", info: services ? `Services: ${services}` : "" }]);
    });
  } catch (e) { console.error("crm add failed", e); }

  // Already built? Hand back the existing link instead of building twice.
  const existing = await fetch(`${SITE}/${slug}/`, { method: "HEAD" }).catch(() => null);
  if (existing && existing.ok) return Response.json({ slug, url: `${SITE}/${slug}/`, ready: true, existed: true });

  const token = process.env.GH_DISPATCH_TOKEN;
  if (!token) return Response.json({ error: "Instant builds aren't switched on yet. Your request was still logged." }, { status: 503 });
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/build-demo.yml/dispatches`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "merriton-hub" },
    body: JSON.stringify({ ref: "main", inputs: { business, phone, town, trade, services, slug, rep: rep.name, rep_email: rep.email } }),
  });
  if (!r.ok) {
    console.error("dispatch failed", r.status, await r.text());
    return Response.json({ error: "Couldn't start the build. Your request was still logged and will be built tonight." }, { status: 502 });
  }
  return Response.json({ slug, url: `${SITE}/${slug}/`, ready: false });
};

export const config = { path: "/hub/api/demo" };
