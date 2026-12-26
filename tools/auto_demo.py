"""Starting content for a new demo: trade keywords, default services, colours and nearby towns. No ratings, reviews or claims are invented.
netlify/lib/render.mjs uses these through tools/export_data.py, so run that (or build_public.py) after a change here.
"""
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
