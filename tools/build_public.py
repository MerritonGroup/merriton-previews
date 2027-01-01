#!/usr/bin/env python3
"""Build Merriton's own public pages from index.html (header, footer, icons and pricing are shared).

Writes: the preview form inside index.html, the trade pages, /no-website/, /buy/, /preview/, /terms/, /sample/, sitemap.xml and robots.txt.
Edit index.html or the text below, then run: python3 tools/build_public.py
New domain: change SITE here, in index.html's <head> and in netlify/lib/site.mjs, then run this again.
"""
import datetime, html, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build_site, export_data, stage  # noqa: E402

export_data.main()

SITE = "https://merriton-previews.netlify.app"
PAY = {"Website": "https://buy.stripe.com/00w3cu51e25pbNAfdY9MY02", "Website + CRM": "https://buy.stripe.com/8x2eVc3XaeSbbNA1n89MY0d", "Everything": "https://buy.stripe.com/fZu5kCbpCaBVg3Q9TE9MY0e",
       "Premium": "https://buy.stripe.com/eVqdR89hudO77xk4zk9MY03"}  # house links
OPTIONS = ["Plumbing & heating", "HVAC", "Electrical", "Roofing & exteriors", "Landscaping & snow", "Auto repair", "Mobile detailing", "Cleaning", "Painting", "Moving & junk removal", "Hair & beauty", "Pet grooming", "Fitness & training", "Photography", "Real estate", "Dental office", "Health & wellness", "Professional services", "Other"]
e = lambda s: html.escape(str(s), quote=True)
# The Nu/Gen section, menu link and /more-leads/ page. Austin confirmed on Dec 31, 2026 that Owen agreed to be named. No Nu/Gen price: none is settled.
NUGEN = True
NUGEN_LOGO = '<img src="/assets/nugen-logo.svg" alt="Nu/Gen" width="99" height="32">'  # their artwork, shared by Shay
# Videos live in assets/video as name.mp4 and name.jpg, made by tools/web_video.sh. A video that isn't there yet is simply left out.
VIDEOS = [("what-we-do", "What Merriton does"), ("why-us", "Why one company beats three"), ("four-questions", "Four questions to ask before you pay")]
has = lambda n: (ROOT / f"assets/video/{n}.mp4").exists() and (ROOT / f"assets/video/{n}.jpg").exists()
vid = lambda n, t: f'<div class="vid"><video controls preload="none" playsinline width="720" height="1280" aria-label="{e(t)}" poster="/assets/video/{n}.jpg" src="/assets/video/{n}.mp4"></video></div>'
PLAY = '<script src="/assets/play.js" defer></script>'
# The spoken words of each video, for people who can't hear it. Change these when a video changes.
WORDS = {
    "what-we-do": "So, what does Merriton actually do? We build your website. You see a free preview before you pay. Like it? It's one flat price, from $900. Then we can build the CRM that goes with it. It matches your website, and it's simple to use. So when someone asks for a quote on your site, they show up in your CRM as a new lead. Automatically. You see the whole business. Your team sees the jobs they're working on. Want more locals to find you? We do local SEO, too. Detailers. Cleaners. Salons. Plumbers. Realtors. If you run a service business, we'd love to build for you. Merriton Digital Group. Get your free preview.",
    "why-us": "Your website's with one company. Your Google's with another. And your leads are somewhere in your text messages. Sound familiar? With us, it's all in one place. Your website. Your CRM. Your local SEO. One team. One number to call. And because we build the website and the CRM, they work together. A quote request comes in, and it's already a lead. No copying. No retyping. You can see who's been called back, and who hasn't. Need something changed? Message us. Not three different companies. And your domain? It's registered in your name. Merriton Digital Group. Start with a free preview.",
    "four-questions": "Before you pay anyone for a website, ask them these four questions. One. Can I see it before I pay? With us, yes. Your preview is free. Two. What will the website cost? Ours is $900 or $1,200. One time. With no required monthly fees in the first year. Three. Who owns my domain? You do. We register it in your name. Four. What happens when someone asks for a quote? It goes straight to your email. Add our CRM, and it becomes a lead your team can follow up. Ask us. Ask everyone else. Then pick. Merriton Digital Group. See your free preview.",
    "website-in-depth": "It's nine at night, and somebody's basement is leaking. They find your website. What happens next? It opens fast on their phone, and your number's right there. One tap, and they're calling you. Not ready to call? They scroll. They see your real Google reviews. The towns you cover. The work you do. Then they send a request. It goes straight to your email, day or night. That's what every site we build comes with. Your photos. Your logo. Your own domain, registered in your name. And hosting for the first year. You see a free preview first. Then you get two rounds of changes before launch. Once we have your details, it's ready in about a week. $900. One time. Merriton Digital Group. See yours free.",
    "crm-in-depth": "You've got a quote request in your email. One in your texts. And one on a sticky note in the truck. Which one did you forget? Here's the same day, with a Merriton CRM. Dana fills in the form on your website. And there it is, top of your list. Open it up. Name, number, and what they need. Tap to call. Add your price, and it moves to quoted. They say yes? Pick a day, and it's booked. Too busy? Give it to someone on your team. They see their own jobs, on their phone. Not everyone else's. Job finished? Mark it paid. And every morning, you know who to call first. It matches your website, and it uses your words. Jobs. Bookings. Deals. Website and CRM together, $900, then $99 a month. Merriton Digital Group. Try the sample on our website.",
    "local-seo-in-depth": "Try this. Search for what you do, plus your town. Did you find yourself? If you didn't, your customers might not either. Here's what we work on. First, your Google profile. The right category. Your services. Your hours. Your area. Your photos. Next, your website. Clear titles. And pages for the services and towns you want to be found for. Then we make it easy to ask for reviews, with a link and a QR code. And we take a before snapshot of five searches you care about. So you can see what changed. Want us to keep going? Every month, you get one new or rewritten page, a profile check, and a one-page report. Calls. Directions. Clicks. Will we promise you number one? No. Nobody honestly can. Setup is $450, one time. Monthly is $299, and you can cancel any time. Merriton Digital Group. Start with a free Google check.",
}
words = lambda n: f'<details class="words"><summary>Read the words</summary><p>{e(WORDS[n])}</p></details>'
HIT = '<script src="/assets/hit.js" defer></script>'  # counts visits and remembers which link or site brought them
def watch(n, title, text):
    """An in-depth video beside the service it explains."""
    return f'<div class="watch">{vid(n, title)}<div><h3>{e(title)}</h3><p>{e(text)}</p>{words(n)}</div></div>' if has(n) else ""

