#!/usr/bin/env python3
"""Merriton Digital Group site builder.

One builder, two modes:
  preview (default): concept banner, noindex, demo form, social preview image
  live (--live):     no banner, indexable, Netlify Forms, local SEO pack
                     (LocalBusiness schema, favicon, robots.txt, sitemap.xml when the domain is known)
Premium (--premium, or "tier": "premium" on the lead) adds a page per service under services/<slug>/.

Variety: every site gets a layout (3), a headline and an Alberta hero photo. Businesses in the same
town get different combinations, so two demos side by side never look like the same page.

Optional lead fields (fill these in at go-live, from the client):
  photos:        [["path or URL", "alt text"], ...]   the client's own job photos -> gallery
  testimonials:  [{"text": "...", "name": "..."}]     real Google reviews, quoted with the client's OK
  badges:        ["Licensed", "Fully insured", "WCB covered"]   only what the client confirms
  hours:         "Mon-Fri 8-5, emergency calls 24/7"
  google_url:    link to the Google Business Profile reviews
  domain:        "bergersplumbing.ca"  (canonical, sitemap, schema url)
  layout / headline / hero: force a variant (0-2 / index / photo name)

Usage:
  python3 build_site.py leads_mh.json                 # build previews for every lead
  python3 build_site.py leads_mh.json --only bergers-plumbing --live --out clients [--premium]
"""
import json, html, argparse, pathlib, urllib.parse, datetime, hashlib, re, shutil

AGENCY = "Merriton Digital Group"
AGENCY_PHONE = "587-366-0999"
PREVIEW_BASE = "https://merriton-previews.netlify.app"
ROOT = pathlib.Path(__file__).resolve().parent.parent
LEAD_FILES = ["leads_all.json", "leads_batch2.json", "leads_batch3.json", "leads_batch4.json", "leads_auto.json"]

TRADE = {
    "plumbing": dict(label="plumbing & heating", cta="Request service", schema="Plumber", opts=["Repair or emergency", "Renovation or install quote", "Something else"]),
    "hvac": dict(label="heating & air", cta="Request service", schema="HVACBusiness", opts=["Repair", "New system quote", "Maintenance"]),
    "auto": dict(label="auto repair", cta="Book an appointment", schema="AutoRepair", book=True, s2="You get a straight answer on what the job needs.", opts=["Repair or diagnosis", "Maintenance", "Something else"]),
    "roofing": dict(label="roofing & exteriors", cta="Request an estimate", schema="RoofingContractor", opts=["Roof repair", "Replacement estimate", "Storm damage"]),
    "electrical": dict(label="electrical", cta="Request service", schema="Electrician", opts=["Repair or troubleshooting", "New install quote", "Something else"]),
    "landscaping": dict(label="landscaping", cta="Request a quote", schema="HomeAndConstructionBusiness", opts=["Yard project quote", "Maintenance", "Something else"]),
    "general": dict(label="services", cta="Request service", schema="LocalBusiness", opts=["Repair or service call", "Quote for a project", "Something else"]),
    # Industries beyond the trades (added Jan 1, 2027). Any COPY line can be set per industry.
    "detailing": dict(label="detailing", h3="You pick it up clean", cta="Book a detail", schema="AutoWash", book=True, opts=["Interior", "Exterior", "Full detail", "Something else"],
        ph="What do you drive, and what shape is it in?", s1="Call {ph} or use the form below. Tell us the vehicle and what you'd like done.",
        s2="You get a price and a time that works for you.", s3="You get your vehicle back clean, inside and out.",
        why="You want it done properly by someone who takes care with your vehicle.",
        detail="Tell us the vehicle and the shape it's in, and we'll tell you what it takes and what it costs."),
    "cleaning": dict(label="cleaning", h3="You come home to clean", cta="Get a quote", schema="LocalBusiness", opts=["Regular cleaning", "One-time or deep clean", "Move-in or move-out", "Business cleaning"],
        ph="Roughly how big is the place, and how often?", s1="Call {ph} or use the form below. Tell us about the place.",
        s2="You get a price and a day that works for you.", s3="You come back to a clean place, from a local team.",
        why="You want someone you're comfortable having in your home or business, who shows up when they said they would.",
        detail="Tell us the size of the place and how often you'd like it done, and we'll give you a clear price."),
    "painting": dict(label="painting", cta="Request an estimate", schema="HousePainter", opts=["Interior", "Exterior", "Commercial", "Something else"],
        ph="Which rooms or areas, and roughly how big?", why="You want clean lines, a tidy job site and a clear price before anyone opens a can.",
        s1="Call {ph} or use the form below. Tell us what needs painting.", s2="We have a look and give you a clear price.", s3="We prep, paint and clean up after ourselves.",
        detail="Tell us about the space and we'll give you a clear estimate before any work starts."),
    "moving": dict(label="moving & junk removal", cta="Get a quote", schema="MovingCompany", opts=["Moving", "Junk removal", "Delivery or hauling", "Something else"],
        ph="What needs to go, from where, and when?", s1="Call {ph} or use the form below. Tell us what needs to go and when.",
        s2="You get a clear price and a day.", s3="We load it, haul it and leave the place tidy.", why="You want a local crew that shows up on the day and handles your things with care.",
        detail="Tell us what needs to go, from where and when, and we'll give you a clear price."),
    "beauty": dict(label="hair & beauty", h3="You come in", cta="Request an appointment", schema="BeautySalon", place=True, book=True, opts=["New client", "Returning client", "Question about a service"],
        ph="What would you like done, and which days work?", how="Booking is easy", s1="Call {ph} or use the form below. Tell us what you'd like done.",
        s2="We find a time and tell you the price.", s3="Sit back. We take care of the rest.", why="You want to know what's offered, where to go and how to book, without digging for it.",
        detail="Not sure what to book? Tell us what you have in mind and we'll point you to the right appointment."),
    "pets": dict(label="pet grooming", h3="We take it from there", cta="Request an appointment", schema="LocalBusiness", place=True, book=True, opts=["Full groom", "Bath and brush", "Nails", "Something else"],
        ph="Your pet's breed, size and anything we should know", how="Booking is easy", s1="Call {ph} or use the form below. Tell us about your pet.",
        s2="You get a time and a price.", s3="We let you know when your pet is ready to go home.", why="You want your pet with someone patient who tells you exactly what's included.", detail="Tell us your pet's breed, size and coat, and we'll tell you what it takes and what it costs."),
    "fitness": dict(label="fitness & training", h3="You start", cta="Get started", schema="LocalBusiness", place=True, opts=["Personal training", "Classes", "Just a question"],
        ph="What would you like to work on?", how="Starting is easy", s1="Call {ph} or use the form below. Tell us what you'd like to work on.",
        s2="We talk about where you're at and what would suit you.", s3="You come in for your first session.",
        why="You want to know what to expect before you walk in the door.", detail="New to this? That's fine. Tell us where you're starting from and we'll talk about what suits you."),
    "photo": dict(label="photography", h3="You get your photos", cta="Ask about a date", schema="LocalBusiness", opts=["Family or portrait", "Wedding or event", "Business", "Something else"],
        ph="What's the occasion, and do you have a date?", how="Booking is easy", s1="Call {ph} or use the form below. Tell us the occasion and the date.",
        s2="We check the date, go over what you'd like and give you a price.", s3="We take the photos and send you the finished set.",
        work="Recent work", why="You want to see the work, know the price and get an answer about your date.", detail="Tell us the date, the place and what you have in mind, and we'll tell you what's included and what it costs."),
    "realestate": dict(label="real estate", h3="You make your move", cta="Get in touch", schema="RealEstateAgent", brokerage=True, opts=["Buying", "Selling", "Both", "Just a question"],
        ph="What are you looking for, and where?", tag="Real estate in {city}. Call with any question about buying or selling.", how="Getting started is easy",
        s1="Call {ph} or use the form below. Tell us what you're planning.", s2="We talk about your timing, your budget and what happens first.",
        s3="You get a plan, and someone to call at every step.", why="Buying or selling is a big decision. You want clear answers from someone who knows the area.",
        talk="Have a question about buying or selling? Ask, with no pressure.", detail="Tell us what you're planning and we'll walk you through what happens next."),
    "dental": dict(label="dental care", h3="You come in", cta="Request an appointment", schema="Dentist", place=True, book=True, private=True, opts=["New patient", "Current patient", "General question"],
        tag="Dental care in {city}. Call to book or ask a question.", how="Booking is easy", s1="Call {ph} or use the form below. We only need your name and number.",
        s2="We call you back to find a time and answer your questions.", s3="Come in for your visit. We explain your options before anything starts.",
        why="You want a clinic that's easy to reach and explains things plainly.", detail="Call us with any questions. We'll explain your options and the cost before anything starts."),
    "health": dict(label="health & wellness", h3="You come in", cta="Request an appointment", schema="LocalBusiness", place=True, book=True, private=True, opts=["New client", "Current client", "General question"],
        tag="Health and wellness in {city}. Call to book or ask a question.", how="Booking is easy", s1="Call {ph} or use the form below. We only need your name and number.",
        s2="We call you back to find a time and answer your questions.", s3="Come in for your visit. We explain what to expect before we start.",
        why="You want a practice that's easy to reach and explains things plainly.", detail="Call us with any questions, and we'll explain what to expect."),
    "professional": dict(label="professional services", cta="Get in touch", schema="ProfessionalService", opts=["New client", "Current client", "Just a question"],
        ph="What can we help with? Leave out anything private.", tag="Professional services in {city}. Call with your question.", how="Getting started is easy", s1="Call {ph} or use the form below. Tell us what you need help with.",
        s2="We talk about your situation, what's involved and what it costs.", s3="We get to work and keep you posted.",
        why="You want clear answers, a clear price and someone who calls you back.", detail="Tell us what you need help with and we'll explain what's involved and what it costs."),
}
# Page wording every industry uses unless its TRADE entry says otherwise. {ph} {city} {label} are filled in.
COPY = {
    "tag": "Local {label} in {city}. Call for a straight answer.",
    "why": "When something needs fixing, you want a straight answer from people who live here too.",
    "how": "Getting help is easy", "s1": "Call {ph} or use the form below. Tell us what's going on.",
    "s2": "You get a straight answer on what the job needs and when we can get there.",
    "s3": "Good work, cleaned up after, from a local {label} team.",
    "h3": "We get it done", "ph": "Tell us a bit about the job", "work": "Recent jobs", "talk": "Call for the fastest answer.",
}
# place=True: customers come to them, so no "areas we serve" wording. private=True: the form never asks for health details.
# brokerage=True: Alberta's real estate rules want the brokerage name, exactly as licensed, on every page.
PRIVATE_NOTE = "Please don't send health details here. We'll ask when we call."
BROKERAGE_TODO = "Your brokerage name goes here, exactly as it's licensed"

