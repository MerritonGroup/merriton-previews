// Private rep home base: everything under /hub needs a rep login.
// Env vars (set in Netlify, never in this public repo):
//   HUB_SECRET  long random string used to sign login cookies
//   REP_PINS    JSON like {"Dreydon":{"pin":"4821","email":"rep@example.com"}}
// The old public Rep Hub (/rep/) now forwards here, and /tools/ (lead and rep files) is hidden.
const COOKIE = "mhub";
const DAYS = 30;
const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function sign(data) {
  const key = await crypto.subtle.importKey("raw", enc.encode(Netlify.env.get("HUB_SECRET") || ""), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
}
function reps() {
  try { return JSON.parse(Netlify.env.get("REP_PINS") || "{}"); } catch { return {}; }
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
    const form = await request.formData();
    const name = String(form.get("rep") || "");
    const pin = String(form.get("pin") || "");
    const rec = reps()[name];
    if (!rec || !Netlify.env.get("HUB_SECRET") || String(rec.pin) !== pin) {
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

  const rep = await currentRep(request);
  if (!rep) return redirect("/hub/login/");
  if (path === "/hub/me" || path === "/hub/me/") {
    return Response.json({ rep }, { headers: { "cache-control": "no-store" } });
  }
  const res = await context.next();
  res.headers.set("cache-control", "no-store");
  return res;
};

export const config = { path: ["/hub", "/hub/*", "/rep", "/rep/*", "/tools/*"] };