def form(src, trade=""):
    opts = "".join(f"<option{' selected' if o == trade else ''}>{e(o)}</option>" for o in OPTIONS)
    first = "" if trade else '<option value="">Choose one</option>'
    return f"""<section class="sec ask" id="preview">
  <div class="wrap">
    <div>
      <h2>See your site first. It takes about a minute.</h2>
      <p class="lead" style="margin-top:16px">No card, no call, no obligation.</p>
      <ol>
        <li>Tell us who you are and what you do.</li>
        <li>Your preview opens right away. We email you the link too.</li>
        <li>Like it? Pick a package and pay online. If not, you owe nothing.</li>
      </ol>
    </div>
    <form class="formcard" method="POST" action="/api/preview">
      <input type="hidden" name="from" value="{e(src)}">
      <input type="hidden" name="started">
      <p hidden><label>Leave this empty<input name="website_url" tabindex="-1" autocomplete="off"></label></p>
      <label>Business name<input required name="business" minlength="2" maxlength="80" autocomplete="organization"></label>
      <div class="two"><label>Your industry<select required name="trade">{first}{opts}</select></label>
      <label>Town<input required name="town" minlength="2" maxlength="40" autocomplete="address-level2"></label></div>
      <label>Main services <small>Optional, separated by commas</small><input name="services" maxlength="300"></label>
      <div class="two"><label>Your name<input required name="name" maxlength="60" autocomplete="name"></label>
      <label>Business phone<input required type="tel" name="phone" maxlength="30" autocomplete="tel" pattern="(\\D*\\d){{10,11}}\\D*" title="10-digit phone number"></label></div>
      <label>Email <small>Where we send your preview</small><input required type="email" name="email" maxlength="120" autocomplete="email"></label>
      <button class="btn btn-amber" type="submit">Show me my free preview</button>
      <p class="note">Your preview goes on a web page that anyone with the link can open. It shows your business name, phone, town and services, never your email. We may follow up by email about it, and you can stop that any time. <a href="/terms/#privacy">Privacy</a></p>
      <noscript><p class="note">This form needs JavaScript. You can also text your business name, trade and town to 587-366-0999.</p></noscript>
    </form>
    <script>(f=>{{f.addEventListener("focusin",()=>{{f.started.value=f.started.value||Date.now()}});let t=new URLSearchParams(location.search).get("src")||"";try{{t=t||sessionStorage.src||"";sessionStorage.src=t}}catch{{}}if(/^[a-z0-9-]{{1,16}}$/.test(t))f.from.value+=" / "+t}})(document.querySelector("form.formcard"))</script>
  </div>
</section>"""

home = (ROOT / "index.html").read_text()
home = re.sub(r"<!--FORM home-->(?:.*?<!--/FORM-->)?", lambda m: "<!--FORM home-->\n" + form("home") + "\n<!--/FORM-->", home, count=1, flags=re.S)
def fill(name, markup):
    global home
    home, n = re.subn(f"<!--{name}-->.*?<!--/{name}-->", lambda m: f"<!--{name}-->{markup}<!--/{name}-->", home, flags=re.S)
    assert n == 1, name
fill("STAGE", "\n" + stage.stage() + "\n")
# The clickable CRM sample comes from tools/build_crm_sample.mjs. The button shows up once that page is in the repo.
fill("SAMPLE", '<a class="btn btn-ghost" href="/crm-sample/">Try the sample</a>' if (ROOT / "crm-sample/index.html").exists() else "")
shown = [(n, t) for n, t in VIDEOS if has(n)]
fill("VIDEOS", '\n<section class="sec vids"><div class="wrap"><div class="sec-head"><h2>See how it works</h2><p class="lead">Three short videos, under a minute each.</p></div><div class="row">' + "".join(f"<figure>{vid(n, t)}<figcaption>{e(t)}</figcaption>{words(n)}</figure>" for n, t in shown) + "</div></div>" + PLAY + "</section>\n" if shown else "")
CRM_VIDEO = False  # the current cut still says the old price. Set to True once the new one is in assets/video
fill("WATCH-CRM", watch("crm-in-depth", "See the CRM up close", "Follow one request from your website, to the person doing the job, to paid.") if CRM_VIDEO else "")
fill("WATCH-SITE", watch("website-in-depth", "A closer look at your website", "Follow a customer from a late-night search to a request in your inbox."))
fill("NUGEN-NAV", '<a href="/more-leads/">More leads</a>' if NUGEN else "")
fill("NUGEN-ROW", '<div><dt>More people contacting you</dt><dd>Facebook and Instagram ads, run by our partner Nu/Gen. Month to month, no lock-in.</dd><dd class="p"><b>Free growth plan</b> to start</dd><dd><a href="/more-leads/">How that works</a></dd></div>' if NUGEN else "")
fill("NUGEN", """
<section class="sec partner"><div class="wrap">
  <div><p class="with">Merriton <i></i> """ + NUGEN_LOGO + """</p><h2>Site sorted? Now fill the calendar.</h2></div>
  <div><p class="lead">Our partner Nu/Gen runs Facebook and Instagram ads that bring local businesses more inquiries and booked jobs. You get a dashboard showing each lead, what it cost and which ones booked. Free growth plan, month to month, no lock-in.</p>
  <div class="cta"><a class="btn btn-navy" href="/more-leads/">See how we work together</a></div></div>
</div></section>
""" if NUGEN else "")
(ROOT / "index.html").write_text(home)

abs_links = lambda s: s.replace('href="#preview"', 'href="/#preview"').replace('href="#how"', 'href="/#how"').replace('href="#pricing"', 'href="/#pricing"').replace('href="#faq"', 'href="/#faq"').replace('href="#everything"', 'href="/#everything"')
grab = lambda pat: re.search(pat, home, re.S).group(0)
ICONS = grab(r'<svg width="0" height="0".*?</symbol>\n</svg>')
HEADER = grab(r'<header class="top">.*?</header>')
FOOTER = grab(r"<footer>.*?</footer>\n<script>.*?</script>")
PLANS = grab(r'<div class="plans">.*?\n    </div>\n').rstrip()

def page(path, title, desc, main, index=True, local_form=False, script=""):
    url = f"{SITE}/{path}/"
    header = abs_links(HEADER).replace('class="btn btn-amber" href="/#preview"', 'class="btn btn-amber" href="#preview"') if local_form else abs_links(HEADER)
    robots = "" if index else '<meta name="robots" content="noindex">\n'
    out = f"""<!DOCTYPE html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
{robots}<meta name="theme-color" content="#ffffff">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{SITE}/brand/og-home.png?v=4"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/brand/favicon.ico" sizes="any"><link rel="icon" type="image/svg+xml" href="/brand/merriton-mark.svg"><link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
<link rel="stylesheet" href="/assets/site.css">
</head>
<body>
{ICONS}
{header}
<main>
{main}
</main>
{abs_links(FOOTER)}
{script}{HIT}
</body>
</html>
"""
    (ROOT / path).mkdir(exist_ok=True)
    (ROOT / path / "index.html").write_text(out)