# Headlines: *word* is highlighted in the accent colour. No claims we can't back up.
HEADLINES = {
    "plumbing": ["Leaks, drains and no-heat calls, *handled*.", "Plumbing and heating done *right* in {city}.", "Hot water and heat, *back on*."],
    "hvac": ["Keep {city} *warm* all winter.", "Heating and cooling, *done right*.", "Comfortable home, *all year*."],
    "auto": ["Honest auto repair in *{city}*.", "Get back on the road, *{city}*.", "Straight answers about *your vehicle*."],
    "roofing": ["Roofs built for *Alberta weather*.", "Hail, wind and leaks, *fixed right*.", "A roof you can *stop worrying about*."],
    "electrical": ["Safe, tidy electrical work in *{city}*.", "Power where you *need it*.", "Electrical done *right the first time*."],
    "landscaping": ["Yards {city} is *proud of*.", "Lawns, beds and patios, *done right*.", "More time to *enjoy your yard*."],
    "detailing": ["Your vehicle, *properly clean*.", "Detailing in *{city}*, inside and out.", "Get that *new car feeling* back."],
    "cleaning": ["Come home to *clean*.", "Cleaning in *{city}* you can count on.", "Your weekend, *back*."],
    "painting": ["Fresh paint, *clean lines*.", "Painting in *{city}*, done with care.", "A new look for *your place*."],
    "moving": ["Moving day, *made easier*.", "We do the *heavy lifting*.", "Get it *gone* in {city}."],
    "beauty": ["Look good, *feel like you*.", "Your next appointment in *{city}*.", "Time for *something new*."],
    "pets": ["Happy pets, *fresh coats*.", "Pet grooming in *{city}*.", "A good groom, *gently done*."],
    "fitness": ["Get stronger in *{city}*.", "Start where *you are*.", "Training that fits *your week*."],
    "photo": ["Photos you'll *keep*.", "Photography in *{city}*.", "The day, *the way it felt*."],
    "realestate": ["Your next move in *{city}*.", "Buying or selling? *Start here*.", "Real estate, *explained plainly*."],
    "dental": ["Dental care in *{city}*.", "A clinic that's *easy to reach*.", "Your next visit, *made simple*."],
    "health": ["Care in *{city}*, close to home.", "Feel looked after, *from the first call*.", "Your next visit, *made simple*."],
    "professional": ["Clear answers in *{city}*.", "Good advice, *close to home*.", "One call, and *you'll know where you stand*."],
    "general": ["Local help in *{city}*, when you need it.", "Done right, *right here*.", "One call gets it *handled*."],
}
GENERIC_HEADLINES = ["{city}'s *trusted* {label} team.", "Your local {label} crew in *{city}*.", "Straight answers. Solid work. *Right here*."]

INTRO = {
    "plumbing": "From a dripping tap to a no-heat call in January, here's how we can help.",
    "hvac": "Furnaces, air conditioning and everything that keeps your home comfortable.",
    "auto": "Diagnostics, repairs and maintenance for the cars and trucks people drive around here.",
    "roofing": "Repairs, replacements and storm damage, for roofs that take Alberta wind, hail and snow.",
    "electrical": "Electrical work for homes and businesses, done safely and cleaned up after.",
    "landscaping": "Yard care, new landscaping and hardscaping.",
    "detailing": "From a quick clean-up to a full detail, here's what we do.",
    "cleaning": "Homes, rentals and businesses, on a schedule or just once.",
    "painting": "Inside, outside, and the prep that makes it last.",
    "moving": "Big moves, small moves, and the stuff you just want gone.",
    "beauty": "Have a look at what we offer, then call or send a request to book.",
    "pets": "Here's what we do for your pet, and how to book.",
    "fitness": "One-on-one or in a group, here's how you can train with us.",
    "photo": "Families, events and businesses. Tell us what you have in mind.",
    "realestate": "Whether you're buying, selling or just thinking about it, here's how we can help.",
    "dental": "Here's what we offer. Call if you don't see what you need.",
    "health": "Here's what we offer. Call if you don't see what you need.",
    "professional": "Here's what we help with. Not sure if it's us you need? Call and ask.",
    "general": "Straightforward work from a local team your neighbours already trust.",
}

