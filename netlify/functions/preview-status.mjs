// Is a requested preview live yet? Asked by the waiting page and by the build workflow.
// The first caller to find it live also triggers the "your preview is ready" email.
import * as S from "../lib/site.mjs";

export default async (req) => {
  const slug = new URL(req.url).searchParams.get("s") || "";
  if (!S.SLUG.test(slug) || S.RESERVED.has(slug)) return Response.json({ ready: false }, { status: 400 });
  const ready = await S.isLive(slug);
  if (ready) for (const key of await S.recordsFor(slug)) await S.markReady(key);
  return Response.json({ ready }, { headers: { "cache-control": "no-store" } });
};
export const config = { path: "/api/preview-status" };