# ---------- trade pages ----------
TRADES = {
    "plumber-websites": dict(opt="Plumbing & heating", who="plumbers", title="Website Design for Plumbers in Alberta | From $900",
        h1="Websites for Alberta plumbers", lead="When a pipe bursts, people search on their phone and call. Your site should show your number, your town and what you fix, right away.",
        points=[("phone", "Emergency calls first", "A call button that stays on screen on a phone, so someone standing in water doesn't have to hunt for your number."),
                ("form", "Quotes for planned work", "Water heaters, bathroom renos and gas lines are jobs people compare. A short form gets you the details by email."),
                ("map", "The towns you'll drive to", "List every community you cover, so the calls you get are ones you can take."),
                ("search", "A page per service, if you want it", "Premium adds up to 5 service pages, such as drain cleaning or hot water tanks, each with its own address for Google to find.")],
        faq=[("What should a plumber's website have?", "Your phone number at the top, the services you offer, the towns you cover, whether you take after-hours calls, and a simple quote form. Reviews and job photos help people choose you."),
             ("I get work by word of mouth. Do I need a site?", "People who hear your name often look you up before they call. A site gives them your number, hours and services in one place."),
             ("Can you list my after-hours rate or call-out fee?", "Yes. Tell us how you want it worded in the details form and we'll add it.")]),
    "electrician-websites": dict(opt="Electrical", who="electricians", title="Website Design for Electricians in Alberta | From $900",
        h1="Websites for Alberta electricians", lead="Homeowners want to know you're qualified and that you'll call back. A clear site answers both before they pick up the phone.",
        points=[("shield", "Your credentials up front", "Send us your licence, certification and insurance details and we'll put them where customers look first."),
                ("form", "Better quote requests", "Panel upgrades, EV chargers, hot tubs: the form asks what the job is, so you can price it or book a visit."),
                ("map", "Homes, farms or shops", "Say who you work for and where, so rural and commercial customers know you'll come out."),
                ("phone", "One tap to call", "Your number is on every page and stays on screen on a phone.")],
        faq=[("What should an electrician's website have?", "The work you do, your certification, the areas you cover, a phone number that's easy to tap, and a way to ask for a quote. Photos of tidy panel work say a lot."),
             ("Can I show residential and commercial work separately?", "Yes. Standard can list both on one page. Premium gives you up to 5 extra pages, so each can have its own."),
             ("Will you write the text for me?", "Yes. We write it from the services you give us, and you check it before it goes live.")]),
    "hvac-websites": dict(opt="HVAC", who="HVAC companies", title="HVAC Website Design in Alberta | From $900",
        h1="Websites for Alberta HVAC companies", lead="No-heat calls in January and AC calls in July come from people searching on their phones. Give them a number to tap.",
        points=[("phone", "No-heat calls, fast", "Your number at the top and a call button that stays on screen on a phone."),
                ("form", "New system quotes", "Furnace and air conditioner replacements are bigger decisions. A form lets people ask any time of day."),
                ("bolt", "Change it with the season", "Lead with furnaces in fall and cooling in spring. Care Plus covers small edits like that every month."),
                ("search", "Pages for heating and cooling", "Premium adds up to 5 service pages, so furnace repair, AC and maintenance can each have their own.")],
        faq=[("What should an HVAC website have?", "Heating and cooling services listed separately, your service area, whether you take emergency calls, brands you work with if you want them shown, and a quote form."),
             ("Can I add financing or rebate information?", "Yes. Send us the details or a link in the form after you pay, and we'll add it."),
             ("Can customers book online?", "Every site has a request form that goes to your email. A live booking calendar is quoted separately.")]),
    "roofing-websites": dict(opt="Roofing & exteriors", who="roofers", title="Roofing Website Design in Alberta | From $900",
        h1="Websites for Alberta roofers", lead="After a hailstorm, homeowners compare several roofers in one evening. A professional site helps you make the short list.",
        points=[("form", "Estimate requests around the clock", "People look at their roof on the weekend. The form takes the request and emails it to you."),
                ("eye", "Your work on display", "Send your best job photos and we'll put them on the site. Phone photos are fine."),
                ("shield", "Warranty and insurance details", "Tell homeowners you're insured and what your warranty covers, in your own words."),
                ("map", "Local, and easy to check", "Your town, phone number and service area show you're a local roofer, not a storm chaser.")],
        faq=[("What should a roofing website have?", "Job photos, the kinds of roofs you do, your warranty and insurance details, the areas you cover, and an estimate form."),
             ("Can you add siding, eavestroughs and windows?", "Yes. List everything you do in the form. With Premium, each can have its own page."),
             ("Can I add new job photos later?", "Yes. Premium includes 6 months of small edits, and Care Plus covers up to 4 small edits a month.")]),
    "auto-repair-websites": dict(opt="Auto repair", who="auto repair shops", title="Auto Repair Shop Website Design in Alberta | From $900",
        h1="Websites for Alberta auto repair shops", lead="Drivers want to know what you work on, when you're open and how to book. Put it all in one place they can find.",
        points=[("map", "Find the shop", "Your address, hours and a map, so a new customer can drive straight to your door."),
                ("form", "Appointment requests", "Customers send the vehicle and the problem by form, and it lands in your email."),
                ("bolt", "What you work on", "Diesel, imports, fleet, tires, inspections: spell it out so the right vehicles show up."),
                ("star", "Your Google reviews", "Send us your Google profile link and we'll feature your best reviews on the finished site.")],
        faq=[("What should an auto repair website have?", "Your address, hours, phone number, the makes and jobs you take on, and a way to ask for an appointment. Reviews help people trust a new shop."),
             ("I only have a Facebook page. Is that enough?", "It's a good start, but not everyone uses Facebook, and hours and services can be hard to find there. A site gives you one address to put on your sign, invoices and Google profile."),
             ("Can you link to my Facebook page?", "Yes. Send us the link and we'll add it.")]),
    "landscaping-websites": dict(opt="Landscaping & snow", who="landscapers", title="Landscaping Website Design in Alberta | From $900",
        h1="Websites for Alberta landscapers", lead="Alberta's season is short. A site that shows your work and takes quote requests over the winter helps you fill spring early.",
        points=[("eye", "Photos do the selling", "Send your best before-and-after shots and we'll build the page around them."),
                ("form", "Quote requests all winter", "Homeowners plan patios and yards in the cold months. The form takes requests any time."),
                ("bolt", "Summer and snow", "Show lawn care, landscaping and snow removal clearly, and change the order as the season turns."),
                ("map", "Keep the drive short", "List the neighbourhoods and towns you serve, so your crew spends less time on the road.")],
        faq=[("What should a landscaping website have?", "Photos of finished yards, a clear list of services, the areas you serve, and a quote form. If you do snow removal, give it its own section."),
             ("Can I show lawn care and big projects separately?", "Yes. Premium gives you up to 5 extra pages, so design work, maintenance and snow can each have one."),
             ("I don't have many photos yet. Is that a problem?", "No. We start with professional images and swap in your own as you take them.")]),
}
for path, t in TRADES.items():
    pts = "".join(f'<div class="f"><span class="ic"><svg><use href="#i-{i}"/></svg></span><h3>{e(h)}</h3><p>{e(p)}</p></div>' for i, h, p in t["points"])
    qs = "".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in t["faq"])
    others = "".join(f'<a href="/{p}/">{e(o["h1"].replace("Websites for Alberta ", "").capitalize().replace("Hvac", "HVAC"))}</a>' for p, o in TRADES.items() if p != path)
    page(path, t["title"], f'{t["h1"]}, from $900 one time. See a free preview of your own site before you pay. Domain and first year of hosting included.', f"""<section class="phero"><div class="wrap">
  <span class="eyebrow">From $900, one time</span>
  <h1>{e(t["h1"])}</h1>
  <p class="lead">{e(t["lead"])}</p>
  <div class="cta"><a class="btn btn-amber" href="#preview">Get my free preview<svg><use href="#i-arrow"/></svg></a><a class="btn btn-ghost" href="/sample/"><svg><use href="#i-eye"/></svg>See a sample site</a></div>
</div></section>
<section class="sec"><div class="wrap">
  <div class="sec-head"><h2>What your site does for you</h2></div>
  <div class="feat">{pts}</div>
</div></section>
{form(path, t["opt"])}
<section class="sec"><div class="wrap">
  <div class="sec-head center"><span class="eyebrow">Pricing</span><h2>Simple prices, in the open</h2><p class="lead">Domain and first year of hosting included with every website. Canadian dollars, plus GST where applicable.</p></div>
  {PLANS}
  <p class="fine">Want the extra pages without the CRM? <b>Premium is $1,200</b>.</p>
</div></section>
<section class="sec alt"><div class="wrap">
  <div class="sec-head center"><h2>Questions {e(t["who"])} ask</h2></div>
  <div class="faq">{qs}</div>
  <p class="fine">More answers on the <a href="/#faq">main FAQ</a>.</p>
</div></section>
<section class="sec"><div class="wrap"><p class="eyebrow">Also for</p><div class="links" style="margin-top:12px">{others}</div></div></section>""", local_form=True)