# Helpful, general answers. They teach the visitor something and make no promises for the business.
TRADE_FAQ = {
    "plumbing": [
        ("What should I do if a pipe bursts?", "Shut off the main water valve (usually where the water line comes into the house, often in the basement), turn off the water heater, then call us at {phone}."),
        ("How long does a hot water tank last?", "Most tanks last about 8 to 12 years. Rusty water, rumbling noises or water around the base are signs it's time to look at a replacement."),
        ("How do I keep pipes from freezing in winter?", "Keep the heat on, open the cabinet doors under sinks on outside walls on very cold nights, and disconnect garden hoses before freeze-up."),
    ],
    "hvac": [
        ("How often should I change my furnace filter?", "Every 1 to 3 months during heating season, and more often if you have pets or a renovation going on."),
        ("My furnace stopped working. What should I check first?", "Make sure the thermostat is set to heat, the filter isn't clogged and the furnace switch is on. If it still won't run, give us a call at {phone}."),
        ("What if I smell gas?", "Leave the house right away, don't touch light switches, and call your gas utility's emergency line from outside."),
    ],
    "auto": [
        ("How often should I change my oil?", "Many newer vehicles go 8,000 to 16,000 km between changes on synthetic oil, and less with heavy towing or lots of short trips in the cold. Your owner's manual has the exact interval."),
        ("My check engine light is on. Is it safe to drive?", "If it's steady, book a diagnostic soon. If it's flashing, the engine is misfiring: slow down and get it looked at right away."),
        ("When should I put winter tires on?", "When temperatures stay at about 7°C or colder, which is usually October in Alberta. Winter tires grip far better on cold pavement, snow and ice."),
    ],
    "roofing": [
        ("How do I know if hail damaged my roof?", "Look for dented eavestroughs, vents and flashing, shingle granules collecting at the downspouts, or dark bruised spots on shingles. An inspection tells you for sure, which helps if you file an insurance claim."),
        ("How long does an asphalt shingle roof last?", "Usually 15 to 25 years in Alberta, depending on the shingle, the attic ventilation and how much hail and wind it sees."),
        ("What causes ice dams?", "Heat escaping into the attic melts the snow on the roof, and it freezes again at the cold eaves. Better attic insulation and ventilation are the long-term fix."),
    ],
    "electrical": [
        ("Why does my breaker keep tripping?", "Usually an overloaded circuit, a short or a ground fault. Unplug a few things and reset it once. If it trips again, call an electrician instead of resetting it over and over."),
        ("Do I need a permit for electrical work?", "Most electrical work in Alberta needs a permit and an inspection. A licensed electrician can take care of the permit for you."),
        ("Is my panel big enough for an EV charger or hot tub?", "Many older homes have 60 or 100 amp service. An electrician can do a load calculation and tell you whether you need a panel or service upgrade."),
    ],
    "landscaping": [
        ("When is the best time to lay sod?", "Spring through early fall, once the ground has thawed. Keep new sod well watered for the first two weeks."),
        ("When should I aerate my lawn?", "In spring or early fall, when the grass is growing and the soil is moist."),
        ("How early should I book a spring project?", "Spring fills up fast. Getting a quote over the winter gives you the best pick of dates."),
    ],
    "detailing": [
        ("How should I get my vehicle ready?", "Take out your valuables, car seats and anything you don't want moved. Leave the rest to us."),
        ("How long does a full detail take?", "It depends on the size of the vehicle and the shape it's in. Tell us what you drive and we'll give you a time."),
    ],
    "cleaning": [
        ("Do I need to be home?", "That's up to you. We'll sort out how to get in when you book."),
        ("What should I do before you come?", "Put away anything private or fragile, and tell us about pets. The more we know, the better we can plan."),
    ],
    "painting": [
        ("How do I get ready for painters?", "Move small and breakable things out of the room and take down pictures. We'll talk through the bigger furniture with you."),
        ("When can you paint outside in Alberta?", "Usually late spring to early fall. Most exterior paint needs dry weather and mild temperatures, overnight too."),
    ],
    "moving": [
        ("How early should I book?", "As early as you can, especially for the end of the month and the summer. Call about short notice too."),
        ("What can't you take?", "Things like propane tanks, paint and chemicals often need special disposal. Tell us what you have and we'll let you know."),
    ],
    "beauty": [("What if I need to change my appointment?", "Call us at {phone} as early as you can and we'll find another time.")],
    "pets": [
        ("What should I tell you about my pet?", "Breed, age, any health problems, and how they've done at the groomer before. It helps us keep the visit calm."),
        ("What if my pet is nervous?", "Tell us when you book, and we'll talk about how to make it easier."),
    ],
    "fitness": [("I'm a beginner. Is that okay?", "Yes. Tell us where you're starting from and if you have any injuries, and we'll talk about what suits you.")],
    "photo": [("How do I book a date?", "Call {phone} or send the form with your date and the occasion. We'll tell you if it's open.")],
    "realestate": [
        ("What should I do first if I want to buy?", "Talk to a lender or mortgage broker about what you can borrow. It tells you which homes to look at."),
        ("What should I do first if I want to sell?", "Call us. We'll talk about your timing and what similar homes near you have sold for."),
    ],
    "dental": [
        ("Can I send my health information through this site?", "Please don't. Use the form for your name and number only, and we'll go over the rest by phone or at the clinic."),
        ("What if it's an emergency?", "Call us at {phone}. If you have trouble breathing or swallowing, heavy bleeding or a serious injury, call 911 or go to the nearest emergency department."),
    ],
    "health": [("Can I send my health information through this site?", "Please don't. Use the form for your name and number only, and we'll go over the rest by phone or in person.")],
    "professional": [("What should I have ready when I call?", "A short summary of what you need and any dates that matter. Please don't send private documents through the website.")],
    "general": [],
}

# Short explainers for Premium service pages, matched on the service name.
SERVICE_DETAIL = [
    (r"water heater|hot water|tank", "Hot water tanks and tankless heaters: repairs, replacements and new installs. If your water is lukewarm, rusty or the tank is leaking at the base, it's worth a call before it fails completely."),
    (r"drain|sewer|clog", "Slow or backed-up drains, from a single sink to the main line. Clearing, camera checks to find the cause, and repairs so it doesn't keep coming back."),
    (r"furnace|heating|boiler", "Furnace and boiler repair, maintenance and replacement. A yearly tune-up catches small problems before they turn into a no-heat call on the coldest night of the year."),
    (r"gas", "Gas lines and appliance hookups for ranges, dryers, BBQs, heaters and more, done safely with the right permits."),
    (r"\bac\b|air condition|cool", "Air conditioning repair, service and new installs, so you're ready for the hot weeks of summer."),
    (r"renovat|bath|kitchen|basement", "Renovation work for kitchens, bathrooms and basements, planned with you from the rough-in to the final fixtures."),
    (r"replace|re-roof|tear", "Full roof replacements: tear-off, deck repairs where needed, underlayment, new shingles or metal, and a clean-up at the end.", "roofing"),
    (r"eavestrough|gutter|downspout", "Eavestroughs and downspouts that move water away from your roof and foundation. Repairs, replacements and seamless new installs.", "roofing"),
    (r"hail|storm|insurance|wind", "Storm and hail damage: inspections, photos for your insurance claim, temporary fixes and full repairs.", "roofing"),
    (r"inspect|estimate", "Inspections and estimates, so you know exactly where things stand before you spend a dollar."),
    (r"siding|soffit|fascia|exterior", "Siding, soffit and fascia repairs and replacements to keep the weather out and the house looking sharp.", "roofing"),
    (r"roof", "Roof repairs for leaks, missing shingles, flashing and vents, fixed before a small problem becomes a big one.", "roofing"),
    (r"diagnos|check engine|electrical system", "Computer diagnostics and honest troubleshooting. We find out what's actually wrong before anything gets replaced.", "auto"),
    (r"brake", "Brake inspections, pads, rotors, calipers and lines. If you hear grinding or the pedal feels soft, don't wait.", "auto"),
    (r"tire|tyre|wheel|align", "Tire changeovers, repairs, balancing and alignments to get the most life out of your tires.", "auto"),
    (r"oil|maintenance|service|inspection", "Oil changes, fluids, filters and scheduled maintenance that keep your vehicle reliable and your warranty in good standing.", "auto"),
    (r"diesel|truck|fleet", "Diesel and truck repair, from pickups to work trucks, to keep you on the job.", "auto"),
    (r"transmission|clutch|driveline", "Transmission, clutch and driveline work, from diagnosis to repair.", "auto"),
    (r"suspension|steering", "Suspension and steering repairs for a safer, smoother ride.", "auto"),
    (r"panel|service upgrade|breaker", "Panel and service upgrades for more capacity: EV chargers, hot tubs, shops and renovations."),
    (r"light", "Indoor and outdoor lighting: pot lights, fixtures, yard and security lighting."),
    (r"\bev\b|charger", "EV charger installs, with a load check to make sure your panel can handle it."),
    (r"plumb|leak|fixture|pipe", "Repairs for leaks, fixtures, pipes and everything in between. Tell us what you're seeing and we'll tell you straight what it needs."),
    (r"lawn|yard|mow", "Regular yard care: mowing, trimming, cleanups and seasonal upkeep."),
    (r"snow", "Snow removal and clearing through the winter, so driveways and walks stay safe."),
    (r"patio|hardscap|wall|path", "Patios, paths and retaining walls built to handle freeze and thaw."),
]
GENERIC_DETAIL = "Tell us what you need and we'll give you a straight answer on what it takes and what it costs."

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
    "clock": "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
    "arrow": "M5 12h14M13 6l6 6-6 6",
}

