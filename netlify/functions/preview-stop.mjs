// "Stop these emails" link in preview follow-ups.
import * as S from "../lib/site.mjs";

export default async (req) => {
  const key = new URL(req.url).searchParams.get("k") || "", st = S.previews();
  const r = /^[a-z0-9-]+\/[0-9a-f]{18}$/.test(key) ? await st.get(key, { type: "json" }) : null;
  if (r) {
    // stop every request made with this address, not only this one
    const { blobs } = await st.list();
    for (const b of blobs) { const x = await st.get(b.key, { type: "json" }); if (x?.email === r.email && !x.stopped) await st.setJSON(b.key, { ...x, stopped: true }); }
  }
  return new Response(`<!DOCTYPE html><html lang="en-CA"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Emails stopped</title>
<body style="font-family:system-ui,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;line-height:1.6"><h1>${r ? "Done." : "That link didn't work."}</h1><p>${r ? "We won't send you any more follow-up emails." : `Reply "stop" to any of our emails, or call ${S.PHONE}, and we'll take care of it.`}</p></body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
};
export const config = { path: "/api/preview-stop" };