# ---------- the case for a website (posts and ads point here, with ?src=name so the request email says which one) ----------
SOURCES = {
    "cira": ("CIRA, 2026 Internet Trends survey, March to April 2026. 2,000 Canadian internet users, 152 of them in Alberta.", "https://www.cira.ca/uploads/2026/07/2026-Internet-Trends-by-CIRA_Full-survey-results.pdf"),
    "bright": ("BrightLocal, Local Consumer Review Survey 2026. 1,002 US adults.", "https://www.brightlocal.com/research/local-consumer-review-survey/"),
    "cfib": ("Canadian Federation of Independent Business, Your Voice survey, September 2025. 2,478 business owners.", "https://www.cfib-fcei.ca/en/research-economic-analysis/sme-digital-presence"),
}
FACTS = [("59%", "of Albertans surveyed said they're more likely to do business with a company that has a website.", "CIRA, 2026"),
         ("38%", "of Albertans surveyed said they don't trust a business that doesn't have one.", "CIRA, 2026"),
         ("54%", "of Americans surveyed go to a business's website after reading good reviews. With no site, that's where they stop finding out about you.", "BrightLocal, 2026"),
         ("70%", "of the smallest Canadian businesses surveyed, with fewer than five people, already use a website. You're being compared with them.", "CFIB, 2025")]
facts = "".join(f'<div class="fact"><b>{n}</b><p>{e(t)}</p><small>{e(s)}</small></div>' for n, t, s in FACTS)
refs = "".join(f'<li>{e(t)} <a href="{u}" rel="noopener">Read it</a></li>' for t, u in SOURCES.values())
page("no-website", "What having no website costs an Alberta business", "Sourced numbers on how customers treat a business with no website, and a quick way to work out what missed jobs cost yours.", f"""<section class="phero"><div class="wrap">
  <h1>You don't hear from the customers who couldn't find you</h1>
  <p class="lead">Nobody phones to say they went with someone else because you had no website. So here's what people say when a survey asks them, and a way to work out what it could mean for your shop.</p>
  <div class="cta"><a class="btn btn-amber" href="#math">Work out my number</a><a class="btn btn-ghost" href="#preview">Get a free preview</a></div>
</div></section>
<section class="sec"><div class="wrap">
  <div class="sec-head"><h2>What customers say</h2></div>
  <div class="facts">{facts}</div>
</div></section>
<section class="sec alt" id="math"><div class="wrap">
  <div class="sec-head"><h2>Put your own numbers in</h2><p class="lead">We don't know how many jobs you miss, and nobody else does either. You know what a job is worth, so try a guess you think is fair.</p></div>
  <div class="formcard math">
    <div class="two"><label for="job">What's a typical job worth to you?<input id="job" type="number" inputmode="numeric" min="1" max="100000" value="400"></label>
    <label for="miss">Jobs you might miss in a month<input id="miss" type="number" inputmode="numeric" min="0" max="100" value="1"></label></div>
    <p class="out" aria-live="polite"><b id="yr-cost">$4,800</b> <span>a year in missed work.</span></p>
    <p id="pays">A $900 website is paid for after 3 jobs.</p>
    <p class="note">The $400 and 1 are only a starting point, so change them. This is sales, not profit, and a website doesn't guarantee any number of jobs.</p>
  </div>
</div></section>
<section class="sec"><div class="wrap prose">
  <h2 style="margin-top:0">"I get all my work from word of mouth"</h2>
  <p>Good. That's the best kind of work, and a website won't replace it. It helps it along. Somebody gives out your name, and the next thing that person does is look you up. A site gives them your number, your towns, what you do and what past customers said.</p>
  <h2>"I've got a Facebook page"</h2>
  <p>Keep it. But some people don't use Facebook, and on a page it can take some digging to find your hours, your services and your number. A website puts them on one screen, at an address you own and can paint on the truck.</p>
  <h2>"I'm busy enough"</h2>
  <p>Then you may not need one right now, and that's fine. Where it helps is choosing your work: you can say which jobs you want and which towns you'll drive to, so fewer calls waste your time.</p>
  <h2>"The last guy wanted thousands"</h2>
  <p>Ours is $900 one time, or $1,200 with extra pages, plus GST where applicable. That includes your domain and the first year of hosting. After that, hosting is $39 a month if you'd like us to keep doing it. You see your site before you pay anything.</p>
</div></section>
{form("no-website")}
<section class="sec"><div class="wrap prose">
  <h2 style="margin-top:0">Where the numbers come from</h2>
  <p>We sell websites, so don't take our word for it. These are surveys of what people say, which isn't always what they do. The Alberta group is small, and the American survey may not match Alberta exactly.</p>
  <ul>{refs}</ul>
</div></section>""", local_form=True, script="""<script>
{const $=i=>document.getElementById(i),m=n=>"$"+Math.round(n).toLocaleString("en-CA"),go=()=>{
  const j=Math.max(0,+$("job").value||0),n=Math.max(0,+$("miss").value||0),k=j?Math.ceil(900/j):0;
  $("yr-cost").textContent=m(j*n*12);
  $("pays").textContent=k?`A $900 website is paid for after ${k} job${k>1?"s":""}.`:"";
};$("job").oninput=$("miss").oninput=go;go()}
</script>
""")