# Alberta hero photos (Unsplash License, see assets/hero/credits.json). Order = preference per trade.
PHOTOS = ["prairie-road", "barn-sunrise", "wheat", "canola", "lone-tree", "barn-field", "farmhouse-mist",
          "blue-sky-barn", "prairie-grass", "wind-turbines", "storm"]
PHOTO_ALT = {
    "prairie-road": "Gravel road past hay bales and wind turbines on the Alberta prairie",
    "barn-sunrise": "Old barn in a field at sunrise", "wheat": "Wheat field under a big blue sky",
    "canola": "Canola field in bloom with a single tree", "lone-tree": "Lone tree on the open prairie",
    "barn-field": "Wooden barn in a green field", "farmhouse-mist": "Farmhouse in a misty field at dawn",
    "blue-sky-barn": "Farmyard under a wide blue sky", "prairie-grass": "Prairie grass blowing in the wind",
    "wind-turbines": "Wind turbines on southern Alberta grassland", "storm": "Storm clouds rolling over a field",
}
TRADE_PHOTOS = {"roofing": ["storm", "farmhouse-mist", "prairie-road", "barn-field", "blue-sky-barn"]}

def e(s): return html.escape(str(s), quote=True)
def tel(p): return "+1" + "".join(c for c in p if c.isdigit())
def svg(name, cls="i"): return f'<svg class="{cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="{ICON.get(name, ICON["check"])}"/></svg>'
def slugify(s): return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")[:50] or "service"
def hl(s): return re.sub(r"\*(.+?)\*", r"<em>\1</em>", s)

# ---- colour contrast (WCAG) ----
def _rgb(h): h = h.lstrip("#"); return [int(h[i:i + 2], 16) for i in (0, 2, 4)]
def _hex(c): return "#" + "".join(f"{max(0, min(255, round(x))):02x}" for x in c)
def lum(h):
    c = [x / 255 for x in _rgb(h)]
    c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
def contrast(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + .05) / (lb + .05)
def mix(a, b, t): return _hex([x + (y - x) * t for x, y in zip(_rgb(a), _rgb(b))])
def push(c, toward, against, need=4.5):
    """Move colour c toward `toward` until it reaches `need` contrast against `against`."""
    for i in range(21):
        x = mix(c, toward, i / 20)
        if contrast(x, against) >= need: return x
    return toward
INK_DARK = "#0f172a"
def palette(acc, dark):
    """Accessible variants of the brand accent."""
    if contrast("#ffffff", acc) >= 4.5: btn, on = acc, "#ffffff"
    elif contrast(INK_DARK, acc) >= 4.5: btn, on = acc, INK_DARK
    else: btn, on = push(acc, "#000000", "#ffffff"), "#ffffff"
    return dict(btn=btn, on=on,
                ink=push(acc, "#000000", "#fafaf9"),       # accent as text on light backgrounds
                glow=push(acc, "#ffffff", dark))            # accent as text on the dark hero

# ---- variety ----
def _h(s): return int(hashlib.md5(s.encode()).hexdigest(), 16)
def all_leads():
    out = []
    for f in LEAD_FILES:
        p = ROOT / "tools" / f
        if p.exists(): out += json.loads(p.read_text())
    return out
def town_rank(L, same_trade=False):
    """Position of this business among the leads in the same town (stable: file order, new leads last)."""
    peers = [x["slug"] for x in all_leads() if x.get("city", "").lower() == L["city"].lower()
             and (not same_trade or x.get("trade") == L["trade"])]
    if L["slug"] not in peers: peers.append(L["slug"])
    return peers.index(L["slug"])

def pick(L):
    """Layout, headline and hero photo. Same-trade businesses in one town never share a layout or headline,
    and photos rotate through the whole town before repeating."""
    rank, trank = town_rank(L), town_rank(L, same_trade=True)
    city = L["city"].lower()
    own = HEADLINES.get(L["trade"], [])
    heads = own + GENERIC_HEADLINES
    photos = TRADE_PHOTOS.get(L["trade"], PHOTOS)
    layout = L.get("layout", (_h(city + "layout") + trank) % 3)
    head = L.get("headline")
    if not isinstance(head, str):
        if isinstance(head, int): i = head
        elif trank < len(own): i = (_h(city + L["trade"]) + trank) % len(own)
        else: i = trank % len(heads)
        head = heads[i % len(heads)]
    r = trank if L["trade"] in TRADE_PHOTOS else rank
    photo = L.get("hero") or photos[(_h(city + "photo") + r) % len(photos)]
    return int(layout) % 3, head, photo

def copy_for(trade, **v):
    """The industry's page wording as safe HTML. v = already escaped values to fill in."""
    return {k: TRADE[trade].get(k, d).format(**v) for k, d in COPY.items()}

def service_detail(name, trade=None):
    own = TRADE.get(trade, {}).get("detail")  # the patterns below are about trades work, so other industries use their own line
    if own: return own
    for pat, txt, *only in SERVICE_DETAIL:
        if only and trade not in only: continue
        if re.search(pat, name, re.I): return txt
    return GENERIC_DETAIL

def faq_for(L):
    t = L["trade"]
    areas = L["areas"]
    base = [
        ("Where are you located?", f"We're in {L['city']}. Call {L['phone']} if you need directions.") if TRADE[t].get("place") else
        ("What areas do you serve?", (f"We're based in {L['city']} and work across " + ", ".join(areas[1:4]) + " and nearby.") if len(areas) > 1 else f"We're based in {L['city']} and serve the surrounding area."),
        (f"How do I {'book' if TRADE[t].get('book') else 'get started'}?", f"Call us at {L['phone']}, or send a request with the form on this page and we'll get back to you."),
    ]
    extra = [(q, a.format(phone=L["phone"], city=L["city"])) for q, a in TRADE_FAQ.get(t, [])]
    if not extra:
        extra = [("Do you work with businesses too?", "Give us a call and tell us what you need. We'll let you know right away if it's something we handle.")]
    return base + extra

def favicon_svg(L, pal):
    letter = (re.sub(r"[^A-Za-z0-9]", "", L["name"])[:1] or "M").upper()
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="{pal["btn"]}"/>'
            f'<text x="32" y="44" font-family="Arial,sans-serif" font-size="36" font-weight="700" text-anchor="middle" fill="{pal["on"]}">{e(letter)}</text></svg>')

def schema(L, url, image):
    t = TRADE[L["trade"]]
    addr = L.get("address")
    d = {"@context": "https://schema.org", "@type": t["schema"], "name": L["name"], "telephone": tel(L["phone"]),
         "areaServed": [{"@type": "City", "name": a} for a in L["areas"]],
         "address": {"@type": "PostalAddress", "addressLocality": L["city"], "addressRegion": L.get("region", "AB"), "addressCountry": "CA"}}
    if addr: d["address"]["streetAddress"] = addr.split(",")[0].strip()
    if url: d["url"] = url; d["image"] = image
    if L.get("hours_spec"): d["openingHours"] = L["hours_spec"]
    if L.get("links"): d["sameAs"] = L["links"]
    return '<script type="application/ld+json">' + json.dumps(d, ensure_ascii=False).replace("</", "<\\/") + "</script>"

