// Data for the client CRM: /api/client-crm/<slug>/{code,login,logout,data,op}. Head office: /api/client-crm/<slug>/admin/{on,off,restore} with the x-admin-key header.
import * as M from "../lib/client-crm.mjs";
import * as Core from "../../assets/crm/core.mjs";
import { hasAdminKey } from "../lib/crm.mjs";
const json = (d, status = 200, headers = {}) => Response.json(d, { status, headers: { "cache-control": "no-store", ...headers } });

export default async (req) => {
  const [, , , slug = "", ...rest] = new URL(req.url).pathname.split("/"), route = rest.filter(Boolean).join("/"), post = req.method === "POST";
  try {
    // A JSON body can't be sent from another website's form, which together with the SameSite cookie stops forged requests.
    if (post && !(req.headers.get("content-type") || "").startsWith("application/json")) return json({ error: "Bad request." }, 400);
    const body = post ? (await req.json().catch(() => null)) || {} : {};
    if (route.startsWith("admin/")) {
      if (!post || !hasAdminKey(req)) return json({ error: "Not allowed." }, 403);
      const out = route === "admin/on" ? await M.turnOn(slug, body) : route === "admin/off" ? await M.turnOff(slug) : route === "admin/restore" ? await M.restore(slug, body.day) : { error: "Unknown." };
      return json(out, out.error ? 400 : 200);
    }
    const site = await M.open(slug);
    if (!site) return json({ error: "Not found." }, 404);
    const email = String(body.email || "").trim().toLowerCase().slice(0, 120);
    if (post && route === "code") { await M.sendCode(slug, site, email).catch((e) => console.error("sign-in code failed", slug, e.message)); return json({ sent: true }); }
    if (post && route === "login") return await M.checkCode(slug, email, String(body.code || "").replace(/\D/g, "")) ? json({ ok: true }, 200, { "set-cookie": M.cookieFor(slug, email) }) : json({ error: "That code isn't right, or it has expired." }, 401);
    if (post && route === "logout") return json({ ok: true }, 200, { "set-cookie": M.clearCookie(slug) });

    const doc = await M.load(slug), me = M.userFor(req, slug, doc);
    if (!me) return json({ error: "Please sign in." }, 401);
    if (!post && route === "data") { const rev = new URL(req.url).searchParams.get("rev"); return rev !== null && Number(rev) === doc.rev ? json({ same: true }) : json({ doc: Core.viewFor(doc, me), me }); }
    if (post && route === "op") {
      let now, before;
      const r = await M.change(slug, (d) => {
        now = M.userFor(req, slug, d); // checked again on the copy being changed
        if (!now) throw Object.assign(new Error("Please sign in."), { user: true });
        before = d.jobs.find((j) => j.id === body.id)?.who || "";
        return Core.apply(d, body.type === "request.add" ? {} : body, { by: now.name, user: now.id, manager: Core.isManager(now), owner: !!now.owner, now: new Date().toISOString() });
      });
      await M.tellAssigned(slug, site, r.doc, r.out, before, now);
      return json({ doc: Core.viewFor(r.doc, now), id: r.out, me: now });
    }
    return json({ error: "Not found." }, 404);
  } catch (e) {
    if (e.user) return json({ error: e.message }, 400);
    console.error("client-crm-api failed", slug, route, e.message);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
};
export const config = { path: "/api/client-crm/*", rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ["ip", "domain"] } };
