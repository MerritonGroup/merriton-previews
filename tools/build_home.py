#!/usr/bin/env python3
"""Regenerate the private rep home base: hub/index.html and hub/login/index.html.

Page parts live in tools/hub_src (style.css, body.html, app.js). Leads are NOT in the page:
it loads them after login from the CRM API (netlify/functions/crm-api.mjs, Netlify Blobs).
tools/reps.json gives the payment links; the login list comes from tools/reps.json too.
Run from anywhere: python3 tools/build_home.py
"""
import json, html, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
reps = json.loads((ROOT / "tools/reps.json").read_text())
e = lambda s: html.escape(str(s), quote=True)
j = lambda o: json.dumps(o, ensure_ascii=False).replace("</", "<\\/")

# "care" (the Care Plus link) and "setup"/"seo" (Google Setup, Local SEO) are optional: the hub hides each one until a rep has a link for it.
LINKS = {r["name"]: {k: r[k] for k in ("standard", "premium", "care", "setup", "seo", "crm", "crmpro") if r.get(k)} for r in reps}
PLAYBOOK = "/starter/#playbook"  # reps can't open head office's claude.ai pages
# House checkout links, used for any rep without their own. The home base tags each with the rep's name (netlify/lib/links.mjs).
HOUSE = {"standard": "https://buy.stripe.com/00w3cu51e25pbNAfdY9MY02", "premium": "https://buy.stripe.com/eVqdR89hudO77xk4zk9MY03",
         "care": "https://buy.stripe.com/5kQ4gy3Xa5hBdVI9TE9MY06", "setup": "https://buy.stripe.com/bJe9AS79mh0j9Fse9U9MY07", "seo": "https://buy.stripe.com/28E28q79m5hBbNA2rc9MY09",
         # "crm" is Website + CRM ($900, then $99 a month), "crmpro" is Everything ($1,200, then $99 a month). One house link for everyone, tagged with the rep.
         "crm": "https://buy.stripe.com/8x2eVc3XaeSbbNA1n89MY0d", "crmpro": "https://buy.stripe.com/fZu5kCbpCaBVg3Q9TE9MY0e"}

SRC = ROOT / "tools/hub_src"
FAV = '<link rel="icon" href="/brand/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/brand/merriton-mark.svg"><link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">'
CSS = (SRC / "style.css").read_text()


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
outs += '<label><input type="radio" name="outcome" value="Has a site, wants Google check" required><span><i>🔎</i>Wants Google check</span></label>'
outs += '<label><input type="radio" name="outcome" value="Do not contact" required><span><i>⛔</i>Do not call</span></label>'

STAGES = ["New", "Contacted", "Call back", "Appointment", "Demo sent", "Won", "Lost", "Do not contact"]
body = (SRC / "body.html").read_text()
body = (body.replace("__OUTS__", outs).replace("__OUTS2__", outs).replace("__EYE__", ICON["eye"]).replace("__PLAYBOOK__", PLAYBOOK)
        .replace("__STAGES__", "".join(f"<option>{s}</option>" for s in STAGES)))
js = (SRC / "app.js").read_text().replace("__LINKS__", j(LINKS)).replace("__HOUSE__", j(HOUSE)).replace("__PHONE__", ICON["phone"]).replace("__EYE__", ICON["eye"])
PAGE = ("""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#000000"><title>Home base | Merriton reps</title>
""" + FAV + "<style>" + CSS + "</style></head><body>\n" + body + "<script>\n" + js + "</script></body></html>")