CSS = """
:root{--a:%(acc)s;--btn:%(btn)s;--on:%(on)s;--ink-a:%(ink)s;--glow:%(glow)s;--d:%(dark)s;--ink:#1f2937;--mut:#57606a;--line:#e7e5e4}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth}
body{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);line-height:1.6;background:#fafaf9;-webkit-font-smoothing:antialiased}
a{color:inherit} img{display:block;max-width:100%%}
.skip{position:absolute;left:-999px;top:8px;background:#fff;padding:8px 12px;border-radius:8px;z-index:99} .skip:focus{left:8px}
.i{width:28px;height:28px;stroke:var(--ink-a);fill:none;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.demo{background:#111827;color:#e5e7eb;font-size:13px;padding:8px 16px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap;text-align:center}
.demo a{color:#fcd34d;font-weight:700;text-decoration:none}
header{position:sticky;top:0;z-index:20;background:rgba(255,255,255,.94);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.nav{max-width:1120px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;padding:12px 20px;gap:16px}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:18px;letter-spacing:-.02em;color:var(--d);text-decoration:none}
.mark{width:34px;height:34px;border-radius:9px;background:var(--btn);color:var(--on);display:grid;place-items:center;font-size:17px;flex:none}
.links{display:flex;gap:22px;font-size:15px;color:var(--mut)} .links a{text-decoration:none} .links a:hover{color:var(--ink)}
.btn{display:inline-flex;align-items:center;gap:8px;padding:13px 20px;border-radius:10px;font-weight:700;text-decoration:none;font-size:16px;border:2px solid transparent;transition:transform .15s}
.btn:hover{transform:translateY(-1px)}
.btn.p{background:var(--btn);color:var(--on)} .btn.g{border-color:rgba(255,255,255,.5);color:#fff;background:rgba(0,0,0,.15)}
.btn .i{width:20px;height:20px;stroke:currentColor}
.hero{position:relative;overflow:hidden;background:var(--d);color:#fff}
.hbg{position:absolute;inset:0;width:100%%;height:100%%;object-fit:cover}
.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,color-mix(in srgb,var(--d) 94%%,transparent) 0%%,color-mix(in srgb,var(--d) 82%%,transparent) 45%%,color-mix(in srgb,var(--d) 40%%,transparent) 100%%)}
.hwrap{position:relative;z-index:1;max-width:1120px;margin:0 auto;padding:84px 20px 92px;display:grid;grid-template-columns:1.3fr .9fr;gap:48px;align-items:center}
.rate{display:inline-flex;align-items:center;gap:8px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.25);padding:6px 12px;border-radius:999px;font-size:14px;margin-bottom:18px;text-decoration:none}
.st{width:16px;height:16px;fill:#fbbf24;stroke:none}
h1{font-size:clamp(34px,5.4vw,60px);line-height:1.05;letter-spacing:-.03em;text-wrap:balance;text-shadow:0 2px 24px rgba(0,0,0,.35)}
h1 em{font-style:normal;color:var(--glow)}
.lede{font-size:19px;opacity:.92;max-width:560px;margin:18px 0 30px}
.cta{display:flex;gap:12px;flex-wrap:wrap}
.panel{background:#fff;color:var(--ink);border-radius:18px;padding:26px;box-shadow:0 30px 60px -20px rgba(0,0,0,.5)}
.panel h2{font-size:20px;margin-bottom:4px} .panel .sub{color:var(--mut);font-size:14px;margin-bottom:16px}
.row{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line);font-size:15px}
.row .i{width:22px;height:22px;flex:none;margin-top:2px}
.row a{font-weight:700;text-decoration:none;color:var(--d)}
/* layout 1: centred over the photo */
.L1 .hero:after{background:color-mix(in srgb,var(--d) 72%%,transparent)}
.L1 .hwrap{grid-template-columns:1fr;text-align:center;justify-items:center;padding:110px 20px 120px}
.L1 .lede{margin-left:auto;margin-right:auto} .L1 .cta{justify-content:center}
.strip{position:relative;z-index:2;max-width:1000px;margin:-44px auto 0;background:#fff;border-radius:16px;box-shadow:0 20px 50px -20px rgba(0,0,0,.35);display:grid;grid-template-columns:repeat(3,1fr)}
.strip div{padding:20px 22px;display:flex;gap:12px;align-items:center;font-size:15px} .strip div+div{border-left:1px solid var(--line)}
.strip b{display:block;font-size:16px} .strip a{text-decoration:none}
/* layout 2: text left, framed photo right */
.L2 .hero:after{display:none}
.L2 .hero{background:radial-gradient(900px 420px at 90%% 0%%,color-mix(in srgb,var(--a) 40%%,transparent),transparent 70%%),var(--d)}
.L2 .hbg{display:none}
.frame{position:relative;border-radius:20px;overflow:hidden;box-shadow:0 30px 60px -20px rgba(0,0,0,.6);aspect-ratio:4/3}
.frame img{width:100%%;height:100%%;object-fit:cover}
.frame .tag{position:absolute;left:14px;bottom:14px;background:#fff;color:var(--ink);border-radius:12px;padding:10px 14px;font-size:14px;display:flex;gap:8px;align-items:center;box-shadow:0 8px 20px -8px rgba(0,0,0,.4)}
section{padding:80px 20px} .wrap{max-width:1120px;margin:0 auto}
.eyebrow{color:var(--ink-a);font-weight:700;font-size:13px;letter-spacing:.08em;text-transform:uppercase}
h2.t{font-size:clamp(28px,3.6vw,40px);letter-spacing:-.02em;line-height:1.15;margin:6px 0 10px;text-wrap:balance}
.sub2{color:var(--mut);max-width:620px;margin-bottom:36px;font-size:17px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:18px}
.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:26px;transition:box-shadow .2s,transform .2s;text-decoration:none;display:block}
.card:hover{box-shadow:0 12px 30px -12px rgba(0,0,0,.15);transform:translateY(-2px)}
.card h3{font-size:18px;margin:14px 0 6px} .card p{color:#4b5563;font-size:15px}
.card .more{display:inline-flex;gap:6px;align-items:center;color:var(--ink-a);font-weight:700;font-size:14px;margin-top:10px}
.card .more .i{width:16px;height:16px;stroke:currentColor}
.split{display:grid;grid-template-columns:1fr 1fr;gap:48px;align-items:center}
.why{list-style:none;display:grid;gap:14px} .why li{display:flex;gap:12px;align-items:center;font-size:17px;font-weight:600}
.ck{width:26px;height:26px;flex:none;background:color-mix(in srgb,var(--a) 14%%,#fff);border-radius:50%%;padding:4px;stroke:var(--ink-a);fill:none;stroke-width:2.5}
.badges{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px} .badges span{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--line);background:#fff;border-radius:10px;padding:8px 12px;font-weight:700;font-size:14px}
.badges .i{width:18px;height:18px}
.steps{list-style:none;display:grid;grid-template-columns:repeat(3,1fr);gap:18px;counter-reset:s}
.steps li{background:#fff;border:1px solid var(--line);border-radius:16px;padding:24px;counter-increment:s}
.steps li:before{content:counter(s);display:grid;place-items:center;width:34px;height:34px;border-radius:50%%;background:var(--btn);color:var(--on);font-weight:800;margin-bottom:12px}
.steps b{display:block;font-size:17px;margin-bottom:4px} .steps p{color:#4b5563;font-size:15px}
.reviews{background:var(--d);color:#fff}
.reviews .eyebrow{color:var(--glow)} .reviews .sub2{color:rgba(255,255,255,.8)}
.big{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:8px 0 26px} .big .n{font-size:56px;font-weight:800;line-height:1;letter-spacing:-.03em}
.stars{display:flex;gap:2px} .stars .st{width:22px;height:22px}
.quotes{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px;margin-bottom:26px}
blockquote{background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);border-radius:16px;padding:22px;font-size:16px}
blockquote cite{display:block;margin-top:10px;font-style:normal;font-weight:700;opacity:.85;font-size:14px}
.gallery{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px} .gallery img{width:100%%;aspect-ratio:4/3;object-fit:cover;border-radius:12px}
.areas{background:#fff;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.chips{list-style:none;display:flex;flex-wrap:wrap;gap:10px} .chips li{background:#f5f5f4;border-radius:999px;padding:9px 16px;font-weight:600;font-size:15px}
form{background:#fff;border:1px solid var(--line);border-radius:16px;padding:26px;display:grid;gap:12px}
label{font-size:14px;font-weight:600;display:grid;gap:6px}
input,textarea,select{width:100%%;padding:12px 14px;border:1px solid #a8a29e;border-radius:10px;font:inherit;background:#fff}
input:focus,textarea:focus,select:focus{outline:2px solid var(--btn);border-color:transparent}
button{background:var(--btn);color:var(--on);border:0;padding:15px;border-radius:10px;font-weight:700;font-size:16px;cursor:pointer}
.ok{padding:20px 0;font-size:17px}
.hours{display:flex;gap:10px;align-items:center;margin:-18px 0 20px;color:var(--mut)} .hours .i{width:20px;height:20px}
iframe{width:100%%;height:320px;border:0;border-radius:16px;background:#e7e5e4}
details{background:#fff;border:1px solid var(--line);border-radius:12px;padding:16px 20px;margin-bottom:10px}
summary{font-weight:700;cursor:pointer} details p{margin-top:8px;color:#4b5563}
.band{background:var(--btn);color:var(--on);text-align:center} .band h2{font-size:clamp(26px,3.4vw,36px);letter-spacing:-.02em;margin-bottom:16px}
.band .btn{background:var(--on);color:var(--btn)} .band .btn .i{stroke:currentColor}
footer{background:var(--d);color:#d6d3d1;padding:40px 20px 90px;font-size:14px}
footer .wrap{display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap} footer small{opacity:.8}
.crumb{font-size:14px;color:var(--mut);margin-bottom:12px} .crumb a{color:var(--ink-a);font-weight:700;text-decoration:none}
.prose p{font-size:17px;margin-bottom:14px;max-width:680px}
.callbar{display:none}
@media(max-width:860px){
 .hwrap,.split{grid-template-columns:1fr} .nav .btn{display:none} .demo{font-size:12px;padding:6px 10px} .hwrap{padding:52px 20px 60px;gap:32px} .links{display:none}
 .hero:after{background:color-mix(in srgb,var(--d) 80%%,transparent)}
 .L1 .hwrap{padding:72px 20px 84px}
 .strip{grid-template-columns:1fr;margin:-36px 16px 0} .strip div+div{border-left:0;border-top:1px solid var(--line)}
 .steps{grid-template-columns:1fr}
 section{padding:56px 20px}
 .callbar{display:flex;position:fixed;left:12px;right:12px;bottom:12px;z-index:30;background:var(--btn);color:var(--on);justify-content:center;align-items:center;gap:10px;padding:16px;border-radius:14px;font-weight:800;font-size:18px;text-decoration:none;box-shadow:0 10px 30px -8px rgba(0,0,0,.5)}
 .callbar .i{stroke:currentColor;width:22px;height:22px}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}.btn,.card{transition:none}}
"""

