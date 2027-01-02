// The Nu/Gen referral agreement at /nu-gen-agreement/. Separate from the rep agreement: nothing here touches reps or the hub.
//   ?i=<invite code>      Nu/Gen reads and signs. Saved in Blobs store "partner-agreements"; both sides are emailed.
//   ?k=<record>&c=<key>   Merriton signs (this link is emailed only to head office). Both sides are then emailed the full copy.
//   ?k=<record>           The copy, to read or print.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import * as S from "../lib/site.mjs";
import { e } from "../lib/render.mjs";
import { TERMS, VERSION } from "../lib/nu-gen-agreement.mjs";

const INVITE_SHA256 = "d9c25787a0ae22caed0c05da999328332254fbc62e74075ad4e434a57df7ed10"; // the code itself is not kept in this public repository
const PATH = "/nu-gen-agreement/";
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(sha(a)), Buffer.from(sha(b)));
const one = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const plain = (h) => h.replace(/<li>/g, "- ").replace(/<\/(p|h2|li)>/g, "\n").replace(/<[^>]+>/g, "").replace(/\n{3,}/g, "\n\n").trim();
const when = (iso) => `${new Date(iso).toLocaleString("en-CA", { timeZone: "America/Edmonton", dateStyle: "long", timeStyle: "short" })} Alberta time (${iso.slice(0, 16).replace("T", " ")} UTC)`;

const CSS = `@font-face{font-family:Geist;src:url(/assets/fonts/geist.woff2) format("woff2");font-weight:100 900;font-display:swap}*{box-sizing:border-box;margin:0;padding:0}body{font:16px/1.6 Geist,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#f5f5f5;color:#0a0a0a;-webkit-text-size-adjust:100%}
main{max-width:760px;margin:0 auto;padding:28px 16px 72px}.brand{display:flex;align-items:center;gap:10px;font-weight:600}.brand img{width:32px;height:32px}
h1{font-size:32px;line-height:1.15;letter-spacing:-.03em;font-weight:600;margin:28px 0 8px}.sub,.meta{color:#5c5c5c}.meta{font-size:13px}
.card{background:#fff;border:1px solid #e4e4e4;border-radius:16px;padding:24px;margin-top:18px}.card h2{font-size:17px;margin:22px 0 6px}.card>h2:first-child{margin-top:0;font-size:20px}
.terms .meta{margin-bottom:10px;font-size:13px}.terms p,.terms li{font-size:15px;color:#333}ol{padding-left:22px}li{margin:5px 0}
label{display:block;font-weight:600;font-size:14px;margin:14px 0 6px}input[type=text],input[type=email]{width:100%;font:inherit;padding:12px 14px;border:1px solid #8a8a8a;border-radius:10px;background:#fff}
input:focus,button:focus-visible,canvas:focus{outline:2px solid #0a0a0a;outline-offset:2px}.check{display:flex;gap:10px;font-weight:400;font-size:15px}.check input{width:20px;height:20px;flex:none;margin-top:2px;accent-color:#0a0a0a}
.pad{position:relative;border:1px dashed #8a8a8a;border-radius:10px;touch-action:none}canvas{display:block;width:100%;height:160px;cursor:crosshair}.row{display:flex;justify-content:space-between;margin-top:6px}
.link{background:none;border:0;font:inherit;font-size:14px;text-decoration:underline;cursor:pointer}.btn{display:block;width:100%;background:#0a0a0a;color:#fff;border:0;border-radius:99px;padding:15px;font:inherit;font-weight:600;font-size:17px;cursor:pointer;margin-top:18px}.btn:disabled{opacity:.5}
.err{color:#b91c1c;font-weight:600;margin-top:12px}table{width:100%;border-collapse:collapse}td{padding:5px 0;vertical-align:top;font-size:14px;overflow-wrap:anywhere}td:first-child{color:#5c5c5c;width:34%;padding-right:10px}td img{max-width:260px;width:100%;border-bottom:1px solid #e4e4e4}
[hidden]{display:none!important}@media print{.np{display:none!important}body{background:#fff}.card{border:0;padding:0}.sig{break-inside:avoid}}`;

