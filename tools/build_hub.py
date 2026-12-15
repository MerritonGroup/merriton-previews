#!/usr/bin/env python3
"""Regenerate rep/index.html from tools/hub_leads.json and tools/reps.json.

hub_leads.json: [{name, city, phone, slug, stage, rep}]  (sync from the tracker's Pipeline)
reps.json:      [{name, email, standard, premium}]       (one entry per active rep)
Leads whose stage is Lost, Do not contact or Won (paid) are hidden.
Run from the repo root: python3 tools/build_hub.py
"""
import json, html, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
B = "https://merriton-previews.netlify.app"
HIDE = {"Lost", "Do not contact", "Won (paid)"}
leads = [l for l in json.loads((ROOT/"tools/hub_leads.json").read_text()) if l.get("stage") not in HIDE]
reps = json.loads((ROOT/"tools/reps.json").read_text())
e = lambda s: html.escape(str(s), quote=True)
def row(l):
    tag = f'<em class="mine" data-rep="{e(l["rep"])}">Claimed: {e(l["rep"])}</em>' if l.get("rep") else '<em class="open">Open</em>'
    tel = "+1" + "".join(c for c in l["phone"] if c.isdigit())
    return (f'<tr><td><b>{e(l["name"])}</b><br><span>{e(l["city"])} · {e(l.get("stage",""))}</span><br>{tag}</td>'
            f'<td><a href="tel:{tel}">{e(l["phone"])}</a></td>'
            f'<td><a href="{B}/{e(l["slug"])}/" target="_blank">Open demo</a>'
            f'<button type="button" onclick="cp(\'{B}/{e(l["slug"])}/\',this)">Copy link</button></td></tr>')