def ctx(L, live, premium, depth):
    """Everything both the home page and the service pages need."""
    t = TRADE[L["trade"]]
    pal = palette(L["accent"], L["dark"])
    layout, head, photo = pick(L)
    up = "../" * depth
    assets = (up if live else up + "../") + "assets/hero/"
    domain = L.get("domain")
    base_url = f"https://{domain}/" if (live and domain) else (None if live else f'{PREVIEW_BASE}/{L["slug"]}/')
    return dict(t=t, pal=pal, layout=layout, head=head, photo=photo, up=up, assets=assets, base_url=base_url,
                n=e(L["name"]), ph=e(L["phone"]), city=e(L["city"]), reg=e(L.get("region", "AB")),
                telh=tel(L["phone"]), premium=premium, live=live,
                w=copy_for(L["trade"], ph=e(L["phone"]), city=e(L["city"]), label=e(t["label"])))

def head_html(L, c, title, desc, path=""):
    pal = c["pal"]
    css = CSS % dict(acc=L["accent"], btn=pal["btn"], on=pal["on"], ink=pal["ink"], glow=pal["glow"], dark=L["dark"])
    if c["live"]:
        robots = "index,follow"
        icon = f'<link rel="icon" href="{c["up"]}favicon.svg" type="image/svg+xml">'
        canon = f'<link rel="canonical" href="{c["base_url"]}{path}">' if c["base_url"] else ""
        img = f'{c["base_url"]}assets/hero/{c["photo"]}-1600.webp' if c["base_url"] else ""
        og = (f'<meta property="og:type" content="website"><meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">'
              + (f'<meta property="og:url" content="{c["base_url"]}{path}"><meta property="og:image" content="{img}">' if c["base_url"] else "")
              + '<meta name="twitter:card" content="summary_large_image">')
        ld = schema(L, c["base_url"], img) if not path else ""
    else:
        robots = "noindex,nofollow"
        icon = '<link rel="icon" href="data:image/svg+xml,' + urllib.parse.quote(favicon_svg(L, pal)) + '">'
        canon, ld = "", ""
        og = (f'<meta property="og:title" content="{c["n"]} | website preview">'
              f'<meta property="og:description" content="A free website preview built for {c["n"]} by {AGENCY}.">'
              f'<meta property="og:image" content="{c["base_url"]}og.png"><meta property="og:url" content="{c["base_url"]}">'
              f'<meta name="twitter:card" content="summary_large_image">')
    sizes = "(max-width:860px) 100vw, 480px" if c["layout"] == 2 else "100vw"
    preload = (f'<link rel="preload" as="image" href="{c["assets"]}{c["photo"]}-800.webp" imagesrcset="{c["assets"]}{c["photo"]}-800.webp 800w, '
               f'{c["assets"]}{c["photo"]}-1600.webp 1600w" imagesizes="{sizes}" fetchpriority="high">') if not path else ""
    return f"""<!DOCTYPE html>
<html lang="en-CA"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="{robots}">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="{L['dark']}">
{icon}{canon}
{og}
{preload}
{ld}
<style>{css}</style></head>"""

def top(L, c, home):
    if c["live"]: banner = ""
    else:
        banner = (f'<div class="demo"><span><b>Preview</b> built for {c["n"]} by {AGENCY}. Not the official website.</span>'
                  f'<a href="/buy/?site={L["slug"]}">Is this yours? Make it live</a></div>')
    h = "" if home else c["up"]
    letter = e((re.sub(r"[^A-Za-z0-9]", "", L["name"])[:1] or "M").upper())
    return f"""<body class="L{c['layout']}"><a class="skip" href="#main">Skip to content</a>
{banner}
<header><div class="nav"><a class="brand" href="{h or '#'}"><span class="mark" aria-hidden="true">{letter}</span>{c['n']}</a>
<nav class="links" aria-label="Main"><a href="{h}#services">Services</a><a href="{h}#areas">{'Find us' if c['t'].get('place') else 'Areas'}</a><a href="{h}#faq">FAQ</a><a href="{h}#contact">Contact</a></nav>
<a class="btn p" href="tel:{c['telh']}">{svg('phone')}<span>{c['ph']}</span></a></div></header>{brokerage(L, c)}"""

def brokerage(L, c):
    """Real estate: the brokerage's licensed name, on every page."""
    return f'<p class="brokerage" style="margin:0;padding:8px 20px;text-align:center;font-weight:700;background:#fff;color:#1f2937;border-bottom:1px solid var(--line)">{e(L.get("brokerage") or BROKERAGE_TODO)}</p>' if c["t"].get("brokerage") else ""

def bottom(L, c):
    addr = L.get("address")
    year = datetime.date.today().year
    note = (f'Website by <a href="tel:{tel(AGENCY_PHONE)}">{AGENCY}</a>' if c["live"]
            else f'Preview by {AGENCY} · {AGENCY_PHONE}. Not affiliated with or endorsed by {c["n"]}. Photo: Unsplash.')
    return f"""<footer><div class="wrap"><div><b>{c['n']}</b><br>{e(addr) if addr else c['city'] + ', ' + c['reg']}<br><a href="tel:{c['telh']}">{c['ph']}</a></div>
<div style="text-align:right">© {year} {c['n']}<br><small>{note}</small></div></div></footer>
<a class="callbar" href="tel:{c['telh']}">{svg('phone')}Call {c['ph']}</a>
</body></html>"""

