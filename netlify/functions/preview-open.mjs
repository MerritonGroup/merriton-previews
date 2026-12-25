// Link in the "your preview is ready" email: note that the owner opened it, then show the preview.
import * as S from "../lib/site.mjs";

export default async (req) => {
  const key = new URL(req.url).pathname.replace(/^\/open\//, "").replace(/\/$/, ""), st = S.previews();
  const r = /^[a-z0-9-]+\/[0-9a-f]{18}$/.test(key) ? await st.get(key, { type: "json" }) : null;
  if (r && !r.openedAt && req.method === "GET") await st.setJSON(key, { ...r, openedAt: new Date().toISOString() });
  return new Response(null, { status: 302, headers: { location: r ? `/${r.slug}/` : "/", "cache-control": "no-store" } });
};
export const config = { path: "/open/*" };