# ---------- local SEO (free Google check, setup, monthly) ----------
NOTICE = "https://support.google.com/business/answer/7163406"  # Google requires agencies to link this
ck = lambda items: "".join(f'<li><svg><use href="#i-check"/></svg>{e(i)}</li>' for i in items)
qs = "".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in [
    ("Can you get me to number one on Google?", "Nobody can promise that, and Google says the same. We promise the work listed here and a plain report of what changed."),
    ("How long does it take?", "Profile fixes can show up quickly. Moving up for busy searches usually takes months, and some searches may not move at all."),
    ("Do you need my Google password?", "No, and please don't send it. You add us as a manager on your Business Profile. You stay the owner and can remove us any time."),
    ("Does Google charge for a Business Profile?", "No. The profile is free from Google. You pay us for the work on it."),
    ("I already have a website. Can you work on it?", "Usually, if you or your web person can give us access to edit it. Ask us before you buy and we'll check. If we can't get in, we can still fix your Google profile, and we'll quote the website part before you pay."),
    ("Do I need the monthly plan?", "Not always. In a small town with a few competitors, the one-time setup may be all you need. We'll tell you if we think so."),
    ("Will you get me reviews?", "We give you a link and QR code so it's easy to ask, and we draft replies for you to approve. We never write reviews or offer rewards for them. Google doesn't allow it."),
])
page("local-seo", "Local SEO for Alberta Businesses | $450 Setup, $299 a Month", "Get your Google profile and website set up so local customers can find you. $450 one time, optional $299 a month. Start with a free Google check.", f"""<section class="phero"><div class="wrap">
  <span class="eyebrow">Local SEO for Alberta businesses</span>
  <h1>Make it easier for local customers to find you on Google</h1>
  <p class="lead">Already have a website? We fix your Google profile and the pages behind it, then show you what changed. No ranking promises.</p>
  <div class="cta"><a class="btn btn-amber" href="#check">Get my free Google check<svg><use href="#i-arrow"/></svg></a><a class="btn btn-ghost" href="#prices">See prices</a></div>
</div></section>
{'<section class="sec"><div class="wrap">' + watch("local-seo-in-depth", "How local SEO works", "What we fix on your Google profile and your website, and what we can't promise.") + "</div>" + PLAY + "</section>" if has("local-seo-in-depth") else ""}<section class="sec" id="prices"><div class="wrap">
  <div class="sec-head center"><span class="eyebrow">Pricing</span><h2>Set it up once. Keep going only if it helps.</h2><p class="lead">Canadian dollars, plus GST where applicable.</p></div>
  <div class="plans">
    <div class="plan"><h3>Google Setup</h3><p class="for">For any local business with a website.</p><div class="price"><b>$450</b><span>one time</span></div>
      <ul>{ck(["Google Business Profile: category, services, hours, area, photos", "Titles, headings and business details fixed on your site", "Up to 3 service or town pages", "Google Search Console connected", "A review link and QR code for your customers", "A before snapshot of 5 searches you care about"])}</ul>
      <a class="btn btn-line" href="#check">Start with a free check</a></div>
    <div class="plan hot"><span class="badge">Ongoing</span><h3>Local SEO</h3><p class="for">For busier areas, or several towns.</p><div class="price"><b>$299</b><span>a month, cancel any time</span></div>
      <ul>{ck(["One new or rewritten page every month", "Profile checked and updated with your new photos", "Replies to new reviews drafted for your OK", "Up to 4 small website edits", "One-page report: calls, directions, clicks and your 5 searches"])}</ul>
      <a class="btn btn-amber" href="#check">Start with a free check</a></div>
  </div>
  <p class="fine">Local SEO starts after Google Setup. Bought our Premium website? Your setup is already done, so you skip the $450. Local SEO includes everything in Care Plus.</p>
</div></section>
<section class="sec ask" id="check"><div class="wrap">
  <div>
    <span class="eyebrow">Free Google check</span>
    <h2>See what's holding your listing back</h2>
    <p class="lead" style="margin-top:16px">No card, no obligation.</p>
    <ol><li>Tell us your business and town.</li><li>We check your Google listing, your site on a phone, and your service and town pages.</li><li>Within 2 business days, we email you up to three things to fix first, with what we saw and how to fix each one. If we find fewer, we'll say so.</li></ol>
  </div>
  <form class="formcard" method="POST" action="/api/seo-check">
    <input type="hidden" name="from" value="local-seo"><input type="hidden" name="started">
    <p hidden><label>Leave this empty<input name="website_url" tabindex="-1" autocomplete="off"></label></p>
    <div class="two"><label>Business name<input required name="business" maxlength="80" autocomplete="organization"></label>
    <label>Town<input required name="town" maxlength="40" autocomplete="address-level2"></label></div>
    <label>Website <small>Optional</small><input name="site" maxlength="120" inputmode="url"></label>
    <label>What should people find you for? <small>Optional, such as "furnace repair Brooks"</small><input name="searches" maxlength="300"></label>
    <div class="two"><label>Your name<input required name="name" maxlength="60" autocomplete="name"></label>
    <label>Business phone<input required type="tel" name="phone" maxlength="30" autocomplete="tel"></label></div>
    <label>Email <small>Where we send your check</small><input required type="email" name="email" maxlength="120" autocomplete="email"></label>
    <button class="btn btn-amber" type="submit">Send me my free check</button>
    <p class="note">We use this to do your check and to follow up about it. Tell us to stop any time. <a href="/terms/#privacy">Privacy</a></p>
  </form>
</div></section>
<section class="sec alt"><div class="wrap">
  <div class="sec-head center"><h2>Straight answers</h2></div>
  <div class="faq">{qs}</div>
  <p class="fine">Google asks companies like ours to share its notice on <a href="{NOTICE}" rel="noopener">working with a third party</a>.</p>
</div></section>""", script="""<script>
{let t=new URLSearchParams(location.search).get("src")||"";try{t=t||sessionStorage.src||"";sessionStorage.src=t}catch{}if(/^[a-z0-9-]{1,16}$/.test(t))document.querySelector("form.formcard").from.value+=" / "+t;const f=document.querySelector("form.formcard");f.addEventListener("focusin",()=>{f.started.value=f.started.value||Date.now()})}
</script>
""")
page("local-seo/thanks", "Request received | Merriton Digital Group", "Your free Google check request.", """<section class="sec"><div class="wrap wait"><div id="ok"><h1>Got it, thank you</h1><p class="lead">We'll email your one-page Google check within 2 business days.</p><div class="cta"><a class="btn btn-amber" href="/">Back to home</a></div></div>
<div id="no" hidden><h1>We couldn't take that request</h1><p class="lead">Please email your business name and town to <a href="mailto:merritongroup@gmail.com?subject=Free%20Google%20check">merritongroup@gmail.com</a>, or text them to <a href="tel:+15873660999">587-366-0999</a>, and we'll do your check.</p></div></div></section>""", index=False, script="""<script>
if(new URLSearchParams(location.search).get("e")){document.getElementById("ok").hidden=true;document.getElementById("no").hidden=false}
</script>
""")

