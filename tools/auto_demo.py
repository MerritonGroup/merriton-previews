#!/usr/bin/env python3
"""Build a preview demo from a rep's quick request (run by the build-demo GitHub Action).

Reads the request from environment variables so nothing a rep types is ever put on a
shell command line: BUSINESS, PHONE, TOWN, TRADE, SERVICES, REP, SLUG.
Writes <slug>/index.html, adds the lead to tools/leads_auto.json and tools/hub_leads.json
(claimed by the rep who asked), and rebuilds the rep home base.
Uses only what the rep entered: no ratings, reviews or claims are invented.
"""
import json, os, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
import build_site  # noqa: E402

# Same list as RESERVED in netlify/lib/site.mjs.
RESERVED = {"hub", "rep", "site", "start", "starter", "agreement", "tools", "clients", "netlify", "live-test", "brand", "assets", "api",
            "buy", "preview", "open", "sample", "no-website", "terms", "plumber-websites", "hvac-websites", "electrician-websites", "roofing-websites",
            "auto-repair-websites", "landscaping-websites"}
TRADES = {  # start of a word in the rep-facing label -> builder trade ("air" must not match "Auto repair")
    "plumb": "plumbing", "heat": "plumbing", "gas": "plumbing",
    "hvac": "hvac", "furnace": "hvac", "air": "hvac",
    "auto": "auto", "mechanic": "auto", "car": "auto",
    "roof": "roofing", "exterior": "roofing", "siding": "roofing",
    "electric": "electrical", "landscap": "landscaping", "yard": "landscaping",
}
DEFAULT_SERVICES = {
    "plumbing": [["Repairs", "Leaks, clogs, fixtures and pipes.", "wrench"], ["Water heaters", "Repair and replacement.", "flame"],
                 ["Drains", "Clearing and camera checks.", "drop"], ["Renovations", "Kitchens, baths and basements.", "home"]],
    "hvac": [["Furnace repair", "Get the heat back on.", "flame"], ["AC service", "Cooling repairs and installs.", "snow"],
             ["Maintenance", "Seasonal tune-ups.", "check"], ["New systems", "Quotes on replacements.", "home"]],
    "auto": [["Diagnostics", "Find the problem fast.", "gauge"], ["Repairs", "Brakes, suspension, engine and more.", "wrench"],
             ["Maintenance", "Oil, fluids and inspections.", "check"], ["Tires", "Changeovers and repairs.", "car"]],
    "roofing": [["Roof repairs", "Leaks, shingles, wind and hail damage.", "wrench"], ["Replacements", "Full tear-off and re-roof.", "home"],
                ["Eavestroughs", "Gutters and downspouts.", "drop"], ["Inspections", "Know where your roof stands.", "check"]],
    "electrical": [["Repairs", "Outlets, breakers and troubleshooting.", "wrench"], ["Renovations", "Wiring for new spaces.", "home"],
                   ["Panel upgrades", "More capacity, safely.", "shield"], ["Lighting", "Indoor and outdoor installs.", "check"]],
    "landscaping": [["Yard care", "Mowing, cleanup and upkeep.", "check"], ["Landscaping", "New beds, sod and design.", "home"],
                    ["Hardscaping", "Patios, paths and walls.", "shield"], ["Snow removal", "Seasonal clearing.", "snow"]],
    "general": [["Service calls", "Tell us what you need.", "wrench"], ["Quotes", "Clear pricing up front.", "check"],
                ["Local", "Based right here.", "pin"], ["Easy to reach", "Call or send a request.", "phone"]],
}
PALETTE = {"plumbing": ("#0284c7", "#0b1724"), "hvac": ("#dc2626", "#1a1010"), "auto": ("#f59e0b", "#141414"),
           "roofing": ("#ea580c", "#1c1410"), "electrical": ("#eab308", "#13151c"), "landscaping": ("#16a34a", "#0f1a12"),
           "general": ("#2563eb", "#0f172a")}
NEARBY = {
    "medicine hat": ["Redcliff", "Dunmore", "Desert Blume", "Seven Persons"], "strathmore": ["Carseland", "Rockyford", "Standard", "Cheadle"],
    "brooks": ["Duchess", "Rosemary", "Bassano", "Tilley"], "lethbridge": ["Coaldale", "Coalhurst", "Picture Butte", "Raymond"],
    "red deer": ["Sylvan Lake", "Blackfalds", "Penhold", "Innisfail"], "airdrie": ["Calgary", "Crossfield", "Balzac", "Irricana"],
    "okotoks": ["High River", "Calgary", "Black Diamond", "De Winton"], "high river": ["Okotoks", "Nanton", "Aldersyde", "Cayley"],
    "camrose": ["Wetaskiwin", "Bashaw", "Tofield", "Bittern Lake"], "lloydminster": ["Vermilion", "Kitscoty", "Marwayne", "Paradise Hill"],
}

def pick_trade(text):
    t = text.lower()
    for k, v in TRADES.items():
        if re.search(r"\b" + k, t): return v
    return "general"

def main():
    env = os.environ
    name = env["BUSINESS"].strip()[:80]
    phone = env["PHONE"].strip()[:30]
    town = env["TOWN"].strip().title()[:40]
    slug = env["SLUG"].strip()
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]{1,60}", slug) or slug in RESERVED:
        sys.exit(f"bad slug {slug!r}")
    if (ROOT / slug).exists():
        sys.exit(f"{slug} already exists")
    trade = pick_trade(env.get("TRADE", ""))
    typed = [s.strip() for s in re.split(r"[,\n;]", env.get("SERVICES", "")) if s.strip()][:6]
    services = [[s[:40].capitalize(), "Call for details and a quote.", "check"] for s in typed]
    have = {s[0].lower() for s in services}
    services += [d for d in DEFAULT_SERVICES[trade] if d[0].lower() not in have][:max(0, 4 - len(services))]
    acc, dark = PALETTE[trade]
    lead = {
        "slug": slug, "name": name, "trade": trade, "phone": phone, "city": town, "region": "AB",
        "tagline": f"Local {build_site.TRADE[trade]['label']} in {town}. Call for a straight answer.",
        "highlights": [f"Based in {town}", "Locally owned", "Easy to reach: call or send a request"],
        "services": services, "areas": [town] + NEARBY.get(town.lower(), []), "accent": acc, "dark": dark,
    }
    out = ROOT / slug; out.mkdir()
    (out / "index.html").write_text(build_site.build(lead))

    for f, item in (("leads_auto.json", lead),
                    ("hub_leads.json", {"name": name, "city": town, "phone": phone, "slug": slug, "stage": "Demo ready", "rep": env.get("REP", "")})):
        p = ROOT / "tools" / f
        data = json.loads(p.read_text()) if p.exists() else []
        data.append(item); p.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n")
    import export_data; export_data.main()  # so a paid copy of this demo can be served by netlify/functions/site-page.mjs
    print("built", out)

if __name__ == "__main__":
    main()