def form(L, c):
    if c["live"]:
        attrs = f'name="contact" method="POST" data-netlify="true" netlify-honeypot="company" action="{c["up"]}thanks/"'
        extra = '<input type="hidden" name="form-name" value="contact"><p hidden><label>Leave empty<input name="company"></label></p>'
    else:
        attrs = 'onsubmit="event.preventDefault();this.innerHTML=\'<p class=ok><b>Thanks!</b> On your live site, requests like this go straight to your email.</p>\'"'
        extra = ""
    opts = "".join(f"<option>{e(o)}</option>" for o in c["t"]["opts"])
    if c["t"].get("private"):  # health: never ask what's wrong
        return f"""<form {attrs} aria-label="{e(c['t']['cta'])}">{extra}
<label>Name<input required name="name" autocomplete="name"></label>
<label>Phone<input required type="tel" name="phone" autocomplete="tel"></label>
<label>What is this about?<select name="type">{opts}</select></label>
<p style="font-size:14px;color:var(--mut)">{PRIVATE_NOTE}</p>
<button type="submit">Send request</button></form>"""
    return f"""<form {attrs} aria-label="{e(c['t']['cta'])}">{extra}
<label>Name<input required name="name" autocomplete="name"></label>
<label>Phone<input required type="tel" name="phone" autocomplete="tel"></label>
<label>What do you need?<select name="type">{opts}</select></label>
<label>Details<textarea rows="4" name="message" placeholder="{c['w']['ph']}"></textarea></label>
<button type="submit">Send request</button></form>"""

def reviews_url(L):
    return L.get("google_url") or "https://www.google.com/maps/search/?api=1&query=" + urllib.parse.quote(f'{L["name"]} {L["city"]} {L.get("region", "AB")}')

def build(L, live=False, client_email="", premium=None):
    """Home page HTML (kept for callers that only need index.html)."""
    return build_pages(L, live, premium)["index.html"]

def build_pages(L, live=False, premium=None):
    premium = bool(L.get("tier") == "premium") if premium is None else premium
    c = ctx(L, live, premium, 0)
    t, pal = c["t"], c["pal"]
    n, ph, city = c["n"], c["ph"], c["city"]
    addr = L.get("address")
    mapq = urllib.parse.quote(addr or f'{L["name"]} {L["city"]} {L.get("region","")}')
    rating, reviews = L.get("rating"), L.get("reviews")
    rurl = e(reviews_url(L))
    hlights = L.get("highlights") or ["Locally owned", f"Serving {L['city']} and area"]
    services = L["services"]
    svc_slugs = [slugify(s[0]) for s in services]

    def card(s, slug):
        inner = f'{svg(s[2] if len(s) > 2 else "check")}<h3>{e(s[0])}</h3><p>{e(s[1])}</p>'
        if premium: return f'<a class="card" href="services/{slug}/">{inner}<span class="more">Learn more {svg("arrow")}</span></a>'
        return f'<article class="card">{inner}</article>'
    cards = "".join(card(s, sl) for s, sl in zip(services, svc_slugs))
    areas = "".join(f"<li>{e(a)}</li>" for a in L["areas"])
    why = "".join(f'<li>{svg("check","ck")}<span>{e(h)}</span></li>' for h in hlights)
    badges = "".join(f'<span>{svg("shield")}{e(b)}</span>' for b in L.get("badges", []))
    faq_html = "".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in faq_for(L))
    headline = hl(e(c["head"].format(city=L["city"], label=t["label"])))
    tagline = e(L["tagline"])
    rating_pill = (f'<a class="rate" href="{rurl}" target="_blank" rel="noopener">{svg("star","st")}<b>{rating}</b> on Google · {reviews} reviews</a>'
                   if rating and reviews else "")
    img = (f'<img class="hbg" src="{c["assets"]}{c["photo"]}-1600.webp" srcset="{c["assets"]}{c["photo"]}-800.webp 800w, {c["assets"]}{c["photo"]}-1600.webp 1600w" '
           f'sizes="100vw" alt="" fetchpriority="high" decoding="async">')
    ctas = f'<div class="cta"><a class="btn p" href="tel:{c["telh"]}">{svg("phone")}Call {ph}</a><a class="btn g" href="#contact">{e(t["cta"])}</a></div>'
    intro = f'{rating_pill}<h1>{headline}</h1><p class="lede">{tagline}</p>{ctas}'

    if c["layout"] == 0:
        panel = (f'<aside class="panel" aria-label="Contact"><h2>Talk to us today</h2><p class="sub">{c["w"]["talk"]}</p>'
                 f'<div class="row">{svg("phone")}<div><a href="tel:{c["telh"]}">{ph}</a><br><span style="color:var(--mut);font-size:13px">Tap to call</span></div></div>'
                 f'<div class="row">{svg("pin")}<div>{e(addr) if addr else f"Serving {city} and area"}</div></div>'
                 + (f'<div class="row">{svg("clock")}<div>{e(L["hours"])}</div></div>' if L.get("hours") else "")
                 + (f'<div class="row">{svg("star")}<div><b>{rating} stars</b> from {reviews} Google reviews</div></div>' if rating else "")
                 + '</aside>')
        hero = f'<div class="hero">{img}<div class="hwrap"><div>{intro}</div>{panel}</div></div>'
    elif c["layout"] == 1:
        third = (f'<div>{svg("star")}<a href="{rurl}" target="_blank" rel="noopener"><b>{rating} on Google</b>{reviews} reviews</a></div>' if rating
                 else f'<div>{svg("clock")}<span><b>Quick answers</b>Call or send a request</span></div>')
        strip = (f'<div class="strip"><div>{svg("phone")}<a href="tel:{c["telh"]}"><b>{ph}</b>Tap to call</a></div>'
                 f'<div>{svg("pin")}<span><b>{city}, {c["reg"]}</b>{e(addr) if addr else "and surrounding area"}</span></div>{third}</div>')
        hero = f'<div class="hero">{img}<div class="hwrap"><div>{intro}</div></div></div>{strip}'
    else:
        tag = (f'<div class="tag">{svg("star","st")}<b>{rating}</b>&nbsp;from {reviews} Google reviews</div>' if rating
               else f'<div class="tag">{svg("pin")}<b>{city}</b>&nbsp;and area</div>')
        frame = (f'<div class="frame"><img src="{c["assets"]}{c["photo"]}-800.webp" srcset="{c["assets"]}{c["photo"]}-800.webp 800w, {c["assets"]}{c["photo"]}-1600.webp 1600w" '
                 f'sizes="(max-width:860px) 100vw, 480px" alt="{e(PHOTO_ALT.get(c["photo"], ""))}" fetchpriority="high">{tag}</div>')
        hero = f'<div class="hero"><div class="hwrap"><div>{intro}</div>{frame}</div></div>'

    # social proof
    quotes = "".join(f'<blockquote>“{e(q["text"])}”<cite>{e(q.get("name", "Google review"))}</cite></blockquote>' for q in L.get("testimonials", [])[:3])
    if rating and reviews:
        stars = "".join(svg("star", "st") for _ in range(int(round(float(rating)))))
        proof = (f'<section class="reviews" aria-label="Reviews"><div class="wrap"><span class="eyebrow">Reviews</span>'
                 f'<h2 class="t">What {city} says about us</h2>'
                 f'<div class="big"><span class="n">{rating}</span><div><div class="stars" role="img" aria-label="{rating} out of 5 stars">{stars}</div>'
                 f'<span>from {reviews} Google reviews</span></div></div>'
                 + (f'<div class="quotes">{quotes}</div>' if quotes else "")
                 + f'<a class="btn g" href="{rurl}" target="_blank" rel="noopener">Read our Google reviews {svg("arrow")}</a></div></section>')
    elif quotes:
        proof = f'<section class="reviews" aria-label="Reviews"><div class="wrap"><span class="eyebrow">Reviews</span><h2 class="t">What customers say</h2><div class="quotes">{quotes}</div></div></section>'
    else:
        proof = ""
    gallery = ""
    if L.get("photos"):
        pics = "".join(f'<img src="{e(p[0])}" alt="{e(p[1] if len(p) > 1 else "Recent work by " + L["name"])}" loading="lazy" decoding="async">' for p in L["photos"][:8])
        gallery = f'<section id="work" style="padding-top:0"><div class="wrap"><span class="eyebrow">Our work</span><h2 class="t">{c["w"]["work"]}</h2><div class="gallery">{pics}</div></div></section>'

    step1 = "Call or send a request"
    steps = (f'<section id="how"><div class="wrap"><span class="eyebrow">How it works</span><h2 class="t">{c["w"]["how"]}</h2>'
             f'<ol class="steps"><li><b>{step1}</b><p>{c["w"]["s1"]}</p></li>'
             f'<li><b>We talk it through</b><p>{c["w"]["s2"]}</p></li>'
             f'<li><b>{c["w"]["h3"]}</b><p>{c["w"]["s3"]}</p></li></ol></div></section>')
    hours = f'<p class="hours">{svg("clock")}{e(L["hours"])}</p>' if L.get("hours") else ""

    body = f"""{top(L, c, True)}
<main id="main">
{hero}

<section id="services"><div class="wrap"><span class="eyebrow">Services</span><h2 class="t">What we do</h2>
<p class="sub2">{e(L.get('services_intro', INTRO.get(L['trade'], INTRO['general'])))}</p>
<div class="grid">{cards}</div></div></section>

<section style="padding-top:0"><div class="wrap split">
<div><span class="eyebrow">Why {n}</span><h2 class="t">Local, reliable and easy to reach.</h2>
<p class="sub2">{c['w']['why']}</p></div>
<div><ul class="why">{why}</ul>{f'<div class="badges">{badges}</div>' if badges else ''}</div></div></section>

{proof}
{gallery}
<section id="areas" class="areas"><div class="wrap"><span class="eyebrow">{'Location' if t.get('place') else 'Service area'}</span><h2 class="t">{f'Find us in {city}' if t.get('place') else 'Areas we serve'}</h2>
<p class="sub2">{f'We are in {city}, and people come to us from nearby too.' if t.get('place') else f'Based in {city}, working across the surrounding communities.'}</p><ul class="chips">{areas}</ul></div></section>

{steps}

<section id="contact"><div class="wrap split" style="align-items:start">
<div><span class="eyebrow">Contact</span><h2 class="t">{e(t['cta'])}</h2>
<p class="sub2">Call {ph}, or send a few details and we'll get back to you.</p>{hours}
<iframe loading="lazy" src="https://maps.google.com/maps?q={mapq}&output=embed" title="Map to {n}"></iframe></div>
{form(L, c)}</div></section>

<section id="faq" style="padding-top:0"><div class="wrap" style="max-width:760px"><span class="eyebrow">FAQ</span><h2 class="t">Common questions</h2>{faq_html}</div></section>
</main>
{bottom(L, c)}"""
    title = f"{L['name']} | {t['label'].title()} in {L['city']}, {L.get('region', 'AB')}"
    pages = {"index.html": head_html(L, c, title, L["tagline"]) + "\n" + body}

    if premium:
        for s, sl in zip(services, svc_slugs):
            pages[f"services/{sl}/index.html"] = service_page(L, s, sl, services, svc_slugs, live)
    if live:
        pages["favicon.svg"] = favicon_svg(L, pal)
        pages["thanks/index.html"] = THANKS.format(acc=pal["btn"], tel=c["telh"], ph=ph)
        if c["base_url"]:
            urls = [c["base_url"]] + ([f'{c["base_url"]}services/{sl}/' for sl in svc_slugs] if premium else [])
            pages["sitemap.xml"] = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                    + "".join(f"<url><loc>{u}</loc></url>\n" for u in urls) + "</urlset>\n")
            pages["robots.txt"] = f"User-agent: *\nAllow: /\nSitemap: {c['base_url']}sitemap.xml\n"
        else:
            pages["robots.txt"] = "User-agent: *\nAllow: /\n"
    return pages