# ---------- Nu/Gen (partner). Their wording comes from Shay, their co-founder, Dec 31, 2026. They asked us not to show a price. ----------
if NUGEN:
    page("more-leads", "More leads for your business | Merriton and Nu/Gen", "Our partner Nu/Gen runs Facebook and Instagram ads that bring local businesses more inquiries and booked jobs. Ask for an introduction.", """<section class="phero"><div class="wrap">
  <p class="with">Merriton <i></i> __LOGO__</p>
  <h1>More inquiries. More booked jobs.</h1>
  <p class="lead">Our partner Nu/Gen runs Facebook and Instagram ads for local businesses. We build the website those ads send people to.</p>
  <div class="cta"><a class="btn btn-amber" href="#intro">Ask for an introduction</a><a class="btn btn-ghost" href="/#preview">I need a website first</a></div>
</div></section>
<section class="sec"><div class="wrap"><div class="sec-head"><h2>What Nu/Gen does</h2></div>
  <div class="feat three"><div class="f"><h3>Runs your ads</h3><p>Facebook and Instagram ads aimed at getting you more inquiries and booked jobs.</p></div>
  <div class="f"><h3>Shows you the numbers</h3><p>A dashboard with each lead, what it cost and which ones booked.</p></div>
  <div class="f"><h3>Starts with a free growth plan</h3><p>Month to month, with no lock-in. They'll go through pricing with you on the call.</p></div></div></div></section>
<section class="sec alt" id="intro"><div class="wrap introform">
  <div><h2>Want us to introduce you?</h2><p class="lead" style="margin-top:16px">Four quick details. We email them to Nu/Gen, and they call you.</p>
  <p class="small2">Nu/Gen is a separate company. They do their own work, set their own prices and send their own bill. We may be paid a fee when we introduce a client.</p></div>
  <form class="formcard" method="POST" action="/api/nugen-intro">
    <input type="hidden" name="from" value="more-leads"><input type="hidden" name="started">
    <p hidden><label>Leave this empty<input name="website_url" tabindex="-1" autocomplete="off"></label></p>
    <label>Business name<input required name="business" minlength="2" maxlength="80" autocomplete="organization"></label>
    <label>What you do<input required name="does" minlength="2" maxlength="120" placeholder="Mobile detailing"></label>
    <div class="two"><label>City<input required name="city" minlength="2" maxlength="40" autocomplete="address-level2"></label>
    <label>Best contact number<input required type="tel" name="phone" maxlength="30" autocomplete="tel" pattern="(\\D*\\d){10,11}\\D*" title="10-digit phone number"></label></div>
    <label class="agree"><input required type="checkbox" name="consent" value="yes"><span>Yes, send these four details to Nu/Gen so they can contact me about their service.</span></label>
    <button class="btn btn-amber" type="submit">Send my details to Nu/Gen</button>
    <p class="note">We keep a copy as a record of the introduction. <a href="/terms/#privacy">Privacy</a></p>
  </form>
</div></section>
<section class="sec"><div class="wrap"><div class="sec-head center"><h2>What to know first</h2></div>
  <div class="faq"><details open><summary>How many leads will I get?</summary><p>Merriton doesn't promise a number of leads or an income. Ask Nu/Gen what they'd expect for your business, and what it depends on.</p></details>
  <details><summary>Is it right for me?</summary><p>It suits owners who can take on more work, and whose extra jobs would cover the monthly cost. If you're already full, skip it.</p></details>
  <details><summary>Do I need a Merriton website?</summary><p>You need a good website, because that's where the ads send people. If yours already does the job, keep it.</p></details></div>
</div></section>""".replace("__LOGO__", NUGEN_LOGO), script="""<script>
{const f=document.querySelector("form.formcard");f.addEventListener("focusin",()=>{f.started.value=f.started.value||Date.now()});let t=new URLSearchParams(location.search).get("src")||"";try{t=t||sessionStorage.src||""}catch{}if(/^[a-z0-9-]{1,16}$/.test(t))f.from.value+=" / "+t}
</script>
""")
    (ROOT / "more-leads/thanks").mkdir(exist_ok=True)
    page("more-leads/thanks", "Introduction request | Merriton Digital Group", "Your Nu/Gen introduction.", """<section class="sec"><div class="wrap wait"><div id="ok"><h1>Done. Your details are on their way.</h1><p class="lead">Nu/Gen will call the number you gave us.</p><div class="cta"><a class="btn btn-amber" href="/">Back to home</a></div></div>
<div id="no" hidden><h1>We couldn't take that request</h1><p class="lead">Check that every box was filled in, with a 10-digit phone number and the box ticked. You can also text your business name and city to <a href="tel:+15873660999">587-366-0999</a> and ask for Nu/Gen.</p><div class="cta"><a class="btn btn-amber" href="/more-leads/#intro">Back to the form</a></div></div></div></section>""", index=False, script="""<script>
if(new URLSearchParams(location.search).get("e")){document.getElementById("ok").hidden=true;document.getElementById("no").hidden=false}
</script>
""")

# ---------- buy ----------
buy_plans = PLANS
for name in ("Website", "Website + CRM", "Everything"):
    url = PAY[name] or f"mailto:merritongroup@gmail.com?subject={name.replace(' ', '%20').replace('+', '%2B')}%20package"
    buy_plans = re.sub(r'<a class="btn btn-(line|amber)" href="#preview">Get my free preview</a>', lambda m: f'<a class="btn btn-{m.group(1)}{" pay" if PAY[name] else ""}" href="{url}">{"Choose " + name if PAY[name] else "Email us to order"}<svg><use href="#i-arrow"/></svg></a>', buy_plans, count=1)
page("buy", "Choose your website package | Merriton Digital Group", "Website $900 once. Website + CRM $900, then $99 a month. Your preview becomes your own site.", f"""<section class="sec" style="padding-top:64px"><div class="wrap">
  <div class="sec-head center"><h1 style="font-size:clamp(32px,4.4vw,48px)">Take your site live</h1>
  <p class="lead" id="for">Pick a package and pay online. Your preview becomes your own site as soon as the payment goes through.</p>
  <p id="nopv" style="margin-top:12px">Haven't seen a preview yet? <a href="/#preview">Get yours free first</a>.</p></div>
  {buy_plans}
  <p class="fine">Extra pages without the CRM? <a class="pay" href="{PAY["Premium"]}"><b>Choose Premium, $1,200</b></a>. Dental and health offices: please pick Website or Premium. The CRM isn't offered to you yet.</p>
  <p class="fine">Secure card checkout by Stripe, in Canadian dollars. Website and Premium are one payment. With a CRM, today's total is the one-time price plus the first $99, and the $99 repeats each month until you cancel. By paying you agree to our <a href="/terms/">terms</a>.</p>
  <p class="fine"><b>After year one,</b> we can keep a website going for $39 a month. It's optional, and the domain is yours either way. With a CRM, your $99 already covers it.</p>
  <p class="fine"><b>Want us to handle regular updates?</b> On a website without a CRM, Care Plus is $79 a month, also optional. Premium includes edits for the first 6 months, so there's no need for it before month 7. The CRM plan already covers everything in Care Plus.</p>
</div></section>
<section class="sec alt"><div class="wrap"><div class="sec-head"><h2>What happens after you pay</h2></div>
  <div class="steps">
    <div class="step"><span class="n">1</span><h3>Add your details</h3><p>A 5-minute form for your logo, photos, hours, services and the domain you want. Your site updates as soon as you send it.</p></div>
    <div class="step"><span class="n">2</span><h3>Check it over</h3><p>Change your details any time with the same form. For anything the form can't do, two rounds of changes by us are included, and we fix our own mistakes free.</p></div>
    <div class="step"><span class="n">3</span><h3>Go live on your own domain</h3><p>We connect your domain about a week from when we have your details.</p></div>
  </div>
  <p class="fine"><b>Bought the CRM too?</b> It comes with your website. We email you a link, and you sign in with a code sent to your email, so there's no password to remember. Requests from your website then show up in it by themselves, and you add your own team.</p>
  <p class="fine">Questions first? Call or text <a href="tel:+15873660999">587-366-0999</a> or email <a href="mailto:merritongroup@gmail.com">merritongroup@gmail.com</a>.</p>
</div></section>""", index=False, script="""<script>
const site=new URLSearchParams(location.search).get("site")||"";
if(/^[a-z0-9][a-z0-9-]{1,60}$/.test(site)){
  document.querySelectorAll(".pay").forEach(a=>a.href+="?client_reference_id="+site);
  const n=document.getElementById("nopv");n.textContent="Your preview: ";const a=document.createElement("a");a.href="/"+site+"/";a.textContent=location.host+"/"+site+"/";n.append(a);
  try{localStorage.setItem("mdg_preview",location.origin+"/"+site+"/")}catch{}
}
</script>
""")

