// What the buyer's details form needs: is the payment in, and what does their site say now? The checkout session id is the key.
import * as O from "../lib/orders.mjs";
import * as S from "../lib/site.mjs";

export default async (req) => {
  const order = await O.getOrder(new URL(req.url).searchParams.get("session_id")), headers = { "cache-control": "no-store" };
  if (!order) return Response.json({ paid: false }, { headers });
  const L = order.slug && (await S.getSite(order.slug))?.lead;
  return Response.json({ paid: true, package: order.pkg, detailsAt: order.detailsAt || "", url: L ? O.siteLink(order.slug) : "", custom: !!L?.custom,
    now: L ? { business_name: L.name, site_phone: L.phone, site_address: L.address || "", hours: L.hours || "", services: L.services.map((s) => s[0]).join("\n"), areas: L.areas.join("\n") }
      : { business_name: order.business } }, { headers });
};
export const config = { path: "/api/order", rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] } };