def service_page(L, s, sl, services, svc_slugs, live):
    c = ctx(L, live, True, 2)
    t, n, ph, city = c["t"], c["n"], c["ph"], c["city"]
    name = s[0]
    others = "".join(f'<li><a href="../{o}/">{e(x[0])}</a></li>' for x, o in zip(services, svc_slugs) if o != sl)
    why = "".join(f'<li>{svg("check","ck")}<span>{e(h)}</span></li>' for h in (L.get("highlights") or [f"Based in {L['city']}"]))
    areas = "".join(f"<li>{e(a)}</li>" for a in L["areas"])
    faq_html = "".join(f"<details><summary>{e(q)}</summary><p>{e(a)}</p></details>" for q, a in faq_for(L))
    body = f"""{top(L, c, False)}
<main id="main">
<section style="padding-bottom:40px"><div class="wrap">
<p class="crumb"><a href="../../">{n}</a> / Services</p>
<span class="eyebrow">{e(t['label'])}</span><h1 style="color:var(--d);text-shadow:none">{e(name)} in {city}</h1>
<div class="prose" style="margin-top:18px"><p>{e(s[1])} {e(service_detail(name, L['trade']))}</p>
<p>{f'{n} is in {city}.' if t.get('place') else f"{n} is based in {city} and works across {e(', '.join(L['areas'][1:4]) or 'the surrounding area')}."} Call {ph} for the fastest answer, or send a request and we'll get back to you.</p></div>
<div class="cta" style="margin-top:8px"><a class="btn p" href="tel:{c['telh']}">{svg('phone')}Call {ph}</a><a class="btn p" style="background:var(--d);color:#fff" href="../../#contact">{e(t['cta'])}</a></div>
</div></section>
<section style="padding-top:0"><div class="wrap split" style="align-items:start">
<div><span class="eyebrow">Why {n}</span><h2 class="t">Local and easy to reach.</h2><ul class="why" style="margin-top:16px">{why}</ul></div>
<div><span class="eyebrow">Other services</span><ul class="why" style="margin-top:16px;font-weight:600">{others}</ul></div></div></section>
<section class="areas"><div class="wrap"><span class="eyebrow">{'Location' if t.get('place') else 'Service area'}</span><h2 class="t">{e(name)} near you</h2><ul class="chips">{areas}</ul></div></section>
<section id="faq"><div class="wrap" style="max-width:760px"><span class="eyebrow">FAQ</span><h2 class="t">Common questions</h2>{faq_html}</div></section>
<section class="band"><div class="wrap"><h2>Need {e(name.lower())} in {city}?</h2><a class="btn" href="tel:{c['telh']}">{svg('phone')}Call {ph}</a></div></section>
</main>
{bottom(L, c)}"""
    desc = f"{name} in {L['city']}, {L.get('region', 'AB')}. {s[1]} Call {L['phone']}."
    return head_html(L, c, f"{name} in {L['city']}, {L.get('region', 'AB')} | {L['name']}", desc, f"services/{sl}/") + "\n" + body

THANKS = """<!DOCTYPE html><html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Thanks</title>
<style>body{{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:20px}}a{{color:{acc}}}</style></head>
<body><div><h1>Thanks, we got your request.</h1><p>We'll get back to you soon. Need us now? Call <a href="tel:{tel}">{ph}</a>.</p><p><a href="../">Back to the site</a></p></div></body></html>"""

def write_site(L, out, live=False, premium=None):
    pages = build_pages(L, live=live, premium=premium)
    for rel, content in pages.items():
        p = out / rel; p.parent.mkdir(parents=True, exist_ok=True); p.write_text(content)
    if live:  # live sites deploy on their own, so they carry their hero photo with them
        _, _, photo = pick(L)
        (out / "assets/hero").mkdir(parents=True, exist_ok=True)
        for w in (800, 1600):
            shutil.copy(ROOT / f"assets/hero/{photo}-{w}.webp", out / f"assets/hero/{photo}-{w}.webp")
    return out

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("leads"); ap.add_argument("--only"); ap.add_argument("--live", action="store_true")
    ap.add_argument("--premium", action="store_true", default=None)
    ap.add_argument("--out", default="site")
    a = ap.parse_args()
    base = pathlib.Path(__file__).parent
    for L in json.loads((base / a.leads).read_text()):
        if a.only and L["slug"] != a.only: continue
        out = write_site(L, base / a.out / L["slug"], live=a.live, premium=a.premium)
        print("built", out)
