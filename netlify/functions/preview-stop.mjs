// "Stop these emails" link in preview follow-ups. Opening it asks to confirm (mail scanners open links); the button does it.
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import * as S from "../lib/site.mjs";

const page = (h, body) => new Response(`<!DOCTYPE html><html lang="en-CA"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${h}</title>
<body style="font-family:system-ui,sans-serif;max-width:480px;margin:15vh auto;padding:0 20px;line-height:1.6"><h1>${h}</h1>${body}</body></html>`,
  { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

export default async (req) => {
  const q = new URL(req.url).searchParams, key = q.get("k") || "", st = S.previews();
  const r = /^[a-z0-9-]+\/[0-9a-f]{18}$/.test(key) ? await st.get(key, { type: "json" }) : null;
  if (!r) return page("That link didn't work.", `<p>Reply "stop" to any of our emails, or call ${S.PHONE}, and we'll take care of it.</p>`);
  if (req.method !== "POST") return page("Stop these emails?", `<form method="POST"><p><label><input type="checkbox" name="remove" value="1"${q.get("remove") ? " checked" : ""}> Also take down my website preview</label></p><button style="font:inherit;font-weight:700;padding:12px 20px;border:0;border-radius:10px;background:#0b1220;color:#fff">Yes, stop emailing me</button></form>`);
  const remove = !!(await req.formData().catch(() => null))?.get("remove");
  let gone = false;
  if (remove) { const site = await S.getSite(r.slug); if (site && !site.paid) { await S.sites().delete(r.slug); gone = true; } }
  // stop every request made with this address, not only this one
  const { blobs } = await st.list();
  for (const b of blobs) { const x = await st.get(b.key, { type: "json" }); if (x?.email === r.email && !x.stopped) await st.setJSON(b.key, { ...x, stopped: true }); }
  await C.mutate(getStore({ name: "crm", consistency: "strong" }), (leads) => {
    const hits = leads.filter((l) => l.stage !== "Won" && ((l.ownerEmail || "").toLowerCase() === r.email || C.digits(l.phone) === C.digits(r.phone)));
    if (!hits.length) return { __skip: true };
    for (const l of hits) C.editLead(l, { name: "website" }, { stage: "Do not contact", note: "Opted out of emails" });
    if (gone) for (const l of leads) if (l.demo === r.slug) l.demo = "";
  }).catch((e) => console.error("crm opt-out failed", e));
  await S.tellOffice(`OPT-OUT: ${r.email}`, `${remove && !gone ? `ACTION: they also want ${S.SITE}/${r.slug}/ taken down. It couldn't be removed automatically.\n\n` : gone ? "Their preview page was taken down too.\n\n" : ""}${r.name} (${r.business}) asked us to stop emailing ${r.email}. Preview follow-ups are off and the lead is marked Do not contact.\n\nAdd the address to outreach/do-not-email.md today.`).catch((e) => console.error("office email failed", e.message));
  return page("Done.", `<p>We won't send you any more follow-up emails.${gone ? " Your preview has been taken down." : remove ? " We'll take your preview down within one business day." : ""}</p>`);
};
export const config = { path: "/api/preview-stop" };