# ---------- shown when a preview request can't be taken (a good one goes straight to the preview) ----------
page("preview", "Your website preview | Merriton Digital Group", "Your free website preview.", """<section class="sec"><div class="wrap wait">
  <div id="w-fields"><h1>Something was missing</h1><p class="lead">Check that you filled in your business name, town, email and a 10-digit phone number, with no web links in the boxes.</p><div class="cta"><a class="btn btn-amber" href="/#preview">Back to the form</a></div></div>
  <div id="w-thanks" hidden><h1>Got it, thank you</h1><p class="lead">We'll email you.</p></div>
  <div id="w-busy" hidden><h1>We couldn't take that request</h1><p class="lead">Please email your business name, trade and town to <a href="mailto:merritongroup@gmail.com?subject=Free%20website%20preview">merritongroup@gmail.com</a>, or text them to <a href="tel:+15873660999">587-366-0999</a>, and we'll make it for you.</p></div>
</div></section>""", index=False, script="""<script>
const q=new URLSearchParams(location.search),is=q.get("e")==="busy"?"busy":q.get("s")?"thanks":"fields";
for(const x of ["fields","thanks","busy"])document.getElementById("w-"+x).hidden=x!==is;
</script>
""")

# ---------- terms and privacy ----------
page("terms", "Terms and privacy | Merriton Digital Group", "What you get, what it costs, and how Merriton Digital Group handles your information.", """<section class="sec"><div class="wrap prose">
<h1 style="font-size:clamp(32px,4.4vw,46px)">Terms and privacy</h1>
<p>Plain answers about buying a website from Merriton Digital Group. Questions? Call or text <a href="tel:+15873660999">587-366-0999</a> or email <a href="mailto:merritongroup@gmail.com">merritongroup@gmail.com</a>.</p>
<h2>Previews</h2>
<p>Previews are free, with no obligation. A preview is marked as unofficial, and we ask search engines not to list it. The email with your preview link also has a link to take it down, or you can ask us to.</p>
<h2>What you're buying</h2>
<ul><li><b>Website (Standard), $900 one time:</b> your preview finished with your photos and logo, click-to-call, a quote form to your email, your Google reviews and service-area map, and your own domain and hosting for the first year.</li>
<li><b>Premium, $1,200 one time:</b> everything in Standard, plus up to 5 extra service pages, Google Business Profile setup, and 6 months of free edits, up to 2 small edits a month.</li>
<li><b>Website + CRM, $900 once, then $99 a month:</b> everything in Website, plus a CRM made to match your website, where requests from your website show up by themselves. Includes sign-ins for managers and team members.</li>
<li><b>Everything, $1,200 once, then $99 a month:</b> the Premium website and its Google Business Profile setup, plus the CRM. The CRM plan's edits take the place of Premium's 6 months of free edits.</li>
<li><b>CRM plan, $99 a month:</b> comes with Website + CRM and Everything. It covers your CRM, hosting, domain renewal, nightly backups, up to 4 small edits a month (1 hour in total) and keeping your Google Business Profile current. It takes the place of the Care plan and Care Plus. The first $99 is charged with your website, then the same card is charged on that date each month until you cancel.</li>
<li><b>Care plan, $39 a month, optional:</b> hosting, domain renewal and one small edit a month after year one.</li>
<li><b>Care Plus, $79 a month, optional:</b> up to 4 small edits a month (1 hour in total), your Google Business Profile kept current, and hosting and domain renewal after year one. Cancel any time.</li>
<li><b>Google Setup, $450 one time:</b> your Google Business Profile set up or corrected, website titles and business details fixed, up to 3 service or town pages, Google Search Console, and a review link with a QR code.</li>
<li><b>Local SEO, $299 a month, optional:</b> one new or rewritten page, profile upkeep, draft review replies, up to 4 small edits and a report each month. It starts after Google Setup or a Premium website. Cancel any time.</li></ul>
<p>We don't promise Google rankings, calls or sales. You stay the owner of your Google Business Profile, which Google provides free. If you leave, we give up our access within 7 business days.</p>
<p>Prices are in Canadian dollars, plus GST where applicable.</p>
<h2>Changes and timing</h2>
<p>Your price includes two rounds of changes before launch. Send each round as one list. Anything we got wrong, we fix free. A small edit is a change to text, photos, hours, prices or services on a page you already have, 30 minutes or less. Extra work is $75 an hour, and we always quote it first.</p>
<p>Your site is online at a Merriton address as soon as you pay, and it updates when you send your details form. It goes live on your own domain in about a week from when we have your payment and your details form. Missing details or late replies can make it longer.</p>
<h2>What we need from you</h2>
<p>Accurate details, and photos and a logo you own or have permission to use.</p>
<h2>Ownership</h2>
<p>Your domain is registered in your name and stays yours. There's no long-term contract.</p>
<h2 id="crm">Your CRM</h2>
<p>The CRM keeps your customers, jobs and requests in one place. It doesn't send invoices, take payments or send texts by itself, and it isn't available to dental or health offices or for patient records.</p>
<p><b>Your customers' information is yours.</b> You decide what goes in, and you're responsible for having permission to collect it and for using it properly. We store it for you and only look at it to run the CRM, fix a problem or help you when you ask. We never sell it or contact your customers. Please don't put health details, card numbers or government ID numbers in it.</p>
<p><b>How we protect it:</b> each business's data is stored separately. Everyone has their own sign-in with a code sent to their email, team members see only the jobs given to them, and removing someone locks them out right away. We make a copy every night and keep copies for 30 days.</p>
<p><b>Cancelling:</b> call, text or email us any time. Your CRM keeps working to the end of the month you've paid for, then it switches off. We don't refund part of a month. If that happens in the first year, your website stays up for the rest of that year, because your one-time payment covers it. After that, hosting is $39 a month if you want us to keep it going. If a payment fails, we'll contact you before anything is switched off.</p>
<p><b>If you leave:</b> a manager can download your customers and jobs at any time, so please do that before your plan ends. Ask us to delete your data and we'll delete it, copies included, within 30 days.</p>
<p><b>If something goes wrong:</b> if we learn that someone got into your data who shouldn't have, we'll tell you without delay, with what we know and what we're doing, so you can tell your customers if you need to.</p>
<h2>If something goes wrong</h2>
<p>Contact us and we'll work it out with you directly.</p>
<h2 id="privacy">Privacy</h2>
<p><b>What we collect:</b> what you type into our forms (business name, your name, email, phone, town, trade and services), and after you buy, the details, photos and logo you send us. Stripe takes your payment. We never see your full card number.</p>
<p><b>What we use it for:</b> building your preview and website, answering you, and following up about your request. We note when you open the preview link we email you, and we use a scrambled form of your internet address to limit spam. We don't sell it.</p>
<p><b>If you ask for a Nu/Gen introduction:</b> we send Nu/Gen, a separate company, the business name, type of work, city and phone number you typed in that form, only after you tick the box. What they do with it after that is up to their own privacy practices. We keep a dated copy.</p>
<p><b>What's public:</b> your preview is a web page anyone with the link can open. It shows your business name, phone, town and services. Your own name and email are not on it.</p>
<p><b>Who stores it:</b> Netlify (this website, its forms, your preview and your site), GitHub (some older previews), Google (our email) and Stripe (payments). Some of them store information outside Canada.</p>
<p><b>If you use our CRM:</b> Netlify stores your CRM data and Google delivers the sign-in emails. Both may store or process information in the United States. Alberta's privacy law asks you to tell your own customers if their information is stored outside Canada. You can send them to this page, or contact us with questions.</p>
<p><b>Visit counts:</b> we count visits to our pages and which link or website they came from, as daily totals. The count uses no cookies and stores no names or IP addresses. If you send us a form, we note which page and link it came from.</p>
<p><b>Your choices:</b> ask us to show you, correct or delete your information at any time. Every follow-up email has a link to stop them. Austin Thornhill is responsible for privacy at Merriton: merritongroup@gmail.com.</p>
</div></section>""")