rows = "".join(row(l) for l in leads)
bopts = "".join(f"<option>{e(l['name'])}</option>" for l in leads)
ropts = "".join(f"<option>{e(r['name'])}</option>" for r in reps)
links = json.dumps({r["name"]: {"standard": r["standard"], "premium": r["premium"]} for r in reps})
repsel = f'<label>Your name<select required name="rep" class="rep"><option value="">Choose…</option>{ropts}</select></label>'
page = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Rep Hub | Merriton Digital Group</title>
<style>
*{{box-sizing:border-box;margin:0;padding:0}}body{{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#f1f5f9;color:#0f172a;line-height:1.5}}
.top{{background:#0f172a;color:#fff;padding:22px 18px}}.top h1{{font-size:24px}}.top p{{opacity:.75;font-size:14px}}
.who{{margin-top:10px}}.who select{{padding:8px 10px;border-radius:8px;border:0;font:inherit}}
nav{{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid #e2e8f0;display:flex;gap:6px;padding:8px;overflow-x:auto}}
nav a{{flex:1;text-align:center;white-space:nowrap;text-decoration:none;font-weight:700;font-size:14px;padding:10px;border-radius:10px;background:#f1f5f9;color:#0f172a}}
section{{max-width:720px;margin:16px auto;background:#fff;border-radius:16px;padding:18px}}h2{{font-size:19px;margin-bottom:4px}}.sub{{color:#64748b;font-size:14px;margin-bottom:14px}}
table{{width:100%;border-collapse:collapse;font-size:14px}}td{{padding:10px 4px;border-top:1px solid #e2e8f0;vertical-align:top}}td span{{color:#64748b;font-size:12px}}td a{{color:#0284c7;font-weight:700}}
td button{{display:block;margin-top:4px;font-size:12px;padding:4px 8px;border:1px solid #cbd5e1;background:#fff;border-radius:6px}}
em{{font-style:normal;font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;display:inline-block;margin-top:4px}}.open{{background:#dcfce7;color:#166534}}.mine{{background:#fef3c7;color:#92400e}}.mine.me{{background:#dbeafe;color:#1e40af}}
form{{display:grid;gap:12px}}label{{display:grid;gap:5px;font-weight:600;font-size:14px}}input,select,textarea{{padding:12px;border:1px solid #cbd5e1;border-radius:10px;font:inherit;width:100%;background:#fff}}
button[type=submit]{{background:#0ea5e9;color:#fff;border:0;padding:15px;border-radius:12px;font-weight:800;font-size:16px}}
.two{{display:grid;grid-template-columns:1fr 1fr;gap:12px}}.pay a{{display:block;background:#f0f9ff;border:1px solid #7dd3fc;border-radius:12px;padding:12px;margin-bottom:8px;color:#0369a1;font-weight:700;text-decoration:none}}
@media(max-width:560px){{.two{{grid-template-columns:1fr}}section{{border-radius:0;margin:10px 0}}}}
</style></head><body>
<div class="top"><h1>Merriton Rep Hub</h1><p>Your leads, demos, call log and sales in one place.</p>
<div class="who">I am: <select id="me"><option value="">Choose your name…</option>{ropts}</select></div></div>
<nav><a href="#leads">Leads</a><a href="#call">Log a call</a><a href="#demo">Get a demo</a><a href="#sale">Log a sale</a></nav>

<section id="leads"><h2>Leads with demos ready</h2><p class="sub">Call "Open" leads or ones claimed by you. Don't call a lead another rep has claimed. Text or email the demo link only to owners who say yes. Claims update daily from the tracker.</p><table>{rows}</table></section>

<section id="call"><h2>Log a call</h2><p class="sub">After every call, about 20 seconds. Your first call on an open lead claims it for you.</p>
<form name="rep-call-log" method="POST" data-netlify="true" netlify-honeypot="hp" action="/rep/thanks/"><input type="hidden" name="form-name" value="rep-call-log"><p hidden><input name="hp"></p>
<div class="two">{repsel}<label>Business<select required name="business"><option value="">Choose…</option>{bopts}<option>Other (type in notes)</option></select></label></div>
<label>Outcome<select required name="outcome"><option value="">Choose…</option><option>No answer</option><option>Left voicemail</option><option>Call back later</option><option>Interested, sent demo</option><option>Not interested</option><option>Already has a website</option><option>Do not contact</option><option>Sold</option></select></label>
<div class="two"><label>Owner's name<input name="owner_name"></label><label>Call back on<input type="date" name="callback_date"></label></div>
<div class="two"><label>Owner's email (only if they said yes)<input type="email" name="owner_email"></label><label>Owner's mobile (only if they said yes)<input type="tel" name="owner_phone"></label></div>
<label>Notes<textarea rows="3" name="notes"></textarea></label><button type="submit">Log call</button></form></section>

<section id="demo"><h2>Get a demo built</h2><p class="sub">Found a business with no website that isn't on the list? Send it in. Requests are processed every evening, and you'll get an email when the demo is ready.</p>
<form name="rep-demo-request" method="POST" data-netlify="true" netlify-honeypot="hp" action="/rep/thanks/"><input type="hidden" name="form-name" value="rep-demo-request"><p hidden><input name="hp"></p>
<div class="two">{repsel}<label>Business name<input required name="business"></label></div>
<div class="two"><label>Business phone<input required type="tel" name="business_phone"></label><label>Town<input required name="town"></label></div>
<div class="two"><label>Trade<select name="trade"><option>Plumbing / heating</option><option>Roofing / exteriors</option><option>Auto repair</option><option>HVAC</option><option>Landscaping</option><option>Electrical</option><option>Other (type in notes)</option></select></label><label>Address (if known)<input name="address"></label></div>
<label>Services they mentioned<textarea rows="2" name="services"></textarea></label>
<label>Notes (owner's name, best time to call back)<textarea rows="2" name="notes"></textarea></label><button type="submit">Request demo</button></form></section>

<section id="sale"><h2>Log a sale</h2><p class="sub">Send the owner one of YOUR payment links below. Stripe credits the sale to you automatically. Log it here too so we can start the build right away.</p>
<div class="pay" id="paylinks"><p class="sub">Choose your name at the top to see your payment links.</p></div>
<form name="rep-sale" method="POST" data-netlify="true" netlify-honeypot="hp" action="/rep/thanks/"><input type="hidden" name="form-name" value="rep-sale"><p hidden><input name="hp"></p>
<div class="two">{repsel}<label>Business<input required name="business"></label></div>
<div class="two"><label>Package<select name="package"><option>Standard $900</option><option>Premium $1,200</option></select></label><label>Paid already?<select name="paid"><option>Yes, they paid with my link</option><option>Not yet, link sent</option></select></label></div>
<div class="two"><label>Owner's name<input name="owner_name"></label><label>Owner's email<input type="email" name="owner_email"></label></div>
<label>Notes for the build (changes they asked for)<textarea rows="3" name="notes"></textarea></label><button type="submit">Log sale</button></form></section>

<p style="text-align:center;color:#64748b;font-size:13px;padding:10px 0 30px">Questions? Call or text Austin: 587-366-0999</p>
<script>
const LINKS={links};
function cp(u,b){{navigator.clipboard.writeText(u).then(()=>{{b.textContent='Copied';setTimeout(()=>b.textContent='Copy link',1500)}})}}
const k='merriton_rep';let v='';try{{v=localStorage.getItem(k)||''}}catch(e){{}}
function setMe(n){{v=n;try{{localStorage.setItem(k,n)}}catch(e){{}}
 document.querySelectorAll('select.rep,#me').forEach(s=>s.value=n);
 document.querySelectorAll('em.mine').forEach(t=>t.classList.toggle('me',t.dataset.rep===n));
 const p=document.getElementById('paylinks');const L=LINKS[n];
 p.innerHTML=L?`<a href="${{L.standard}}" target="_blank">${{n}}: Standard $900 link</a><a href="${{L.premium}}" target="_blank">${{n}}: Premium $1,200 link</a>`:'<p class="sub">Choose your name at the top to see your payment links.</p>';}}
document.querySelectorAll('select.rep,#me').forEach(s=>s.addEventListener('change',()=>setMe(s.value)));
if(v)setMe(v);
</script></body></html>"""
(ROOT/"rep").mkdir(exist_ok=True)
(ROOT/"rep/index.html").write_text(page)
print(f"hub built: {len(leads)} leads, {len(reps)} reps")

# Keep the private home base (/hub/) in step with the same lead and rep files.
import runpy
runpy.run_path(str(ROOT / "tools/build_home.py"), run_name="__main__")
