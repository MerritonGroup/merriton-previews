// Nu/Gen's private page at /nu-gen/. The links are never written in this public repository.
//   ?i=<code>            Shay sends us an owner who needs a website. The code is made and shown in the Nu/Gen tab (head office only).
//   ?l=<key>&t=<token>   Shay tells us how an introduction is going. This link is in each introduction email.
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import * as S from "../lib/site.mjs";
import * as N from "../lib/nugen.mjs";
import { e } from "../lib/render.mjs";

const page = (body, status = 200) => new Response(`<!DOCTYPE html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="same-origin"><title>Nu/Gen and Merriton</title><link rel="icon" href="/brand/favicon.ico"><style>
@font-face{font-family:Geist;src:url(/assets/fonts/geist.woff2) format("woff2");font-weight:100 900;font-display:swap}*{box-sizing:border-box;margin:0;padding:0}body{font:16px/1.55 Geist,ui-sans-serif,system-ui,sans-serif;background:#f5f5f5;color:#0a0a0a}
main{max-width:560px;margin:0 auto;padding:28px 16px 72px}.brand{display:flex;align-items:center;gap:10px;font-weight:600}.brand img{width:32px;height:32px}h1{font-size:30px;line-height:1.15;letter-spacing:-.03em;font-weight:600;margin:28px 0 8px}p{color:#5c5c5c}
form,.card{background:#fff;border:1px solid #e4e4e4;border-radius:16px;padding:22px;margin-top:18px;display:grid;gap:14px}label{display:grid;gap:6px;font-weight:600;font-size:14px}input,select{width:100%;font:inherit;padding:12px 14px;border:1px solid #8a8a8a;border-radius:10px;background:#fff;color:inherit}
label.ck{display:flex;gap:10px;font-weight:400}label.ck input{width:20px;height:20px;flex:none;margin-top:2px;accent-color:#0a0a0a}:focus-visible{outline:2px solid #0a0a0a;outline-offset:2px}button{background:#0a0a0a;color:#fff;border:0;border-radius:99px;padding:14px;font:inherit;font-weight:600;cursor:pointer}
.opts button{background:#fff;color:#0a0a0a;border:1px solid #8a8a8a}.opts button.on{background:#0a0a0a;color:#fff}.err{color:#b91c1c;font-weight:600}[hidden]{display:none}</style></head><body><main><div class="brand"><img src="/brand/merriton-mark.svg" alt="">Merriton Digital Group</div>${body}</main></body></html>`,
  { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });
const f = (v, name, label, extra = "") => `<label>${label}<input name="${name}" required value="${e(v[name] || "")}" ${extra}></label>`;
const LABEL = { "Couldn't reach them": "Couldn't reach them yet", Talking: "We're talking", "Call booked": "Call booked", Client: "They're a client now", "Not now": "Not right now", "You already knew them": "We already knew them", "Said they didn't agree": "They say they never agreed" };

export default async (req) => {
  const q = new URL(req.url).searchParams, post = req.method === "POST";
  const b = post ? Object.fromEntries(await req.formData().catch(() => new FormData())) : {};
  if (q.get("l")) {
    const key = q.get("l"), t = q.get("t") || "";
    let x = await N.introFor(key, t), note = "";
    if (!x) return page(`<h1>That link didn't work.</h1><p>Call Austin at ${S.PHONE}.</p>`, 404);
    if (post) { await C.loadReps(getStore({ name: "hub-reps", consistency: "strong" })); const d = await N.partnerStatus(key, t, String(b.status || "")); if (d.x) { x = d.x; note = "Saved. Merriton can see it now."; } else note = d.error; }
    return page(`<h1>${e(x.business)}</h1><p>${e(x.does)} in ${e(x.city)}. Introduced ${x.at.slice(0, 10)}. How is it going?</p>${note ? `<p role="status" style="margin-top:12px;color:#0a0a0a;font-weight:600">${e(note)}</p>` : ""}
<form method="POST" class="opts">${N.STATUSES.slice(1).map((s) => `<button name="status" value="${e(s)}" class="${s === x.status ? "on" : ""}"${s === x.status ? ' aria-pressed="true"' : ""}>${e(LABEL[s])}</button>`).join("")}</form><p style="margin-top:14px;font-size:14px">You can come back to this link and change it any time.</p>`);
  }
  const inv = await N.inviteOK(q.get("i"));
  if (!inv.ok) return page(`<h1>Please use the link Austin sent you.</h1><p>If it doesn't open, call ${S.PHONE}.</p>`, 403);
  if (!inv.open) return page(`<h1>Almost ready.</h1><p>This page opens once both companies have signed the agreement.</p>`);
  let err = "";
  if (post) {
    if (b.website_url) return page("<h1>Sent.</h1>"); // honeypot
    await C.loadReps(getStore({ name: "hub-reps", consistency: "strong" }));
    const st = getStore({ name: "crm", consistency: "strong" }); await C.loadPaused(st);
    try { const d = await N.receive(st, b); if (d.ok) return page(`<h1>Sent. Thank you.</h1><p>We'll call ${e(N.text(b.contact, 60))} within one business day and say Nu/Gen introduced us.</p><p style="margin-top:18px"><a href="?i=${encodeURIComponent(q.get("i"))}" style="color:#0a0a0a">Send another</a></p>`); err = d.error; }
    catch (x) { console.error("nugen receive failed", x); err = `That didn't send. Please try again, or call ${S.PHONE}.`; }
  }
  return page(`<h1>Send us an owner who needs a website.</h1><p>They go straight into our system, dated as your introduction. We call them within one business day.</p>
<form method="POST">${err ? `<p class="err" role="alert">${e(err)}</p>` : ""}<label hidden>Leave empty<input name="website_url" tabindex="-1" autocomplete="off"></label>
${f(b, "business", "Business name", 'maxlength="80"')}${f(b, "does", "What they do", 'maxlength="120" placeholder="Mobile detailing"')}${f(b, "city", "City", 'maxlength="40"')}${f(b, "phone", "Best contact number", 'type="tel" maxlength="30"')}${f(b, "contact", "Who to ask for", 'maxlength="60"')}
<label>What they need<select name="needs">${["New website", "Help showing up on Google", "Website and CRM", "Not sure yet"].map((n) => `<option${n === b.needs ? " selected" : ""}>${n}</option>`).join("")}</select></label>
<label>Anything we should know (optional)<input name="note" maxlength="300" value="${e(b.note || "")}"></label>
<label class="ck"><input type="checkbox" name="consent" value="yes" required><span>They said yes to Merriton getting these details and calling them.</span></label><button>Send to Merriton</button></form>`, err ? 400 : 200);
};
export const config = { path: ["/nu-gen", "/nu-gen/"], rateLimit: { windowLimit: 30, windowSize: 60, aggregateBy: ["ip", "domain"] } };
