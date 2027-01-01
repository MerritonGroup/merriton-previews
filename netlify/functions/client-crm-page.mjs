// The client CRM app at /crm/<slug>/. The page holds no customer data: that only comes from client-crm-api.mjs after signing in.
import * as M from "../lib/client-crm.mjs";
const HEAD = { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY",
  "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };
export default async (req) => {
  const u = new URL(req.url), slug = u.pathname.split("/")[2] || "", site = await M.open(slug);
  if (!site) return new Response("Page not found", { status: 404, headers: { ...HEAD, "content-type": "text/plain" } });
  if (!u.pathname.endsWith("/")) return new Response(null, { status: 302, headers: { location: u.pathname + "/" } });
  return new Response(M.page(slug, site), { headers: HEAD });
};
export const config = { path: ["/crm/:slug", "/crm/:slug/"] };
