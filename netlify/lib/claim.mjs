// The "Claim this site" bar and visit counter on demos that head office sends to an owner who hasn't asked for one (lead.claim).
// Other demos, previews an owner asked for, and paid sites don't get either.
import { e } from "./render.mjs";

const CSS = `.demo.claim{font-size:14px;align-items:center;padding:10px 16px}.demo.claim small{flex-basis:100%;color:#9ca3af;font-size:12px}
.demo.claim button,.claimbox .go{background:#fcd34d;color:#111827;border:0;border-radius:8px;font-family:inherit;font-weight:700;font-size:15px;line-height:1.2;padding:11px 18px;cursor:pointer}
.claimbox{border:0;border-radius:14px;padding:24px;max-width:420px;width:calc(100% - 32px);color:#111827;background:#fff;margin:auto}.claimbox::backdrop{background:rgba(0,0,0,.6)}
.claimbox h2{margin:0 0 8px;font-size:22px;color:#111827}.claimbox p{margin:0 0 12px;font-size:15px;line-height:1.5}.claimbox label{display:block;font-weight:600;font-size:14px;margin:0 0 12px}
.claimbox form{padding:0;border:0;box-shadow:none;background:none}.claimbox input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:11px;border:1px solid #9ca3af;border-radius:8px;font-family:inherit;font-size:16px;color:#111827;background:#fff}
.claimbox .x{background:none;border:0;color:#4b5563;font-family:inherit;font-weight:600;font-size:14px;padding:11px;cursor:pointer}.claimbox a{color:#1d4ed8;font-weight:600}`;

// A visit counts once per tab, only after 4 seconds on screen and a real touch, scroll or key press, so link scanners and
// previews (which load the page but don't use it) stay out. Add ?office to a link to look without being counted.
const JS = `(function(){var S=document.currentScript.dataset.s,d=document.getElementById("claimbox"),f=d.querySelector("form"),m=d.querySelector(".msg"),t0=Date.now(),used=0,sent=0,
quiet=/[?&]office\\b/.test(location.search)||navigator.webdriver,id;
try{id=sessionStorage.getItem("demo-visit:"+S);sent=id?1:0;if(!id)id=Math.random().toString(36).slice(2)+t0.toString(36)}catch(x){id=t0.toString(36)+Math.random().toString(36).slice(2)}
function send(t){if(quiet)return;fetch("/api/demo-signal",{method:"POST",keepalive:true,body:JSON.stringify({s:S,t:t,id:id})}).catch(function(){})}
function check(){if(sent||!used||document.visibilityState!=="visible"||Date.now()-t0<4000)return;sent=1;try{sessionStorage.setItem("demo-visit:"+S,id)}catch(x){}send("view")}
["pointerdown","touchstart","keydown","wheel","scroll"].forEach(function(n){addEventListener(n,function(ev){if(ev.isTrusted){used=1;check()}},{passive:true})});setInterval(check,1000);
document.getElementById("claimbtn").addEventListener("click",function(ev){if(ev.isTrusted)send("click");d.showModal()});
d.querySelector(".x").addEventListener("click",function(){d.close()});
f.addEventListener("submit",function(ev){ev.preventDefault();var b=f.querySelector(".go");b.disabled=true;m.textContent="Sending...";
fetch("/api/demo-signal",{method:"POST",body:JSON.stringify({s:S,t:"claim",id:id,name:f.name.value,contact:f.contact.value,company:f.company.value})}).then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error);
d.querySelector(".ask").hidden=true;d.querySelector(".done").hidden=false})}).catch(function(x){b.disabled=false;m.textContent=x&&x.message&&x.message.length<120&&!/fetch|JSON/i.test(x.message)?x.message:"That didn't send. Please call or text 587-366-0999."})})})();`;

export function claimBar(L, agency) {
  const n = e(L.name);
  return `<style>${CSS}</style>
<div class="demo claim"><span><b>Preview</b> made for ${n} by ${agency}. Not the official website.</span><button type="button" id="claimbtn">Claim this site</button><small>Visits to this preview and taps on the button are counted.</small></div>
<dialog class="claimbox" id="claimbox" aria-labelledby="claimh">
<div class="ask"><h2 id="claimh">Claim this site</h2><p>Is ${n} your business? Leave your name and how to reach you, and we'll get back to you about finishing it. This is not an order and you owe nothing.</p>
<form><label>Your name<input name="name" required maxlength="80" autocomplete="name"></label><label>Phone or email<input name="contact" required maxlength="120"></label>
<p hidden><label>Leave empty<input name="company" tabindex="-1" autocomplete="off"></label></p><button class="go" type="submit">Send</button><button class="x" type="button">Close</button><p class="msg" role="status" style="margin:10px 0 0"></p></form></div>
<div class="done" hidden><h2>Got it, thanks.</h2><p>We'll be in touch about your site. If you'd rather not wait, you can <a href="/buy/?site=${L.slug}">see the packages and order here</a>.</p></div>
</dialog><script data-s="${L.slug}">${JS}</script>`;
}

const OVER = new Set(["Won", "Lost", "Do not contact"]);
export const WARM_VIEWS = 2, MAX_CLAIMS = 5;

/** Record one signal on a lead. Returns {__skip:true} when there is nothing to save. */
export function record(l, { t, id, name, contact }, now = new Date()) {
  const seen = l.demoSeen || [], key = `${t}:${id}`, iso = now.toISOString();
  if (t !== "claim" && (seen.includes(key) || seen.length >= 60)) return { __skip: true };
  const claims = l.demoClaims || 0;
  if (t === "claim" && claims >= MAX_CLAIMS) return { __skip: true, full: true };
  if (t !== "claim") l.demoSeen = [...seen, key];
  const field = { view: "demoViews", click: "demoClicks", claim: "demoClaims" }[t];
  l[field] = (l[field] || 0) + 1;
  const say = (note) => l.history.unshift({ at: iso, by: "Demo page", type: "edit", note });
  l.history = l.history || [];
  say(t === "view" ? `Demo visit ${l.demoViews}` : t === "click" ? "Tapped \"Claim this site\"" : `Claimed the demo: ${name}, ${contact}`);
  l.lastDemoSignal = iso; l.updated = iso;
  if (OVER.has(l.stage)) return {};
  if (!l.warm && (t !== "view" || l.demoViews >= WARM_VIEWS)) { l.warm = iso; say("Warm: this owner is looking at the demo"); }
  if (t === "claim") {
    if (!l.ownerName) l.ownerName = name;
    if (!l.ownerEmail && /^\S+@\S+\.\S+$/.test(contact)) l.ownerEmail = contact;
    l.nextAction = "Claimed the demo: answer today"; l.nextDate = now.toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
  }
  return {};
}
