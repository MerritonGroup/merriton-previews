#!/usr/bin/env python3
"""Regenerate the private rep home base: hub/index.html and hub/login/index.html.

Same inputs as build_hub.py:
  tools/hub_leads.json  [{name, city, phone, slug, stage, rep}]
  tools/reps.json       [{name, email, standard, premium}]
The pages are only reachable after a rep logs in (netlify/edge-functions/hub-gate.js).
Run from anywhere: python3 tools/build_home.py
"""
import json, html, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
HIDE = {"Lost", "Do not contact", "Won (paid)"}
leads = [l for l in json.loads((ROOT / "tools/hub_leads.json").read_text()) if l.get("stage") not in HIDE]
reps = json.loads((ROOT / "tools/reps.json").read_text())
e = lambda s: html.escape(str(s), quote=True)
j = lambda o: json.dumps(o, ensure_ascii=False).replace("</", "<\\/")

LEADS = [{"name": l["name"], "city": l["city"], "phone": l["phone"], "slug": l["slug"],
          "stage": l.get("stage", ""), "rep": l.get("rep", "")} for l in leads]
LINKS = {r["name"]: {"standard": r["standard"], "premium": r["premium"]} for r in reps}
PLAYBOOK = "https://claude.ai/artifact/X6A1FBaxaFTzhqX5kw3oRZ"

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
[hidden]{display:none!important}
:root{--ink:#0b1220;--ink2:#334155;--mut:#64748b;--line:#e5e9f0;--bg:#f4f6fa;--card:#fff;--acc:#0f766e;--acc2:#14b8a6;--gold:#f59e0b;--red:#dc2626;--blue:#2563eb;--r:18px}
html{-webkit-text-size-adjust:100%}
body{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",sans-serif;background:var(--bg);color:var(--ink);line-height:1.5;padding-bottom:96px}
a{color:inherit}
button,input,select,textarea{font:inherit;color:inherit}
.hero{background:radial-gradient(120% 140% at 0% 0%,#134e4a 0%,#0b1220 55%) ;color:#fff;padding:20px 18px 64px}
.bar{max-width:880px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:12px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:.2px}
.logo{width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,var(--acc2),#0ea5e9);display:grid;place-items:center;font-weight:900;color:#06201d}
.brand small{display:block;font-weight:600;opacity:.6;font-size:12px;letter-spacing:.4px;text-transform:uppercase}
.out{font-size:13px;opacity:.75;text-decoration:none;border:1px solid rgba(255,255,255,.25);padding:6px 12px;border-radius:999px}
.hi{max-width:880px;margin:22px auto 0}
.hi h1{font-size:28px;line-height:1.15;letter-spacing:-.3px}
.hi p{opacity:.7;margin-top:4px}
.stats{max-width:880px;margin:-44px auto 0;padding:0 14px;display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.stat{background:var(--card);border-radius:16px;padding:14px;box-shadow:0 6px 24px rgba(11,18,32,.08)}
.stat b{display:block;font-size:26px;line-height:1.1}
.stat span{font-size:12px;color:var(--mut);font-weight:600}
.stat.g b{color:var(--acc)}.stat.y b{color:#b45309}.stat.bl b{color:var(--blue)}
.tabs{position:sticky;top:0;z-index:20;background:rgba(244,246,250,.92);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);padding:12px 14px;margin-top:6px}
.tabs div{max-width:880px;margin:0 auto;display:grid;grid-template-columns:repeat(4,1fr);gap:4px;background:#e6eaf1;border-radius:14px;padding:4px}
.tabs button{border:0;background:none;padding:10px 6px;border-radius:11px;font-weight:700;font-size:14px;color:var(--ink2);cursor:pointer}
.tabs button.on{background:#fff;color:var(--ink);box-shadow:0 1px 4px rgba(11,18,32,.12)}
main{max-width:880px;margin:0 auto;padding:4px 14px}
.panel{display:none}.panel.on{display:block;animation:fade .2s ease}
@keyframes fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.card{background:var(--card);border-radius:var(--r);padding:20px;box-shadow:0 1px 3px rgba(11,18,32,.06);margin-bottom:14px}
h2{font-size:20px;letter-spacing:-.2px}
.sub{color:var(--mut);font-size:14px;margin:2px 0 16px}
.tools{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}
.tools input{flex:1;min-width:160px}
.chipset{display:flex;gap:6px}
.chipset button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:8px 14px;font-weight:700;font-size:13px;cursor:pointer}
.chipset button.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.lead{display:grid;grid-template-columns:1fr auto;gap:10px;align-items:center;padding:14px 0;border-top:1px solid var(--line)}
.lead:first-child{border-top:0}
.lead h3{font-size:16px}
.meta{font-size:13px;color:var(--mut);display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:2px}
.tag{font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px;letter-spacing:.2px}
.tag.open{background:#dcfce7;color:#166534}.tag.mine{background:#dbeafe;color:#1e40af}.tag.taken{background:#fef3c7;color:#92400e}
.acts{display:flex;gap:6px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:0;border-radius:12px;padding:10px 14px;font-weight:800;font-size:14px;text-decoration:none;cursor:pointer;white-space:nowrap}
.btn.call{background:var(--acc);color:#fff}.btn.ghost{background:#eef2f7;color:var(--ink)}
.btn.big{width:100%;padding:16px;font-size:16px;border-radius:14px;background:linear-gradient(135deg,var(--acc),#0d9488);color:#fff;box-shadow:0 8px 20px rgba(15,118,110,.25)}
.btn.big:disabled{opacity:.6}
.btn svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.empty{color:var(--mut);text-align:center;padding:24px 0;font-size:14px}
form{display:grid;gap:14px}
label{display:grid;gap:6px;font-weight:700;font-size:14px}
label small{font-weight:500;color:var(--mut)}
input,select,textarea{width:100%;padding:13px 14px;border:1.5px solid var(--line);border-radius:12px;background:#fff;font-size:16px;outline:none;transition:border .15s}
input:focus,select:focus,textarea:focus{border-color:var(--acc2)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.outs{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.outs label{display:block;cursor:pointer}
.outs input{position:absolute;opacity:0;pointer-events:none}
.outs span{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;padding:14px 8px;border:1.5px solid var(--line);border-radius:14px;font-size:13px;font-weight:800;background:#fff;transition:all .15s}
.outs i{font-style:normal;font-size:22px;line-height:1}
.outs input:checked+span{border-color:var(--acc);background:#f0fdfa;color:#0f5f58;box-shadow:0 0 0 3px rgba(20,184,166,.15)}
.outs input:focus-visible+span{outline:2px solid var(--acc2)}
.more{display:none;gap:12px}.more.on{display:grid}
.note{font-size:13px;background:#fffbeb;border:1px solid #fde68a;color:#78350f;border-radius:12px;padding:10px 12px}
.build{display:none;margin-top:16px;border:1.5px solid var(--line);border-radius:16px;padding:16px}
.build.on{display:block}
.steps{display:grid;gap:10px;margin:12px 0}
.step{display:flex;align-items:center;gap:10px;font-weight:700;font-size:14px;color:var(--mut)}
.dot{width:22px;height:22px;border-radius:50%;border:2px solid var(--line);flex:none;display:grid;place-items:center;font-size:12px}
.step.doing{color:var(--ink)}.step.doing .dot{border-color:var(--acc2);border-top-color:transparent;animation:spin 1s linear infinite}
.step.done{color:var(--acc)}.step.done .dot{background:var(--acc);border-color:var(--acc);color:#fff}
@keyframes spin{to{transform:rotate(360deg)}}
.ready{display:none;gap:8px;grid-template-columns:1fr 1fr 1fr}.ready.on{display:grid}
.linkbox{font-size:13px;word-break:break-all;background:#f8fafc;border-radius:10px;padding:10px;margin:8px 0;color:var(--ink2)}
.pay{display:grid;gap:10px}
.payrow{display:flex;justify-content:space-between;align-items:center;gap:10px;border:1.5px solid var(--line);border-radius:14px;padding:14px}
.payrow b{display:block}.payrow span{font-size:13px;color:var(--mut)}
.feed{display:grid;gap:0}
.fi{display:flex;gap:12px;padding:12px 0;border-top:1px solid var(--line);font-size:14px}
.fi:first-child{border-top:0}
.fi i{font-style:normal;font-size:18px}
.fi small{display:block;color:var(--mut);font-size:12px}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(120px);background:var(--ink);color:#fff;padding:12px 18px;border-radius:14px;font-weight:700;font-size:14px;box-shadow:0 10px 30px rgba(0,0,0,.25);transition:transform .25s,opacity .25s;z-index:50;max-width:92vw;opacity:0;pointer-events:none}
.toast.on{transform:translateX(-50%) translateY(0);opacity:1}
.err{color:var(--red);font-size:14px;font-weight:600}
@media(max-width:620px){
 .stats{grid-template-columns:repeat(2,1fr)}
 .two{grid-template-columns:1fr}
 .tabs{position:fixed;top:auto;bottom:0;left:0;right:0;padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:rgba(255,255,255,.96);border-top:1px solid var(--line);margin:0}
 .tabs div{background:none;padding:0}
 .tabs button{font-size:12px;padding:8px 2px}
 .tabs button.on{background:#f0fdfa;color:var(--acc);box-shadow:none}
 .hi h1{font-size:24px}
 .lead{grid-template-columns:1fr}
 .acts .btn{flex:1}
 main{padding-top:14px}
}
"""

ICON = {
    "phone": '<svg viewBox="0 0 24 24"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
    "eye": '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    "pen": '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
}

OUTCOMES = [  # value (what the tracker reads), label, emoji
    ("Sold", "Closed", "🎉"), ("Appointment set", "Appointment", "📅"), ("Interested, sent demo", "Sent demo", "📨"),
    ("Call back later", "Call back", "🔁"), ("No answer", "No answer", "📵"), ("Not interested", "Not interested", "✋"),
]
outs = "".join(f'<label><input type="radio" name="outcome" value="{e(v)}" required><span><i>{i}</i>{e(lbl)}</span></label>' for v, lbl, i in OUTCOMES)
outs += '<label><input type="radio" name="outcome" value="Other" required><span><i>📝</i>Other</span></label>'
outs += '<label><input type="radio" name="outcome" value="Already has a website" required><span><i>🌐</i>Has a site</span></label>'
outs += '<label><input type="radio" name="outcome" value="Do not contact" required><span><i>⛔</i>Do not call</span></label>'
lead_opts = "".join(f'<option value="{e(l["name"])}">' for l in LEADS)

PAGE = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0b1220"><title>Home base | Merriton reps</title>
<style>{CSS}</style></head><body>
<header class="hero"><div class="bar"><div class="brand"><div class="logo">M</div><div>Merriton<small>Rep home base</small></div></div><a class="out" href="/hub/logout">Log out</a></div>
<div class="hi"><h1 id="hello">Let's book some calls.</h1><p id="today"></p></div></header>
<section class="stats" aria-label="Your numbers today on this device">
<div class="stat"><b id="sCalls">0</b><span>Calls today</span></div>
<div class="stat bl"><b id="sAppts">0</b><span>Appointments</span></div>
<div class="stat g"><b id="sClosed">0</b><span>Closed</span></div>
<div class="stat y"><b id="sOpen">0</b><span>Leads to call</span></div></section>
<nav class="tabs"><div role="tablist">
<button class="on" data-tab="list">Call list</button><button data-tab="log">Log a call</button><button data-tab="demo">New demo</button><button data-tab="me">My stuff</button></div></nav>
<main>
<section class="panel on" id="list"><div class="card"><h2>Who to call</h2><p class="sub">Call open leads or yours. Skip ones claimed by another rep. Send the demo link only after the owner says yes.</p>
<div class="tools"><input id="q" type="search" placeholder="Search business or town"><div class="chipset" id="filt"><button class="on" data-f="all">All</button><button data-f="open">Open</button><button data-f="mine">Mine</button></div></div>
<div id="leads"></div></div></section>

<section class="panel" id="log"><div class="card"><h2>Log a call</h2><p class="sub">Takes 20 seconds. Every entry goes straight to head office.</p>
<form name="rep-call-log" id="callForm" data-netlify="true" netlify-honeypot="hp"><input type="hidden" name="form-name" value="rep-call-log"><p hidden><input name="hp"></p>
<input type="hidden" name="rep" class="repf">
<label>Lead name <small>pick from the list or type a new one</small><input name="business" list="leadNames" required autocomplete="off" placeholder="e.g. Max Auto Service"><datalist id="leadNames">{lead_opts}</datalist></label>
<div><label style="margin-bottom:8px">What happened?</label><div class="outs">{outs}</div></div>
<div class="more" id="mSold"><div class="two"><label>Package<select name="package"><option>Standard $900</option><option>Premium $1,200</option></select></label><label>Paid yet?<select name="paid"><option>Yes, they paid with my link</option><option>Not yet, link sent</option></select></label></div>
<p class="note">Send your payment link from <b>My stuff</b>. Never take card numbers over the phone.</p></div>
<div class="more" id="mAppt"><div class="two"><label>Appointment date<input type="date" name="appt_date"></label><label>Time<input type="time" name="appt_time"></label></div></div>
<div class="more" id="mBack"><label>Call back on<input type="date" name="callback_date"></label></div>
<div class="two"><label>Owner's name<input name="owner_name" autocomplete="off"></label><label>Owner's email <small>only if they said yes</small><input type="email" name="owner_email" autocomplete="off"></label></div>
<label>What happened on the call<textarea name="notes" rows="3" placeholder="Objections, what they liked, anything head office should know"></textarea></label>
<button class="btn big" type="submit">Log call</button><p class="err" id="callErr"></p></form></div></section>

<section class="panel" id="demo"><div class="card"><h2>Build a demo before you call</h2><p class="sub">Enter the business and a demo site is built for you in about 2 minutes. The link shows up here and lands in your email.</p>
<form name="rep-demo-request" id="demoForm" data-netlify="true" netlify-honeypot="hp"><input type="hidden" name="form-name" value="rep-demo-request"><p hidden><input name="hp"></p>
<input type="hidden" name="rep" class="repf">
<label>Business name<input name="business" required autocomplete="off" placeholder="As it shows on Google"></label>
<div class="two"><label>Business phone<input name="business_phone" type="tel" required placeholder="403-555-0123"></label><label>Town<input name="town" required placeholder="e.g. Brooks"></label></div>
<label>Trade<select name="trade"><option>Plumbing / heating</option><option>Roofing / exteriors</option><option>Auto repair</option><option>HVAC</option><option>Electrical</option><option>Landscaping</option><option>Other</option></select></label>
<label>Services <small>optional, comma separated, only what they list publicly</small><input name="services" placeholder="Drain cleaning, water heaters, renos"></label>
<input type="hidden" name="notes" value="Instant build from home base">
<p class="note">Check Google first: only build for businesses with no website. Demos show only what you enter here, never made-up ratings or claims.</p>
<button class="btn big" type="submit" id="demoBtn">Build my demo</button><p class="err" id="demoErr"></p></form>
<div class="build" id="build"><b id="bName"></b><div class="steps">
<div class="step" id="st1"><span class="dot"></span>Request received</div><div class="step" id="st2"><span class="dot"></span>Building the site</div><div class="step" id="st3"><span class="dot"></span>Going live</div></div>
<div class="linkbox" id="bLink"></div><div class="ready" id="bReady"><a class="btn call" id="bOpen" target="_blank">{ICON['eye']}Open</a><button class="btn ghost" id="bCopy" type="button">Copy</button><a class="btn ghost" id="bText">Text it</a></div></div></div></section>

<section class="panel" id="me"><div class="card"><h2>Your payment links</h2><p class="sub">Every sale through your links is credited to you automatically. 25% commission once the payment clears.</p><div class="pay" id="pay"></div></div>
<div class="card"><h2>Your recent activity</h2><p class="sub">On this device.</p><div class="feed" id="feed"></div></div>
<div class="card"><h2>Help</h2><p class="sub" style="margin:0">Scripts and objections: <a href="{PLAYBOOK}" target="_blank"><b>Sales playbook</b></a>. Questions: call or text <a href="tel:+15873660999"><b>587-366-0999</b></a>.</p></div></section>
</main>
<form name="rep-sale" data-netlify="true" netlify-honeypot="hp" hidden><input name="form-name" value="rep-sale"><input name="hp"><input name="rep"><input name="business"><input name="package"><input name="paid"><input name="owner_name"><input name="owner_email"><textarea name="notes"></textarea></form>
<div class="toast" id="toast"></div>
<script>
const LEADS={j(LEADS)}, LINKS={j(LINKS)}, SITE="https://merriton-previews.netlify.app";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}}[c]));
const tel=p=>"+1"+String(p).replace(/\\D/g,"").slice(-10);
let ME="", filter="all";
const store={{get(){{try{{return JSON.parse(localStorage.getItem("mhub_feed")||"[]")}}catch{{return[]}}}},add(x){{const a=[x,...store.get()].slice(0,60);localStorage.setItem("mhub_feed",JSON.stringify(a))}}}};
function toast(t){{const el=$("#toast");el.textContent=t;el.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove("on"),2600)}}
function show(tab){{$$(".tabs button").forEach(b=>b.classList.toggle("on",b.dataset.tab===tab));$$(".panel").forEach(p=>p.classList.toggle("on",p.id===tab));scrollTo({{top:0,behavior:"smooth"}})}}
$$(".tabs button").forEach(b=>b.onclick=()=>show(b.dataset.tab));
function renderLeads(){{
  const q=$("#q").value.trim().toLowerCase();
  const rows=LEADS.filter(l=>(!q||(l.name+" "+l.city).toLowerCase().includes(q))&&(filter==="all"||(filter==="open"&&!l.rep)||(filter==="mine"&&l.rep===ME)));
  $("#leads").innerHTML=rows.length?rows.map(l=>{{
    const tag=!l.rep?'<span class="tag open">Open</span>':l.rep===ME?'<span class="tag mine">Yours</span>':`<span class="tag taken">${{esc(l.rep)}}</span>`;
    return `<div class="lead"><div><h3>${{esc(l.name)}}</h3><div class="meta">${{esc(l.city)}} · ${{esc(l.phone)}} ${{tag}}</div></div>
    <div class="acts"><a class="btn call" href="tel:${{tel(l.phone)}}">{ICON['phone']}Call</a><a class="btn ghost" href="${{SITE}}/${{encodeURIComponent(l.slug)}}/" target="_blank">{ICON['eye']}Demo</a><button class="btn ghost" data-log="${{esc(l.name)}}">{ICON['pen']}Log</button></div></div>`}}).join(""):'<p class="empty">No leads match. Build a demo for a new one in New demo.</p>';
  $$("[data-log]").forEach(b=>b.onclick=()=>{{$("#callForm [name=business]").value=b.dataset.log;show("log")}});
  $("#sOpen").textContent=LEADS.filter(l=>!l.rep||l.rep===ME).length;
}}
$("#q").oninput=renderLeads;
$$("#filt button").forEach(b=>b.onclick=()=>{{$$("#filt button").forEach(x=>x.classList.toggle("on",x===b));filter=b.dataset.f;renderLeads()}});
function renderMe(){{
  const L=LINKS[ME];
  $("#pay").innerHTML=L?[["Standard","$900",L.standard],["Premium","$1,200",L.premium]].map(([n,p,u])=>`<div class="payrow"><div><b>${{n}} ${{p}}</b><span>Your personal checkout link</span></div><button class="btn ghost" data-copy="${{esc(u)}}">Copy</button></div>`).join(""):'<p class="empty">Your links are being set up. Ask head office.</p>';
  $$("[data-copy]").forEach(b=>b.onclick=()=>copy(b.dataset.copy));
  const today=new Date().toDateString(), f=store.get(), t=f.filter(x=>new Date(x.at).toDateString()===today&&x.kind==="call");
  $("#sCalls").textContent=t.length;$("#sAppts").textContent=t.filter(x=>x.outcome==="Appointment set").length;$("#sClosed").textContent=t.filter(x=>x.outcome==="Sold").length;
  const icon={{Sold:"🎉","Appointment set":"📅","Interested, sent demo":"📨","Call back later":"🔁","No answer":"📵","Not interested":"✋"}};
  $("#feed").innerHTML=f.length?f.slice(0,15).map(x=>`<div class="fi"><i>${{x.kind==="demo"?"🛠️":(icon[x.outcome]||"📝")}}</i><div><b>${{esc(x.business)}}</b> · ${{esc(x.kind==="demo"?"Demo built":x.outcome)}}<small>${{new Date(x.at).toLocaleString([], {{weekday:"short",hour:"numeric",minute:"2-digit"}})}}</small></div></div>`).join(""):'<p class="empty">Nothing yet today. Your first call is the hardest one.</p>';
}}
function copy(u){{navigator.clipboard?.writeText(u).then(()=>toast("Link copied"),()=>prompt("Copy this link",u))}}
async function post(form,extra){{
  const fd=new FormData(form);if(extra)for(const[k,v]of Object.entries(extra))fd.set(k,v);
  const r=await fetch("/",{{method:"POST",headers:{{"Content-Type":"application/x-www-form-urlencoded"}},body:new URLSearchParams(fd).toString()}});
  if(!r.ok)throw new Error("Couldn't save. Check your signal and try again.");
}}
// Call log
const callForm=$("#callForm");
callForm.addEventListener("change",()=>{{const o=(callForm.outcome||{{}}).value;$("#mSold").classList.toggle("on",o==="Sold");$("#mAppt").classList.toggle("on",o==="Appointment set");$("#mBack").classList.toggle("on",o==="Call back later")}});
callForm.onsubmit=async ev=>{{
  ev.preventDefault();$("#callErr").textContent="";const btn=callForm.querySelector("button[type=submit]");btn.disabled=true;
  try{{
    const o=callForm.outcome.value;
    await post(callForm);
    if(o==="Sold"){{const s=document.forms["rep-sale"];["rep","business","package","paid","owner_name","owner_email","notes"].forEach(k=>s[k].value=callForm[k].value);await post(s)}}
    store.add({{kind:"call",business:callForm.business.value,outcome:o,at:Date.now()}});
    toast(o==="Sold"?"Closed! Nice work. 🎉":o==="Appointment set"?"Appointment logged 📅":"Call logged");
    callForm.reset();$$(".more").forEach(m=>m.classList.remove("on"));renderMe();
  }}catch(err){{$("#callErr").textContent=err.message}}finally{{btn.disabled=false}}
}};
// Instant demo
const demoForm=$("#demoForm");
function step(n,state){{const el=$("#st"+n);el.className="step "+state;el.querySelector(".dot").textContent=state==="done"?"✓":""}}
demoForm.onsubmit=async ev=>{{
  ev.preventDefault();$("#demoErr").textContent="";const btn=$("#demoBtn");btn.disabled=true;btn.textContent="Starting…";
  const v=k=>demoForm[k].value.trim(), name=v("business");
  try{{
    post(demoForm).catch(()=>{{}}); // record for head office either way
    const r=await fetch("/hub/api/demo",{{method:"POST",headers:{{"Content-Type":"application/json"}},body:JSON.stringify({{business:name,phone:v("business_phone"),town:v("town"),trade:v("trade"),services:v("services")}})}});
    const d=await r.json().catch(()=>({{}}));
    if(r.status===401){{location.href="/hub/login/";return}}
    if(!r.ok)throw new Error(d.error||"Couldn't start the build.");
    $("#build").classList.add("on");$("#bName").textContent=name;$("#bLink").textContent=d.url;$("#bReady").classList.remove("on");
    step(1,"done");step(2,d.ready?"done":"doing");step(3,d.ready?"done":"");
    const done=()=>{{step(2,"done");step(3,"done");$("#bReady").classList.add("on");$("#bOpen").href=d.url;$("#bCopy").onclick=()=>copy(d.url);
      $("#bText").href="sms:?&body="+encodeURIComponent("Here's the website preview we built for "+name+": "+d.url);
      store.add({{kind:"demo",business:name,at:Date.now()}});renderMe();toast(d.existed?"This demo already exists. Link ready.":"Your demo is live 🚀")}};
    if(d.ready)return done();
    const t0=Date.now();
    (async function poll(){{
      if(Date.now()-t0>25e3)step(3,"doing");
      const h=await fetch("/"+d.slug+"/",{{method:"HEAD",cache:"no-store"}}).catch(()=>null);
      if(h&&h.ok)return done();
      if(Date.now()-t0>8*60e3){{$("#demoErr").textContent="Still building. We'll email you the link when it's live.";return}}
      setTimeout(poll,5000);
    }})();
    demoForm.reset();
  }}catch(err){{$("#demoErr").textContent=err.message}}finally{{btn.disabled=false;btn.textContent="Build my demo"}}
}};
// Who am I
(async()=>{{
  const h=new Date().getHours();
  $("#today").textContent=new Date().toLocaleDateString([], {{weekday:"long",month:"long",day:"numeric"}});
  try{{const r=await fetch("/hub/me",{{cache:"no-store"}});if(r.ok){{ME=(await r.json()).rep||""}}}}catch{{}}
  $$(".repf").forEach(i=>i.value=ME);
  if(ME)$("#hello").textContent=(h<12?"Good morning":h<17?"Good afternoon":"Good evening")+", "+ME.split(" ")[0]+".";
  renderLeads();renderMe();
}})();
</script></body></html>"""

opts = "".join(f"<option>{e(r['name'])}</option>" for r in reps)
LOGIN = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#0b1220"><title>Log in | Merriton reps</title>
<style>*{{box-sizing:border-box;margin:0;padding:0}}body{{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh;display:grid;place-items:center;padding:20px;
background:radial-gradient(120% 120% at 0% 0%,#134e4a 0%,#0b1220 60%);color:#0b1220}}
.box{{width:100%;max-width:380px;background:#fff;border-radius:22px;padding:28px;box-shadow:0 20px 60px rgba(0,0,0,.35)}}
.logo{{width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,#14b8a6,#0ea5e9);display:grid;place-items:center;font-weight:900;font-size:20px;color:#06201d;margin-bottom:16px}}
h1{{font-size:22px}}p{{color:#64748b;font-size:14px;margin:4px 0 20px}}form{{display:grid;gap:14px}}label{{display:grid;gap:6px;font-weight:700;font-size:14px}}
select,input{{width:100%;padding:13px 14px;border:1.5px solid #e5e9f0;border-radius:12px;font:inherit;font-size:16px;background:#fff}}input{{letter-spacing:4px}}
button{{border:0;border-radius:14px;padding:15px;font:inherit;font-weight:800;font-size:16px;color:#fff;background:linear-gradient(135deg,#0f766e,#0d9488);cursor:pointer}}
.err{{display:none;background:#fef2f2;color:#991b1b;font-size:14px;font-weight:600;padding:10px 12px;border-radius:10px}}</style></head><body>
<div class="box"><div class="logo">M</div><h1>Merriton rep home base</h1><p>Log in with your name and the PIN head office gave you.</p>
<form method="POST" action="/hub/login/"><div class="err" id="err">That name and PIN don't match. Try again, or text 587-366-0999.</div>
<label>Your name<select name="rep" required><option value="">Choose…</option>{opts}</select></label>
<label>PIN<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required></label>
<button type="submit">Log in</button></form></div>
<script>if(location.search.includes("e=1"))document.getElementById("err").style.display="block"</script></body></html>"""

(ROOT / "hub").mkdir(exist_ok=True)
(ROOT / "hub/login").mkdir(exist_ok=True)
(ROOT / "hub/index.html").write_text(PAGE)
(ROOT / "hub/login/index.html").write_text(LOGIN)
print("built hub/ with", len(LEADS), "leads and", len(reps), "reps")
