// Shows customer sites straight from storage: free previews at /<slug>/ and paid sites at /site/<slug>/.
// Pages that exist as files (our own pages and the reps' demos) always win over /<slug>/.
import { customPage } from "../lib/custom.mjs";
import * as O from "../lib/orders.mjs";
import * as R from "../lib/render.mjs";
import * as S from "../lib/site.mjs";

const html = (body, status = 200) => new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex", "x-content-type-options": "nosniff" } });
const missing = () => html(`<!DOCTYPE html><html lang="en-CA"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Page not found</title>
<body style="font-family:system-ui,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;line-height:1.6"><h1>Page not found</h1><p>That page isn't here. <a href="/">Go to Merriton Digital Group</a>.</p></body></html>`, 404);
const move = (to) => new Response(null, { status: 302, headers: { location: to, "cache-control": "no-store" } });

export default async (req) => {
  const u = new URL(req.url), parts = u.pathname.split("/").filter(Boolean);
  if (!["GET", "HEAD"].includes(req.method)) return new Response("Method not allowed", { status: 405 });
  const own = parts[0] === "site" && parts.length > 1, slug = own ? parts[1] : parts[0], rest = parts.slice(own ? 2 : 1).join("/");
  if (!S.SLUG.test(slug || "") || (!own && (rest || S.RESERVED.has(slug)))) return missing();

  const pic = own && rest.match(/^files\/([a-z0-9-]+\.(?:jpg|png|webp))$/);
  if (pic) {
    const body = await O.files().get(`${slug}/${pic[1]}`, { type: "arrayBuffer" });
    return body ? new Response(body, { headers: { "content-type": O.typeOf(pic[1]), "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } }) : missing();
  }
  const site = await S.getSite(slug);
  if (!site || (own && !site.paid)) return missing();
  if (!u.pathname.endsWith("/")) return move(`${u.pathname}/${u.search}`);
  if (!own) return site.paid ? move(`/site/${slug}/`) : html(R.homePage(site.lead, { fresh: u.searchParams.has("new") }));

  if (site.lead.custom) { // built by hand: never fall back to a template page
    if (rest) return missing();
    const page = await customPage(slug, u.origin);
    return page ? html(page) : html("<!DOCTYPE html><meta charset=\"utf-8\"><title>Back in a moment</title><p>This page is loading slowly. Please refresh.</p>", 503);
  }
  const o = { paid: true, premium: site.paid.pkg === "Premium" }, page = rest.match(/^services\/([a-z0-9-]+)$/);
  const body = !rest ? R.homePage(site.lead, o) : rest === "thanks" ? R.thanksPage(site.lead) : page ? R.servicePage(site.lead, page[1], o) : null;
  return body ? html(body) : missing();
};
export const config = { path: ["/:slug", "/:slug/", "/site/*"], preferStatic: true };