const html = (body, status = 200) => new Response(`<!DOCTYPE html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>Referral agreement | Merriton and Nu/Gen</title><link rel="icon" href="/brand/favicon.ico"><style>${CSS}</style></head><body><main>
<div class="brand"><img src="/brand/merriton-mark.svg" alt="">Merriton Digital Group</div>${body}</main></body></html>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" } });

const field = (id, label, auto = "off", type = "text", max = 120) => `<label for="${id}">${label}</label><input type="${type}" id="${id}" name="${id}" autocomplete="${auto}" maxlength="${max}" required>`;
const signForm = (who, fields) => `<form class="card np" id="f"><h2>Sign for ${who}</h2>${fields}
<label for="pad">Draw your signature</label><div class="pad"><canvas id="pad" aria-label="Signature box"></canvas></div><div class="row"><span class="meta">Use your finger or mouse</span><button type="button" class="link" id="clear">Clear</button></div>
<label class="check"><input type="checkbox" required><span>I have read and agree to this agreement, and I'm allowed to sign it for ${who}.</span></label>
<label class="check"><input type="checkbox" required><span>I agree to sign electronically. My typed name and drawn signature are my legal signature.</span></label>
<button class="btn" id="go">Sign agreement</button><p class="err" id="err" role="alert" hidden></p>
<p class="meta" style="margin-top:12px">We record your details, the time, and a fingerprint of the exact text, so both sides can prove what was signed.</p></form>
<script>(function(){var c=document.getElementById("pad"),x=c.getContext("2d"),on=0,ink=0,l,f=document.getElementById("f"),err=document.getElementById("err"),go=document.getElementById("go"),W=0;
function size(){var r=c.getBoundingClientRect(),d=window.devicePixelRatio||1;if(r.width===W)return;W=r.width;c.width=r.width*d;c.height=r.height*d;x.setTransform(d,0,0,d,0,0);x.lineWidth=2.4;x.lineCap=x.lineJoin="round";ink=0}size();addEventListener("resize",size);
function p(e){var r=c.getBoundingClientRect();return{x:e.clientX-r.left,y:e.clientY-r.top}}
c.onpointerdown=function(e){on=1;l=p(e);c.setPointerCapture(e.pointerId);e.preventDefault()};c.onpointermove=function(e){if(!on)return;var q=p(e);x.beginPath();x.moveTo(l.x,l.y);x.lineTo(q.x,q.y);x.stroke();ink+=Math.abs(q.x-l.x)+Math.abs(q.y-l.y);l=q};c.onpointerup=c.onpointercancel=function(){on=0};
document.getElementById("clear").onclick=function(){x.clearRect(0,0,c.width,c.height);ink=0};
function fail(m){err.textContent=m;err.hidden=false;go.disabled=false;go.textContent="Sign agreement"}
f.onsubmit=async function(e){e.preventDefault();err.hidden=true;if(ink<60)return fail("Please draw your signature in the box.");go.disabled=true;go.textContent="Signing…";
var o=document.createElement("canvas");o.width=600;o.height=Math.round(c.height*600/c.width);var y=o.getContext("2d");y.fillStyle="#fff";y.fillRect(0,0,o.width,o.height);y.drawImage(c,0,0,o.width,o.height);
var b=Object.fromEntries(new FormData(f));b.signature=o.toDataURL("image/png");b.sha256=f.dataset.sha||document.querySelector(".terms").dataset.sha;
try{var r=await fetch(location.href,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}),j=await r.json();if(!r.ok)return fail(j.error);location.replace(j.next)}catch(z){fail("That didn't send. Check your connection and try again, or call 587-366-0999.")}}})()</script>`;

const termsCard = (t, version, hash) => `<article class="card terms" data-sha="${hash}"><p class="meta">Version ${e(version)}</p>${t}</article>`;
const sigCard = (title, s) => `<section class="card sig"><h2>${title}</h2><table>${[["Business", s.business], ["Business address", s.address], ["Signed by", s.name], ["Role", s.title], ["Email", s.email]].filter(([, v]) => v).map(([k, v]) => `<tr><td>${k}</td><td>${e(v)}</td></tr>`).join("")}<tr><td>Signature</td><td><img src="${s.signature}" alt="Signature of ${e(s.name)}"></td></tr><tr><td>Signed</td><td>${when(s.at)}</td></tr></table></section>`;
const sigText = (title, s) => `${title}\n${[s.business, s.address, `${s.name}, ${s.title}`, s.email, `Signed ${when(s.at)}`].filter(Boolean).join("\n")}`;

function readSigner(b, needs) {
  const s = Object.fromEntries(Object.entries(needs).map(([k, n]) => [k, one(b[k], n)]));
  if (Object.values(s).some((v) => !v)) return { error: "Please fill in every box." };
  if (s.name.split(" ").length < 2) return { error: "Please type your full legal name, first and last." };
  if (s.email && !/^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(s.email)) return { error: "Please check your email address." };
  const sig = String(b.signature || "");
  if (sig.length > 300000 || !/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(sig)) return { error: "Please draw your signature again." };
  return { s: { ...s, signature: sig, at: new Date().toISOString() } };
}
const mail = (m) => S.sendMail(m).then(() => true, (x) => { console.error("partner-sign: email failed", m.subject, x.message); return false; });

export default async (req) => {
  const q = new URL(req.url).searchParams, k = q.get("k") || "", c = q.get("c") || "";
  const store = getStore({ name: "partner-agreements", consistency: "strong" });
  const post = req.method === "POST", bad = (error, status = 400) => Response.json({ error }, { status });
  const b = post ? await req.json().catch(() => null) : null;
  if (post && !b) return bad("That didn't send. Please try again.");

  if (k) {
    const got = /^[0-9a-f]{36}$/.test(k) ? await store.getWithMetadata(k, { type: "json" }) : null, r = got?.data;
    if (!r) return post ? bad("That link didn't work.", 404) : html(`<h1>That link didn't work.</h1><p>Please call Austin at ${S.PHONE}.</p>`, 404);
    const office = !!c && same(c, r.officeKey), link = `${S.SITE}${PATH}?k=${k}`;
    if (post) {
      if (!office) return bad("This link can't sign for Merriton.", 403);
      if (r.merriton) return Response.json({ next: `${PATH}?k=${k}` });
      if (r.version !== VERSION) return bad("This is an older version of the agreement. Ask Nu/Gen to sign the new one first.", 409);
      const { s, error } = readSigner(b, { name: 100, title: 80 });
      if (error) return bad(error);
      r.merriton = { business: "Merriton Digital Group", address: "52 Vista Rd SE, Medicine Hat, Alberta T1B 4S9", ...s };
      const w = await store.setJSON(k, r, { onlyIfMatch: got.etag });
      if (w?.modified === false) return Response.json({ next: `${PATH}?k=${k}` });
      const text = `The referral agreement between Merriton and Nu/Gen is now signed by both sides.\n\nTo view, print or save it as a PDF, open:\n${link}\n\nThe full text is below for your records.\n\n----------\n\nReferral agreement (version ${r.version})\n\n${plain(r.terms)}\n\n${sigText("SIGNED FOR NU GEN", r.partner)}\n\n${sigText("SIGNED FOR MERRITON", r.merriton)}\n\nText fingerprint (SHA-256): ${r.sha256}\n\n${S.FOOT}`;
      const subject = "Signed by both: Merriton and Nu/Gen referral agreement";
      await Promise.all([mail({ to: r.partner.email, subject, text }), mail({ subject, text, replyTo: r.partner.email })]);
      return Response.json({ next: `${PATH}?k=${k}` });
    }
    const both = !!r.merriton;
    if (!both && r.version !== VERSION) return html(`<h1>This version has been replaced.</h1><p>The agreement was updated after this was signed, so it can't be finished. Please sign the new version with the link Austin sent, or call ${S.PHONE}.</p>`, 410);
    return html(`<h1>${both ? "Signed by both sides." : office ? "Nu/Gen has signed. Your turn." : "Signed. Thank you."}</h1>
<p class="sub">${both ? "This is the finished agreement. Both sides were emailed a copy." : office ? "Check their details, then sign at the bottom." : `Austin signs next. You'll get the finished copy at ${e(r.partner.email)}. Look in spam too, or call ${S.PHONE} if it doesn't come.`}</p>
${both ? `<button class="btn np" onclick="print()">Print or save as PDF</button>` : ""}${termsCard(r.terms, r.version, r.sha256)}${sigCard("Signed for Nu/Gen", r.partner)}${both ? sigCard("Signed for Merriton", r.merriton) : office ? signForm("Merriton Digital Group", field("name", "Full legal name", "name") + field("title", "Role", "organization-title")) : ""}
<p class="meta" style="margin-top:16px;overflow-wrap:anywhere">Text fingerprint (SHA-256): ${r.sha256}</p>`);
  }

  if (!same(sha(q.get("i") || ""), INVITE_SHA256)) return post ? bad("That link didn't work.", 403) : html(`<h1>Please use the link Austin sent you.</h1><p>If it doesn't open, call ${S.PHONE}.</p>`, 403);
  const hash = sha(TERMS);
  if (!post) return html(`<h1>Referral agreement</h1><p class="sub">Between Merriton and Nu/Gen. Read it, then sign at the bottom. Austin signs after you, and you both get a copy.</p>${termsCard(TERMS, VERSION, hash)}
${signForm("Nu/Gen", field("business", "Nu/Gen's legal business name", "organization") + field("address", "Business address", "street-address", "text", 200) + field("name", "Your full legal name", "name") + field("title", "Your role", "organization-title") + field("email", "Your email", "email", "email"))}`);
  if (b.sha256 !== hash) return bad("The agreement was updated while you had it open. Please reload the page and read it again.", 409);
  const { s, error } = readSigner(b, { business: 120, address: 200, name: 100, title: 80, email: 120 });
  if (error) return bad(error);
  const key = crypto.randomBytes(18).toString("hex"), officeKey = crypto.randomBytes(18).toString("hex");
  await store.setJSON(key, { version: VERSION, sha256: hash, terms: TERMS, partner: s, officeKey, userAgent: one(req.headers.get("user-agent"), 300) });
  await Promise.all([
    mail({ subject: "ACTION: Nu/Gen signed. Sign for Merriton", replyTo: s.email, text: `${s.name} (${s.title}) signed the referral agreement for ${s.business}.\n\nOpen this to check their details and sign for Merriton:\n${S.SITE}${PATH}?k=${key}&c=${officeKey}\n\nKeep this link private. Anyone who has it can sign for Merriton. Once you sign, you both get the finished copy by email.` }),
    mail({ to: s.email, subject: "You signed the Merriton and Nu/Gen referral agreement", text: `Hi ${s.name.split(" ")[0]},\n\nThanks for signing. Austin signs next, and then you'll get the finished copy by email.\n\nYour copy so far:\n${S.SITE}${PATH}?k=${key}\n\n${S.FOOT}` }),
  ]);
  return Response.json({ next: `${PATH}?k=${key}` });
};
export const config = { path: ["/nu-gen-agreement", "/nu-gen-agreement/"], rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] } };
