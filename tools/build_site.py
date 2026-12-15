#!/usr/bin/env python3
"""Merriton Digital Group site builder.

One template, two modes:
  preview (default): concept banner, noindex, demo form, social preview image
  live (--live):     no banner, indexable, Netlify Forms wired to the client's email

Usage:
  python3 build_site.py leads_mh.json                 # build previews for every lead
  python3 build_site.py leads_mh.json --only bergers-plumbing --live --out clients
"""
import json, html, argparse, pathlib, urllib.parse, datetime

AGENCY = "Merriton Digital Group"
AGENCY_PHONE = "587-366-0999"
PREVIEW_BASE = "https://merriton-previews.netlify.app"

TRADE = {
    "plumbing": dict(label="plumbing & heating", cta="Request service", opts=["Repair or emergency", "Renovation or install quote", "Something else"]),
    "hvac": dict(label="heating & air", cta="Request service", opts=["Repair", "New system quote", "Maintenance"]),
    "auto": dict(label="auto repair", cta="Book an appointment", opts=["Repair or diagnosis", "Maintenance", "Something else"]),
    "roofing": dict(label="roofing & exteriors", cta="Request an estimate", opts=["Roof repair", "Replacement estimate", "Storm damage"]),
    "electrical": dict(label="electrical", cta="Request service", opts=["Repair or troubleshooting", "New install quote", "Something else"]),
    "landscaping": dict(label="landscaping", cta="Request a quote", opts=["Yard project quote", "Maintenance", "Something else"]),
    "general": dict(label="services", cta="Request service", opts=["Repair or service call", "Quote for a project", "Something else"]),
}
ICON = {  # simple stroke icons, 24x24
    "wrench": "M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z",
    "drop": "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
    "flame": "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 4 0-3 0-5 0-7z",
    "home": "M3 11l9-8 9 8M5 9v12h14V9",
    "shield": "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
    "car": "M5 16h14M6 16l1.5-6h9L18 16M7 16a2 2 0 1 0 4 0M13 16a2 2 0 1 0 4 0",
    "gauge": "M4 15a8 8 0 1 1 16 0M12 15l4-5",
    "snow": "M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9",
    "check": "M5 12l4 4 10-10",
    "phone": "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
    "pin": "M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
    "star": "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
}

def e(s): return html.escape(str(s), quote=True)
def tel(p): return "+1" + "".join(c for c in p if c.isdigit())
def svg(name, cls="i"): return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="{ICON.get(name, ICON["check"])}"/></svg>'