# ---------- what a website costs (people search for this; competitors' prices were read from their own public pages on the date shown) ----------
COST_ROWS = [("A builder you run yourself, prepaid for the year", "about $75 a month", "You or their team sets it up. The bill never ends, and the site usually stays with them if you stop."),
             ("A small web company, a few pages", "$500 to $1,500 once", "Check what's on top. One we read charges $49 a month for upkeep, another needs a care plan of about $160 a month."),
             ("A design studio, built from scratch", "$4,500 to $10,000 once", "Makes sense for an online store, a large company or something unusual."),
             ("Merriton", "$900 or $1,200 once", "Domain and the first year of hosting included. After that, hosting is $39 a month if you want us to keep doing it. You see your site before you pay.")]
COST_FAQ = [("What's the cheapest way to get a website?", "Build it yourself with a website builder. It costs a monthly fee and your evenings. If you have the time and like that sort of thing, it's a fair choice."),
            ("Why do prices differ so much?", "Mostly hours. A studio that designs every page from scratch spends weeks on it. A plumber's site with five sections doesn't need that."),
            ("What does it cost after the first year?", "Ask for this number in writing. Every site needs a domain and hosting, and many companies add upkeep. With us, hosting for a website is $39 a month after the first year, and Care Plus is $79 a month if you want us to make small changes for you. Both are optional. A website with a CRM is $99 a month from launch, hosting and small changes included."),
            ("Who owns the web address?", "With us, you do. Your domain is registered in your name, and there's no contract. Ask anyone else the same question before you sign, especially on a monthly plan."),
            ("Do you charge GST?", "Prices here are in Canadian dollars, plus GST where applicable.")]
rows = "".join(f"<tr><th scope=\"row\">{e(a)}</th><td><b>{e(b)}</b></td><td>{e(c)}</td></tr>" for a, b, c in COST_ROWS)
page("website-cost", "How Much Does a Website Cost in Alberta? (2027 prices)", "What Alberta web companies charge for a small business website in 2027, what to ask about monthly fees, and how to see yours before you pay.", f"""<section class="phero"><div class="wrap">
  <h1>What a small business website costs in Alberta</h1>
  <p class="lead">For a local service business, most one-time prices we found run from $500 to $1,500 for a few pages. Studios charge $4,500 and up. The part people miss is the monthly bill that comes after.</p>
  <div class="cta"><a class="btn btn-amber" href="#preview">See my site before I pay</a><a class="btn btn-ghost" href="#ask">Questions to ask first</a></div>
</div></section>
<section class="sec"><div class="wrap">
  <div class="sec-head"><h2>Real prices, side by side</h2><p class="lead">We read the public price pages of web companies serving Calgary on January 1, 2027. Prices change, so check before you decide.</p></div>
  <div class="ptable"><table><thead><tr><th scope="col">Who builds it</th><th scope="col">Price</th><th scope="col">What to know</th></tr></thead><tbody>{rows}</tbody></table></div>
</div></section>
<section class="sec alt"><div class="wrap prose">
  <h2 style="margin-top:0">Add up three years, not one</h2>
  <p>A $75 monthly plan looks small. Over three years it comes to $2,700. A $900 site with our $39 hosting from year two comes to $1,836 over the same three years, with no contract.</p>
  <p>An $800 site that needs a $160 monthly plan comes to about $6,560. That plan may well include more help than ours, so compare what you'd use.</p>
  <h2 id="ask">Ask these before you pay anyone</h2>
  <ul><li>What do I pay each month after it's live, and can I stop?</li><li>Who owns the domain name and the website if I leave?</li><li>Is the domain included, and for how long?</li><li>What does a small change cost, like new hours?</li><li>Can I see it before I pay?</li></ul>
  <p>If someone promises you first place on Google, walk away. Nobody controls that, including us.</p>
  <h2>When you don't need to spend anything yet</h2>
  <p>If you're booked solid and happy with your customers, wait. A free Google Business Profile is a good first step, and you can set that up yourself.</p>
</div></section>
{form("website-cost")}
<section class="sec"><div class="wrap">
  <div class="sec-head center"><h2>Questions about price</h2></div>
  <div class="faq">{"".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in COST_FAQ)}</div>
  <p class="fine">Not sure a site is worth it? <a href="/no-website/">See what having none can cost</a>.</p>
</div></section>""", local_form=True)

# ---------- sample site (made-up business, so people can see the product) ----------
import auto_demo  # noqa: E402
acc, dark = auto_demo.PALETTE["plumbing"]
sample = {"slug": "sample", "name": "Your Business Plumbing", "trade": "plumbing", "phone": "587-366-0999", "city": "Medicine Hat", "region": "AB",
          "tagline": "This is a sample. Yours will have your name, number, town and services.", "highlights": ["Your selling points go here", "Your towns, your hours", "One tap to call you"],
          "services": auto_demo.DEFAULT_SERVICES["plumbing"], "areas": ["Medicine Hat"] + auto_demo.NEARBY["medicine hat"], "accent": acc, "dark": dark}
s = build_site.build(sample)
s, n = re.subn(r'<div class="demo">.*?</a></div>', '<div class="demo"><span><b>Sample site</b> by Merriton Digital Group. Not a real business.</span><a href="/#preview">Get yours free</a></div>', s, count=1, flags=re.S)
assert n == 1
s = re.sub(r"Preview by Merriton Digital Group · 587-366-0999\. Not affiliated with or endorsed by [^.]*\.", "Sample by Merriton Digital Group · 587-366-0999. Not a real business.", s)
s = s.replace("Your Business Plumbing | website preview", "Sample website by Merriton Digital Group").replace("A free website preview built for Your Business Plumbing by Merriton Digital Group.", "See what a Merriton website looks like.").replace(f"{SITE}/sample/og.png", f"{SITE}/brand/og-home.png?v=4")
(ROOT / "sample").mkdir(exist_ok=True)
(ROOT / "sample/index.html").write_text(s.replace("</body>", HIT + "</body>"))

# ---------- search engines ----------
today = datetime.date.today().isoformat()
urls = [""] + [f"{p}/" for p in TRADES] + ["no-website/", "website-cost/", "local-seo/", "terms/"] + (["more-leads/"] if NUGEN else [])
(ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"<url><loc>{SITE}/{u}</loc><lastmod>{today}</lastmod></url>\n" for u in urls) + "</urlset>\n")
# Demos and private pages carry a noindex tag. Search engines must be able to read them to see it, so they are not blocked here.
(ROOT / "robots.txt").write_text(f"User-agent: *\nDisallow: /hub/\nDisallow: /tools/\nDisallow: /api/\n\nSitemap: {SITE}/sitemap.xml\n")
print("built", len(TRADES), "trade pages, buy, preview, terms, sample, sitemap, robots")
