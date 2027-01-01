// Counts visits to our own public pages (assets/hit.js sends them). Daily totals only: no cookies, no addresses stored.
import { hit } from "../lib/marketing.mjs";

export default async (req, context) => {
  const ok = () => new Response(null, { status: 204 });
  if (req.method !== "POST" || /bot|crawl|spider|preview|headless|lighthouse/i.test(req.headers.get("user-agent") || "") || /(?:^|;\s*)mhub=/.test(req.headers.get("cookie") || "")) return ok();
  const b = await req.json().catch(() => ({})), path = String(b.p || ""), src = String(b.s || "direct");
  if (!/^\/[a-z0-9\/-]{0,60}$/.test(path) || !/^[a-z0-9-]{1,16}$/.test(src)) return ok();
  const job = hit(path, src, b.n === 1).catch((e) => console.error("hit failed", e?.message));
  if (context?.waitUntil) context.waitUntil(job); else await job;
  return ok();
};
export const config = { path: "/api/hit", rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ["ip", "domain"] } };
