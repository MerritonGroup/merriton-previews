// Private rep home base: everything under /hub needs a rep login.
// Env vars (set in Netlify, never in this public repo):
//   HUB_SECRET  long random string used to sign login cookies
//   REP_PINS    JSON like {"Dreydon":{"pin":"4821","email":"rep@example.com"}}
// The old public Rep Hub (/rep/) now forwards here, and /tools/ (lead and rep files) is hidden.
// Reps who signed the agreement are added to the Blobs store "hub-reps" by submission-created.mjs.
import { getStore } from "@netlify/blobs";
const COOKIE = "mhub";
const DAYS = 30;
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function sign(data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(Netlify.env.get("HUB_SECRET") || ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}
let REPS = {};
// Everyone who can log in: reps added when they sign the agreement (Blobs "hub-reps"), then REP_PINS, which wins.
async function loadReps() {
  let env = {};
  try { env = JSON.parse(Netlify.env.get("REP_PINS") || "{}"); } catch {}
  const extra = {};
  try {
    const st = getStore({ name: "hub-reps", consistency: "strong" });
    const { blobs } = await st.list();
    await Promise.all(blobs.map(async ({ key }) => { const v = await st.get(key, { type: "json" }); if (v && v.active !== false) extra[key] = v; }));
  } catch (e) { console.error("hub-reps read failed", e); }
  REPS = { ...extra, ...env };
}
const reps = () => REPS;
// REP_PINS entries hold a plain pin; agreement signups hold pin_hash = sha256("<name lowercased>:<pin>").
async function pinOK(name, rec, pin) {
  if (!pin) return false;
  if (rec.pin != null) return String(rec.pin) === pin;
  if (!rec.pin_hash) return false;
  const h = await crypto.subtle.digest("SHA-256", enc.encode(`${name.toLowerCase()}:${pin}`));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("") === rec.pin_hash;
}
async function currentRep(request) {
  const m = (request.headers.get("cookie") || "").match(/(?:^|;\s*)mhub=([^;]+)/);
  if (!m || !Netlify.env.get("HUB_SECRET")) return null;
  const [name64, exp, sig] = m[1].split(".");
  if (!name64 || !exp || !sig || Number(exp) < Date.now() / 1000) return null;
  if ((await sign(`${name64}.${exp}`)) !== sig) return null;
  const name = decodeURIComponent(escape(atob(name64.replace(/-/g, "+").replace(/_/g, "/"))));
  return reps()[name] ? name : null; // removing a rep from REP_PINS locks them out at once
}
const redirect = (to, headers = {}) => new Response(null, { status: 303, headers: { location: to, ...headers } });

export default async (request, context) => {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path.startsWith("/tools")) return new Response("Not found", { status: 404 });
  if (path.startsWith("/rep")) return redirect("/hub/");

  if (path === "/hub/login/" || path === "/hub/login") {
    if (request.method !== "POST") return context.next();
    await loadReps();
    const form = await request.formData();
    const typed = String(form.get("rep") || "").trim().toLowerCase();
    const pin = String(form.get("pin") || "").trim();
    const name = Object.keys(reps()).find((k) => k.toLowerCase() === typed) || "";
    const rec = reps()[name];
    if (!rec || !Netlify.env.get("HUB_SECRET") || !(await pinOK(name, rec, pin))) {
      await new Promise((r) => setTimeout(r, 800));
      return redirect("/hub/login/?e=1");
    }
    const name64 = b64u(enc.encode(name));
    const exp = Math.floor(Date.now() / 1000) + DAYS * 86400;
    const value = `${name64}.${exp}.${await sign(`${name64}.${exp}`)}`;
    return redirect("/hub/", { "set-cookie": `${COOKIE}=${value}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax` });
  }
  if (path === "/hub/logout" || path === "/hub/logout/") {
    return redirect("/hub/login/", { "set-cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });
  }

  // Head-office tools (lead import/export) authenticate with a key header, checked by the function itself.
  if (path.startsWith("/hub/api/crm/") && request.headers.get("x-admin-key")) return context.next();

  await loadReps();
  const rep = await currentRep(request);
  if (!rep) return redirect("/hub/login/");
  // The owner deck's code is served to head office only. Reps get a 404.
  if (path.startsWith("/hub/owner")) {
    const rec = REPS[rep] || {};
    const admins = String(Netlify.env.get("HUB_ADMINS") || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
    const isAdmin = !!rec.admin || admins.includes(rep.toLowerCase()) || (!!rec.email && admins.includes(String(rec.email).toLowerCase()));
    // Founder access: a rep who also sees the head office tabs (see founderLevel in netlify/lib/crm.mjs).
    const founders = String(Netlify.env.get("HUB_FOUNDERS") || "").split(",").map((x) => x.trim().toLowerCase().split(":")[0]).filter(Boolean);
    const isFounder = founders.includes(rep.toLowerCase()) || (!!rec.email && founders.includes(String(rec.email).toLowerCase()));
    if (!isAdmin && !isFounder) return new Response("Not found", { status: 404 });
    // Hot Work is Austin's own tab: other head office logins and founders don't get it either.
    if (path.startsWith("/hub/owner-founder") && !/^austin\b/i.test(rep)) return new Response("Not found", { status: 404 });
  }
  if (path === "/hub/me" || path === "/hub/me/") {
    return Response.json({ rep }, { headers: { "cache-control": "no-store" } });
  }
  const res = await context.next();
  res.headers.set("cache-control", "no-store");
  return res;
};

export const config = { path: ["/hub", "/hub/*", "/rep", "/rep/*", "/tools/*"] };