opts = "".join(f"<option>{e(r['name'])}</option>" for r in reps)
LOGIN = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#000000"><title>Log in | Merriton reps</title>{FAV}
<style>@font-face{{font-family:"Geist";src:url(/assets/fonts/geist.woff2) format("woff2");font-weight:100 900;font-display:swap}}*{{box-sizing:border-box;margin:0;padding:0}}body{{font-family:"Geist",ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh;display:grid;place-items:center;padding:20px;color:#f5f5f5;
background:#000}}
.box{{position:relative;width:100%;max-width:380px;background:#111;border:1px solid #2a2a2a;border-radius:20px;padding:28px;box-shadow:0 30px 80px rgba(0,0,0,.55),inset 0 1px 0 #ffffff0d}}
.box:after{{content:"";position:absolute;left:28px;right:28px;top:0;height:1px;background:none}}
.logo{{width:44px;height:44px;border-radius:12px;display:block;margin-bottom:16px}}.k{{font:600 11px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:#929292;margin-bottom:8px}}
h1{{font-size:22px;letter-spacing:-.01em}}p{{color:#929292;font-size:14px;margin:6px 0 22px}}form{{display:grid;gap:14px}}label{{display:grid;gap:6px;font-weight:600;font-size:13px;color:#c2c2c2}}
input{{width:100%;padding:13px 14px;border:1px solid #383838;border-radius:12px;font:inherit;font-size:16px;background:#0a0a0a;color:#f5f5f5}}input:focus{{outline:none;border-color:#ffffff;box-shadow:0 0 0 3px #ffffff26}}input[name=pin]{{letter-spacing:4px}}
button{{border:0;border-radius:999px;padding:15px;font:inherit;font-weight:600;font-size:16px;color:#0a0a0a;background:#fff;cursor:pointer;margin-top:4px}}
.err{{display:none;background:#3b1212;border:1px solid #7f1d1d;color:#fecaca;font-size:14px;font-weight:600;padding:10px 12px;border-radius:10px}}</style></head><body>
<div class="box"><img class="logo" src="/brand/merriton-mark.svg" alt="Merriton"><div class="k">Merriton · home base</div><h1>Welcome aboard</h1><p>Log in with your name and the PIN head office gave you.</p>
<form method="POST" action="/hub/login/"><div class="err" id="err">That name and PIN don't match. Try again, or text 587-366-0999.</div>
<label>Your name<input name="rep" required autocomplete="username" autocapitalize="words"></label>
<label>PIN<input name="pin" type="password" inputmode="numeric" autocomplete="current-password" required></label>
<button type="submit">Log in</button></form></div>
<script>if(location.search.includes("e=1"))document.getElementById("err").style.display="block"</script></body></html>"""

(ROOT / "hub").mkdir(exist_ok=True)
(ROOT / "hub/login").mkdir(exist_ok=True)
(ROOT / "hub/index.html").write_text(PAGE)
(ROOT / "hub/login/index.html").write_text(LOGIN)
(ROOT / "hub/owner.js").write_text((SRC / "owner.js").read_text())  # owners only: the edge gate 404s /hub/owner* for reps
(ROOT / "hub/owner-visits.js").write_text((SRC / "visits.js").read_text())  # in-person visits tab, also owners only
(ROOT / "hub/owner-marketing.js").write_text((SRC / "marketing.js").read_text())  # Marketing and Social tabs, also owners only
(ROOT / "hub/owner-charts.js").write_text((SRC / "charts.js").read_text())  # charts on the Marketing and Revenue tabs, also owners only
(ROOT / "hub/owner-sales.js").write_text((SRC / "sales.js").read_text())  # Sales and Growth tabs, also owners only
(ROOT / "hub/owner-founder.js").write_text((SRC / "founder.js").read_text())  # Hot Work, Austin's own tab: the edge gate serves it to Austin only
# Sales school: course words (school_data.js) + the page that runs it (school.js), loaded when the School tab is opened.
(ROOT / "hub/school.js").write_text((SRC / "school_data.js").read_text() + (SRC / "school.js").read_text())
# Call script with the pushback side bar: words (script_data.js) + page (script.js), loaded when the Script tab is opened.
(ROOT / "hub/script.js").write_text((SRC / "script_data.js").read_text() + (SRC / "script.js").read_text())
(ROOT / "hub/calendar.js").write_text((SRC / "calendar.js").read_text())  # Calendar: loaded right after login, for everyone
# Nu/Gen tab: loaded when it is opened.
(ROOT / "hub/nugen.js").write_text((SRC / "nugen.js").read_text())
print("built hub/ for", len(reps), "reps")