def build(L, live=False, client_email=""):
    t = TRADE[L["trade"]]
    n, ph, city, reg = e(L["name"]), e(L["phone"]), e(L["city"]), e(L.get("region", "AB"))
    acc, dark = L["accent"], L["dark"]
    addr = L.get("address")
    mapq = urllib.parse.quote(addr or f'{L["name"]} {L["city"]} {L.get("region","")}')
    rating, reviews = L.get("rating"), L.get("reviews")
    url = f'{PREVIEW_BASE}/{L["slug"]}/'
    hl = L.get("highlights") or ["Locally owned", f"Serving {L['city']} and area"]
    rating_html = (f'<div class="rate">{svg("star","st")}<b>{rating}</b> on Google · {reviews} reviews</div>'
                   if rating and reviews else "")
    services = "".join(
        f'<article class="card">{svg(s[2] if len(s) > 2 else "check")}<h3>{e(s[0])}</h3><p>{e(s[1])}</p></article>'
        for s in L["services"])
    areas = "".join(f"<li>{e(a)}</li>" for a in L["areas"])
    why = "".join(f'<li>{svg("check","ck")}<span>{e(h)}</span></li>' for h in hl)
    opts = "".join(f"<option>{e(o)}</option>" for o in t["opts"])
    faq = [
        ("What areas do you serve?", (f"We're based in {L['city']} and work across " + ", ".join(L["areas"][1:4]) + " and nearby.") if len(L["areas"]) > 1 else f"We're based in {L['city']} and serve the surrounding area."),
        (f"How do I {'book' if L['trade']=='auto' else 'get started'}?", f"Call us at {L['phone']}, or send a request with the form above and we'll get back to you."),
        ("Do you work with businesses too?" if L["trade"] != "auto" else "Do you work on all makes?",
         "Give us a call and tell us what you need. We'll let you know right away if it's something we handle."),
    ]
    faq_html = "".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in faq)

    if live:
        banner, robots, og = "", "index,follow", ""
        form_attrs = f'name="contact" method="POST" data-netlify="true" netlify-honeypot="company" action="/thanks/"'
        form_extra = '<input type="hidden" name="form-name" value="contact"><p hidden><input name="company"></p>'
        footer_note = f'Website by <a href="tel:{tel(AGENCY_PHONE)}">{AGENCY}</a>'
    else:
        banner = (f'<div class="demo"><span><b>Preview</b> built for {n} by {AGENCY}. Not the official website.</span>'
                  f'<a href="tel:{tel(AGENCY_PHONE)}">Want it live? {AGENCY_PHONE}</a></div>')
        robots = "noindex,nofollow"
        og = (f'<meta property="og:title" content="{n} | website preview">'
              f'<meta property="og:description" content="A free website preview built for {n} by {AGENCY}.">'
              f'<meta property="og:image" content="{url}og.png"><meta property="og:url" content="{url}">'
              f'<meta name="twitter:card" content="summary_large_image">')
        form_attrs = 'onsubmit="event.preventDefault();this.innerHTML=\'<p class=ok><b>Thanks!</b> On your live site, requests like this go straight to your email.</p>\'"'
        form_extra = ""
        footer_note = f'Preview by {AGENCY} · {AGENCY_PHONE}. Not affiliated with or endorsed by {n}.'

    year = datetime.date.today().year
    return f"""<!DOCTYPE html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="{robots}">
<title>{n} | {e(TRADE[L['trade']]['label'].title())} in {city}, {reg}</title>
<meta name="description" content="{e(L['tagline'])}">
{og}
<style>
:root{{--a:{acc};--d:{dark};--ink:#1f2937;--mut:#6b7280;--line:#e7e5e4}}
*{{box-sizing:border-box;margin:0;padding:0}}
html{{scroll-behavior:smooth}}
body{{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);line-height:1.6;background:#fafaf9;-webkit-font-smoothing:antialiased}}
a{{color:inherit}}
.i{{width:28px;height:28px;stroke:var(--a);fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}}
.demo{{background:#111827;color:#e5e7eb;font-size:13px;padding:8px 16px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap;text-align:center}}
.demo a{{color:#fcd34d;font-weight:700;text-decoration:none}}
header{{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}}
.nav{{max-width:1120px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;padding:12px 20px;gap:16px}}
.brand{{font-weight:800;font-size:18px;letter-spacing:-.02em;color:var(--d);text-decoration:none}}
.links{{display:flex;gap:22px;font-size:15px;color:var(--mut)}} .links a{{text-decoration:none}} .links a:hover{{color:var(--ink)}}
.btn{{display:inline-flex;align-items:center;gap:8px;padding:13px 20px;border-radius:10px;font-weight:700;text-decoration:none;font-size:16px;border:2px solid transparent;transition:transform .15s}}
.btn:hover{{transform:translateY(-1px)}}
.btn.p{{background:var(--a);color:#fff}} .btn.g{{border-color:rgba(255,255,255,.35);color:#fff}}
.btn .i{{width:20px;height:20px;stroke:currentColor}}
.hero{{position:relative;overflow:hidden;background:var(--d);color:#fff}}
.hero:before{{content:"";position:absolute;inset:0;background:radial-gradient(900px 400px at 85% 0%,color-mix(in srgb,var(--a) 45%,transparent),transparent 70%),radial-gradient(600px 300px at 0% 100%,rgba(255,255,255,.06),transparent)}}
.hwrap{{position:relative;max-width:1120px;margin:0 auto;padding:72px 20px 80px;display:grid;grid-template-columns:1.3fr .9fr;gap:48px;align-items:center}}
.rate{{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);padding:6px 12px;border-radius:999px;font-size:14px;margin-bottom:18px}}
.st{{width:16px;height:16px;fill:#fbbf24;stroke:none}}
h1{{font-size:clamp(34px,5.4vw,58px);line-height:1.05;letter-spacing:-.03em}}
h1 em{{font-style:normal;color:var(--a)}}
.lede{{font-size:19px;opacity:.85;max-width:560px;margin:18px 0 30px}}
.cta{{display:flex;gap:12px;flex-wrap:wrap}}
.panel{{background:#fff;color:var(--ink);border-radius:18px;padding:26px;box-shadow:0 30px 60px -20px rgba(0,0,0,.5)}}
.panel h2{{font-size:20px;margin-bottom:4px}} .panel .sub{{color:var(--mut);font-size:14px;margin-bottom:16px}}
.row{{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line);font-size:15px}}
.row .i{{width:22px;height:22px;flex:none;margin-top:2px}}
.row a{{font-weight:700;text-decoration:none;color:var(--d)}}
section{{padding:80px 20px}} .wrap{{max-width:1120px;margin:0 auto}}
.eyebrow{{color:var(--a);font-weight:700;font-size:13px;letter-spacing:.08em;text-transform:uppercase}}
h2.t{{font-size:clamp(28px,3.6vw,40px);letter-spacing:-.02em;line-height:1.15;margin:6px 0 10px}}
.sub2{{color:var(--mut);max-width:620px;margin-bottom:36px;font-size:17px}}
.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}}
.card{{background:#fff;border:1px solid var(--line);border-radius:16px;padding:26px;transition:box-shadow .2s,transform .2s}}
.card:hover{{box-shadow:0 12px 30px -12px rgba(0,0,0,.15);transform:translateY(-2px)}}
.card h3{{font-size:18px;margin:14px 0 6px}} .card p{{color:#4b5563;font-size:15px}}
.split{{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center}}
.why{{list-style:none;display:grid;gap:14px}} .why li{{display:flex;gap:12px;align-items:center;font-size:17px;font-weight:600}}
.ck{{width:26px;height:26px;flex:none;background:color-mix(in srgb,var(--a) 14%,#fff);border-radius:50%;padding:4px;stroke:var(--a);fill:none;stroke-width:2.5}}
.areas{{background:#fff;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}}
.chips{{list-style:none;display:flex;flex-wrap:wrap;gap:10px}} .chips li{{background:#f5f5f4;border-radius:999px;padding:9px 16px;font-weight:600;font-size:15px}}
form{{background:#fff;border:1px solid var(--line);border-radius:16px;padding:26px;display:grid;gap:12px}}
label{{font-size:14px;font-weight:600;display:grid;gap:6px}}
input,textarea,select{{width:100%;padding:12px 14px;border:1px solid #d6d3d1;border-radius:10px;font:inherit;background:#fff}}
input:focus,textarea:focus,select:focus{{outline:2px solid var(--a);border-color:transparent}}
button{{background:var(--a);color:#fff;border:0;padding:15px;border-radius:10px;font-weight:700;font-size:16px;cursor:pointer}}
.ok{{padding:20px 0;font-size:17px}}
iframe{{width:100%;height:320px;border:0;border-radius:16px}}
details{{background:#fff;border:1px solid var(--line);border-radius:12px;padding:16px 20px;margin-bottom:10px}}
summary{{font-weight:700;cursor:pointer}} details p{{margin-top:8px;color:#4b5563}}
footer{{background:var(--d);color:#d6d3d1;padding:40px 20px 90px;font-size:14px}}
footer .wrap{{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap}} footer small{{opacity:.7}}
.callbar{{display:none}}
@media(max-width:860px){{
 .hwrap,.split{{grid-template-columns:1fr}} .nav .btn{{display:none}} .demo{{font-size:12px;padding:6px 10px}} .hwrap{{padding:48px 20px 56px;gap:32px}} .links{{display:none}}
 section{{padding:56px 20px}}
 .callbar{{display:flex;position:fixed;left:12px;right:12px;bottom:12px;z-index:30;background:var(--a);color:#fff;justify-content:center;align-items:center;gap:10px;padding:16px;border-radius:14px;font-weight:800;font-size:18px;text-decoration:none;box-shadow:0 10px 30px -8px rgba(0,0,0,.5)}}
 .callbar .i{{stroke:#fff;width:22px;height:22px}}
}}
</style></head><body>
{banner}
<header><div class="nav"><a class="brand" href="#">{n}</a>
<nav class="links"><a href="#services">Services</a><a href="#areas">Areas</a><a href="#faq">FAQ</a><a href="#contact">Contact</a></nav>
<a class="btn p" href="tel:{tel(L['phone'])}">{svg('phone')}<span>{ph}</span></a></div></header>

<div class="hero"><div class="hwrap">
<div>{rating_html}
<h1>{city}'s <em>trusted</em><br>{e(t['label'])} team.</h1>
<p class="lede">{e(L['tagline'])}</p>
<div class="cta"><a class="btn p" href="tel:{tel(L['phone'])}">{svg('phone')}Call {ph}</a><a class="btn g" href="#contact">{e(t['cta'])}</a></div>
</div>
<aside class="panel"><h2>Talk to us today</h2><p class="sub">Call for the fastest answer.</p>
<div class="row">{svg('phone')}<div><a href="tel:{tel(L['phone'])}">{ph}</a><br><span style="color:var(--mut);font-size:13px">Tap to call</span></div></div>
<div class="row">{svg('pin')}<div>{e(addr) if addr else f'Serving {city} and area'}</div></div>
{('<div class="row">' + svg('star') + f'<div><b>{rating} stars</b> from {reviews} Google reviews</div></div>') if rating else ''}
</aside></div></div>

<section id="services"><div class="wrap"><span class="eyebrow">Services</span><h2 class="t">What we do</h2>
<p class="sub2">{e(L.get('services_intro', 'Straightforward work from a local team your neighbours already trust.'))}</p>
<div class="grid">{services}</div></div></section>

<section style="padding-top:0"><div class="wrap split">
<div><span class="eyebrow">Why {n}</span><h2 class="t">Local, reliable and easy to reach.</h2>
<p class="sub2">When something needs fixing, you want a straight answer from people who live here too.</p></div>
<ul class="why">{why}</ul></div></section>

<section id="areas" class="areas"><div class="wrap"><span class="eyebrow">Service area</span><h2 class="t">Areas we serve</h2>
<p class="sub2">Based in {city}, working across the surrounding communities.</p><ul class="chips">{areas}</ul></div></section>

<section id="contact"><div class="wrap split" style="align-items:start">
<div><span class="eyebrow">Contact</span><h2 class="t">{e(t['cta'])}</h2>
<p class="sub2">Call {ph}, or send a few details and we'll get back to you.</p>
<iframe loading="lazy" src="https://maps.google.com/maps?q={mapq}&output=embed" title="Map to {n}"></iframe></div>
<form {form_attrs}>{form_extra}
<label>Name<input required name="name" autocomplete="name"></label>
<label>Phone<input required type="tel" name="phone" autocomplete="tel"></label>
<label>What do you need?<select name="type">{opts}</select></label>
<label>Details<textarea rows="4" name="message" placeholder="Tell us a bit about the job"></textarea></label>
<button type="submit">Send request</button></form></div></section>

<section id="faq" style="padding-top:0"><div class="wrap" style="max-width:760px"><span class="eyebrow">FAQ</span><h2 class="t">Common questions</h2>{faq_html}</div></section>

<footer><div class="wrap"><div><b>{n}</b><br>{e(addr) if addr else city + ', ' + reg}<br><a href="tel:{tel(L['phone'])}">{ph}</a></div>
<div style="text-align:right">© {year} {n}<br><small>{footer_note}</small></div></div></footer>
<a class="callbar" href="tel:{tel(L['phone'])}">{svg('phone')}Call {ph}</a>
</body></html>"""

THANKS = """<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Thanks</title>
<style>body{{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:20px}}a{{color:{acc}}}</style></head>
<body><div><h1>Thanks, we got your request.</h1><p>We'll get back to you soon. Need us now? Call <a href="tel:{tel}">{ph}</a>.</p><p><a href="/">Back to the site</a></p></div></body></html>"""

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("leads"); ap.add_argument("--only"); ap.add_argument("--live", action="store_true")
    ap.add_argument("--out", default="site")
    a = ap.parse_args()
    base = pathlib.Path(__file__).parent
    for L in json.loads((base / a.leads).read_text()):
        if a.only and L["slug"] != a.only: continue
        out = base / a.out / L["slug"]; out.mkdir(parents=True, exist_ok=True)
        (out / "index.html").write_text(build(L, live=a.live))
        if a.live:
            (out / "thanks").mkdir(exist_ok=True)
            (out / "thanks" / "index.html").write_text(THANKS.format(acc=L["accent"], tel=tel(L["phone"]), ph=e(L["phone"])))
        print("built", out)
