// Call script and pushback answers for the Script tab. Same words as the starter pack (/starter/) and the School tab: change all three together.
// part: t title, s short name for the jump bar, tip = when, b = lines. ">" say it, "-" do this, "?" only if, "!" never.
// [Business] [town] [trade] [number] [your name] fill in from the lead the rep picks.
window.SCRIPT_DATA = {
parts: [
{ id: "open", s: "Opener", t: "Opener", tip: "10 seconds", b: `
> Hi, is this the owner of [Business]?
> Hey, it's [your name] with Merriton Digital Group here in Alberta. I'll be quick, 30 seconds.
- Go straight into the hook. No pause, no "how are you today?"
? Someone else answered
> No problem, when's the best time to catch them? And who should I ask for?
- Log the name and the callback time.` },
{ id: "hook", s: "Hook", t: "The hook", tip: "15 seconds", b: `
@hook
> We make free sample sites, so you can see your own name, number and services on one before you decide anything. No cost, no catch. Can I text you a link to yours so you can have a look?
- Then say nothing. The next voice has to be theirs.
@industry` },
{ id: "send", s: "Send it", t: "Get the yes and send it", tip: "while they're on the line", b: `
> Is this the best number to text, or would you rather I email it?
- That yes is their consent. Log who said it, when, and text or email. Send only to the number or email they give you.
@demo` },
{ id: "walk", s: "Walkthrough", t: "Walk them through it", tip: "while they look", b: `
> Just sent it. Open it up while I've got you, takes 20 seconds.
- Give them two seconds to enjoy their own name.
> See the call button at the top? On a phone that rings you straight away. Scroll down: your services, the towns you cover, and a quote form that comes straight to your email.
> What do you think? Is that something you'd want live for [Business]?
? They say "it's nice"
> What would it need before you'd want it live?` },
{ id: "price", s: "Price", t: "Price", tip: "say it plainly, then stop talking", b: `
> It's $900, one time. That covers finishing it with your real photos and logo, your own domain, the quote form to your email, and hosting for the first year. It's live in about a week. After the first year it's $39 a month if you want us to keep hosting it, and that's optional.
- Then silence. Plus GST where applicable, so say so if they ask for the total.
@launch
? They quote or book jobs, and keep track on paper or in their head (not dental or health offices)
> Most owners like yours also need somewhere to keep the requests. We can add a CRM that matches your site. Every request from the website lands in it, and you see what to do next. With the CRM it's $900, then $99 a month, and that covers hosting, backups and up to four small edits a month. Cancel any time. Want to see it?
- Open the sample in the **CRM** tab and text them the link. One step up per call, so offer this or Premium, not both.
? They do several services, cover several towns, or ask about Google
> There's also Premium at $1,200 with extra pages for each service, your Google Business Profile set up, and six months of free edits.
? They flinch at Premium
> Standard's a great site on its own. Want me to get that one started?` },
{ id: "close", s: "Close", t: "Close", tip: "ask every time they like it", b: `
> Want me to get it started? I'll text you a secure checkout link. You pay by card through Stripe, then there's a quick form for your photos and hours, and we take it from there.
? Yes
@pay
> Just sent it. It's a secure Stripe checkout page. I'll hang on in case anything looks odd.
- Stay on until they've opened it. Never take card numbers yourself.
? Not today
> No problem. You've got the link, so look it over when you have a minute. Can I call you Thursday morning or Friday afternoon?
- Book a real day and time, and log it.
- Ask, handle one pushback, ask again. Still no? Book the callback and stop there.` },
{ id: "care", s: "After they pay", t: "Offer Care Plus", tip: "only after they've paid, 15 seconds. Skip it if they bought the CRM", b: `
> You're all set. There's a short form next for your photos, hours and services. The sooner that's in, the sooner it's live.
> One optional thing: your hosting's covered for the first year, but if you'd rather not deal with updates yourself, we've got Care Plus at $79 a month. Text or email us when your hours, prices or photos change and we'll handle it, up to four a month. We keep your Google profile current too. No contract, cancel any time. Want me to add it?
- Yes: send your Care Plus link from Me. No: leave it there, and never ask twice on the same call.
? They bought Premium, or got the launch offer
> Your first six months of edits are included, so you don't need this yet. We'll check in around month six to see if you want to keep it going.` },
{ id: "after", s: "Follow up", t: "Hang up, log it, follow up", tip: "2 minutes", b: `
- Log the call: outcome, notes, callback time, and who said yes to the link. Asked not to be called? Log **Do not call** before your next dial.
? Voicemail, one per lead at most
> Hi, this is [your name] with Merriton Digital Group, [your number]. I'd like to show you a free sample website for [Business], no cost or obligation. Call or text me back if you'd like to see it. Thanks.
? Day 2: one call, and one short text if they said yes to texts
> Hi [name], it's [your name] from Merriton. Did you get a chance to look at the site for [Business]? Happy to answer anything.
? Day 5: the last call
> I don't want to keep bugging you, so this is my last call. Should I close this off, or is it still something you want to do?
- Then stop unless they reply. Three tries is the limit.` },
{ id: "google", s: "Has a website", t: "They already have a website", tip: "a different sale", b: `
> Good, then you don't need one from us. Do you know how you show up when someone in [town] searches for [trade]?
> We do a free Google check. We look at your site and your listing and email you up to three things to fix first, with what we saw. Want me to have one sent over? What's the best email?
- Open **Me**, press **Request a free Google check**, and log the call as **Wants Google check**. We email it within 2 business days.
? Three days later, call back
> Hi [name], it's [your name] from Merriton. Did the Google check come through? What stood out to you?
> We can fix those for you. It's called Google Setup, $450 one time: your Google profile, the titles and details on your site, up to three service or town pages, and a review link with a QR code. Want me to get it started?
? Yes
> Who looks after your website, you or someone else? We'll need to be able to edit it.
- Nobody can get into the site? Tell head office before they pay.
- Local SEO at $299 a month comes after Google Setup, never first.` }
],
// Words for the picked lead's industry: re finds it, many = how to say it out loud, say = a true picture for that owner, do = what to know first.
// First match wins. rules = true: a licensed profession, so the wording limits matter.
industries: [
{ re: "dental|dentist|denturist|orthodont", t: "Dental offices", many: "dentists", rules: true, say: "Someone new in town is looking for a dentist. They want to see where you are, whether you're taking new patients and a number to call.", do: "The front desk answers, so ask who looks after the website. Most have one: if so, use the Has a website script. The form on their site never asks about health. Don't offer patient records, online charts or a CRM." },
{ re: "real estate|realtor|realty", t: "Realtors", many: "realtors", rules: true, say: "When someone hears your name, they look you up before they call. Right now they find a page you share with everyone else at the brokerage, or nothing.", do: "Say the second sentence only if you checked. Their brokerage name has to be on every page, exactly as licensed, and we build that in. We don't do live MLS listings, so say so if they ask." },
{ re: "health|wellness|massage|physio|chiro|clinic|counsel", t: "Health and wellness", many: "clinics", rules: true, say: "People want to know what you treat, where you are and how to book before they call.", do: "The form never asks about health. Don't offer a CRM or patient records." },
{ re: "account|bookkeep|law\\b|lawyer|legal|insurance|mortgage|professional|consult", t: "Professional services", many: "local professionals", rules: true, say: "People check you out before they trust you with something this important. A proper site is the first thing they look for.", do: "Use the exact job for [trade], such as accountants or lawyers. Most have a site: if so, use the Has a website script." },
{ re: "detail", t: "Detailers", many: "detailers", say: "Your before-and-after photos are your best salesperson. On a site, they sit next to your prices and a button to book.", do: "Ask what they charge for a full detail. A few bookings covers the site, and they'll do that math faster than you." },
{ re: "chimney", t: "Chimney services", many: "chimney services", say: "Someone wants the chimney done before winter. They search, and they call whoever looks like they'll show up.", do: "Ask which months are quiet." },
{ re: "clean|janitor|maid", t: "Cleaners", many: "cleaners", say: "People are letting you into their home, so they look you up first. A site with your name, your services and your reviews settles that.", do: "One regular client is worth a lot over a year. Ask what a regular client pays a month." },
{ re: "landsc|lawn|snow|tree|yard", t: "Landscaping, trees and snow", many: "landscapers", say: "Homeowners plan their yards while it's still cold. A form takes those requests now, before spring fills up.", do: "Ask whether they'd rather fill summer or winter work." },
{ re: "paint", t: "Painters", many: "painters", say: "Somebody's getting three quotes this week. The painter with photos and a clean site gets called first.", do: "Never promise that they'll win the quote. Ask for two or three photos of finished rooms." },
{ re: "moving|mover|junk", t: "Movers and junk removal", many: "movers", say: "Someone has to be out by the end of the month. They search, and they call whoever's easy to reach.", do: "Ask which days they have trouble filling." },
{ re: "tow", t: "Towing", many: "towing companies", say: "Someone's stuck on the side of the road with a phone in their hand. They need a number they can tap.", do: "Keep it very short. They may be driving." },
{ re: "pet|groom|dog", t: "Pet groomers", many: "pet groomers", say: "Someone just got a puppy and is looking for a groomer. They want to see prices, photos and how to book.", do: "They can't talk with a dog on the table. Ask when they finish for the day." },
{ re: "hair|beauty|salon|barber|nail|lash|esthetic|\\bspa\\b", t: "Salons and barbers", many: "salons", say: "Instagram shows your work. A site shows your services, your prices and how to book, to people who don't follow you yet.", do: "Use the exact word for [trade]: barbers, nail salons. Already on a booking app? Good, we link to it." },
{ re: "fitness|gym|train|yoga", t: "Trainers and gyms", many: "trainers", say: "Walking into a gym for the first time is scary. A site that says what to expect makes the first call easier.", do: "Never promise results for their clients." },
{ re: "photo|video", t: "Photographers", many: "photographers", say: "Someone has a date and wants to know if you're free and what it costs. A site answers that before they move on.", do: "They care how it looks. Send the sample and let them talk about the photos." },
{ re: "auto|mechan|tire|transmission|collision|diesel", t: "Auto shops", many: "auto shops", say: "Someone's check engine light just came on. They want to know if you work on their vehicle and when they can bring it in.", do: "Ask what kind of work they want more of." },
{ re: "plumb|gas", t: "Plumbers", many: "plumbers", say: "Someone with a burst pipe taps once and it rings you.", do: "They may be under a sink. Ask for a better time early." },
{ re: "roof|exterior|eaves", t: "Roofers", many: "roofers", say: "After a hailstorm people look up three or four roofers in one evening. You want to be one they can check out.", do: "Several services or towns? That's Premium." },
{ re: "hvac|heat|furnace", t: "Heating and cooling", many: "heating and cooling", say: "The furnace quits at ten at night. They search on their phone and call the first number that works.", do: "Ask if they take emergency calls." },
{ re: "electr", t: "Electricians", many: "electricians", say: "Somebody wants a charger or a hot tub wired in. They look for someone qualified who'll call back.", do: "Ask about their certification. It goes near the top of the site." }
],
// q = what they say, say = your answer, ask = then ask, do = what to do, at = parts it belongs to.
// google = the answer to use on the Google check call, where there's no sample site.
// The first part in `at` is where it comes up most, so it sits at the top of that part's list.
// early = the answer to use before they've seen their site (Opener, Hook, Send it), so nobody says "you've already seen it" too soon.
objections: [
{ q: "I'm too busy right now.", at: ["open", "hook", "send", "walk"], say: "Totally get it, you're working. When's better: later this afternoon or tomorrow morning?", do: "Log the exact time and call then." },
{ q: "What's this about?", at: ["open"], say: "We make free sample websites for local businesses, and I wanted to show you one for [Business].", do: "Not the owner? Ask when's the best time to catch them." },
{ q: "How did you get my number?", at: ["open", "hook"], say: "It's the number on your Google listing. We look for local businesses with great reviews and no website." },
{ q: "Not interested.", at: ["open", "hook", "close"], say: "No problem. Can I ask, is it because you've already got something in the works, or just not a priority right now?", do: "Firm no? \"Thanks for your time, have a good one.\" Log it and move on." },
{ q: "Take me off your list.", at: ["open", "hook", "after"], say: "Of course, sorry to bother you. I'll do that right now. Have a good day.", do: "Log Do not call straight away. We never call them again." },
{ q: "Is this a scam?", at: ["open", "hook", "send", "close"], say: "Fair question. You've already seen the site before paying anything. You pay by card through Stripe, so you're protected, and you can call our office at 587-366-0999 any time.", early: { say: "Fair question. You see the site before paying anything. You pay by card through Stripe, and you can call our office at 587-366-0999 any time." } },
{ q: "I already have a website.", at: ["open", "hook"], say: "Good, then you don't need one from us. Do you know how you show up when someone in [town] searches for [trade]?", do: "Switch to the Has a website script.", go: "google" },
{ q: "I get enough work from word of mouth.", at: ["hook", "walk", "close"], say: "That's exactly why your reviews are so good. When someone hears your name and searches for you, the site makes sure they find your number and services, not a competitor's ad.", ask: "When someone Googles you right now, what do they find?" },
{ q: "I have a Facebook page.", at: ["hook", "walk"], say: "Keep it, we'll link to it. Most people search Google, not Facebook, and a website shows up there under your own name.", ask: "Did you get a chance to see the quote form on the sample?", early: { ask: "Can I text you a link to yours so you can have a look?" } },
{ q: "My Google listing is enough.", at: ["hook", "walk"], say: "Your listing is great, and the site makes it stronger. Google shows a website button on your listing, and right now there's nothing behind it. This fills that gap." },
{ q: "My nephew / a buddy is building me one.", at: ["hook", "walk", "close"], say: "Nice. How long has that been in the works? No pressure, keep the link and compare.", early: { say: "Nice. How long has that been in the works? No pressure. Can I text you a free sample so you can compare?" } },
{ q: "What's the catch?", at: ["hook", "send"], say: "No catch. You look at it free, and if you want to keep it, it's $900 one time. If not, no hard feelings.", ask: "Is this the best number to text?" },
{ q: "How much is it?", at: ["hook", "send", "walk"], say: "It's $900 one time if you want to keep it.", ask: "Want me to get it started?", early: { say: "It's $900 one time if you want to keep it. Looking at it is free, so let's see if you even like it first.", ask: "Is this the best number to text?" } },
{ q: "Just send me some info.", at: ["hook", "send"], say: "Even better, I'll send you a free sample of your own site. Text or email?", do: "That's consent. Send the link, then book a callback." },
{ q: "Is it already built?", at: ["send"], say: "Not yet. I can make yours while we talk.", do: "Only say it's built when there's a demo link on the lead." },
{ q: "I'll look at it later.", at: ["send", "walk"], say: "Sounds good. I'll send it now and call you when you're free, so we can go through it together. Does 4 o'clock work?", do: "Get their yes to the text or email, book a real time today, and log both." },
{ q: "Where are my photos and reviews?", at: ["walk"], say: "Those go in with your real ones. We never make any up." },
{ q: "We don't do that anymore. / You missed a service.", at: ["walk"], say: "Good to know, I'll note that. What would you change?", do: "Write it down and say it back. They're designing their own site." },
{ q: "Can you add [feature]?", at: ["walk", "price"], say: "Usually, yes. Let me note that and the office will confirm. Let's get the main site live first.", do: "Big asks like booking systems or lots of pages: offer Premium or pass it to head office." },
{ q: "I already use Jobber. / I have a CRM.", at: ["price"], say: "Good, keep it. Ours doesn't do invoices or payments, so you don't need both.", ask: "Want me to get just the website started?" },
{ q: "What's a CRM?", at: ["price"], say: "It's one list of your customers and jobs, on your phone. Who called, what you quoted, what's booked and who still owes you.", do: "Show it. Open the sample in the CRM tab." },
{ q: "What if I want changes?", at: ["walk", "price", "close"], say: "That's built in. After payment you fill out a short form with your photos, hours and services, and we update it. You get two rounds of changes before launch, and anything we got wrong we fix free.", do: "Premium also includes six months of small edits, up to two a month. More than that is $75 an hour, quoted first by head office." },
{ q: "Will this get me to the top of Google?", at: ["walk", "price", "google"], say: "Nobody honest can promise rankings. What it does is give people who search your name a proper site with your number, services and a quote form.", google: { say: "Nobody can promise that, and Google says the same. We promise the work, and a plain report of what changed." } },
{ q: "Who else have you done?", at: ["send", "walk", "close", "google"], say: "We're a new Alberta company, so I'm not going to throw names at you. That's why we do it this way round: you see your own site first, and you only pay if you want to keep it.", do: "Never invent a client or a result.", google: { say: "We're new to this, so I won't make up a client. That's why the check is free: you see what we found before you pay for anything." } },
{ q: "It's too expensive.", at: ["price", "close"], say: "I hear you. It's $900 once, with your domain and hosting included for the year. For a lot of owners, one or two extra jobs covers it.", ask: "What's an average job worth for you?", do: "Let them do the math. Don't discount." },
{ q: "Can you knock a couple hundred off?", at: ["price", "close"], say: "I can't, the price is the same for everyone. What I can do is make sure it's exactly how you want it before it goes live.", ask: "What would you change on it?" },
{ q: "Are there monthly fees?", at: ["price", "close", "care"], say: "For a website, none you have to pay in the first year. After that it's $39 a month for hosting and one small edit a month, and only if you want it. With the CRM it's $99 a month from launch, and you can cancel any time.", do: "Want regular updates handled? There's an optional plan at $79." },
{ q: "I can get one for $200. / I'll do it on Wix.", at: ["price"], say: "You can, and some people do fine with it. With us you skip the evenings it takes, and somebody fixes it if it breaks.", ask: "Is it the money, or would you rather do it yourself?" },
{ q: "Can I pay half? / Can I pay after it's live?", at: ["price", "close"], say: "Payment's up front through a secure Stripe link, that's how we keep the price at $900. You've already seen your site, so you know exactly what you're getting.", early: { say: "Payment's up front through a secure Stripe link, that's how we keep the price at $900. You see your site before you pay anything." }, do: "If they push, say you'll check with the office. Don't promise terms we don't offer." },
{ q: "I'll think about it.", at: ["close", "price", "walk"], say: "Of course. What part do you want to think over, the price or the site itself?", do: "Answer that part. Still want time? \"Can I call Thursday morning?\"" },
{ q: "I need to talk to my wife / husband / partner.", at: ["close", "price"], say: "Makes sense. The link's on your phone, so show them tonight. When's a good time tomorrow for me to call you both back?", early: { say: "Makes sense. Can I text you the link so you can look at it together? When's a good time tomorrow for me to call you both back?" } },
{ q: "I had a web guy before and it went badly.", at: ["hook", "price", "close"], say: "Sorry to hear that, it's common. That's why you see yours first. No contract, no lock-in, and the domain is yours.", ask: "What went wrong last time?" },
{ q: "I don't put my card in online.", at: ["close"], say: "Totally fair. It goes straight to Stripe and we never see the number. If you'd rather check us out first, call the office at 587-366-0999." },
{ q: "I'll pay it tonight.", at: ["close"], say: "No problem. I'll check in tomorrow at ten in case you hit a snag. Does that work?", do: "Log the callback before you hang up." },
{ q: "I don't need the monthly plan.", at: ["care"], say: "No problem. You're all set without it.", do: "Move on to the details form. Never ask twice on the same call." },
{ q: "I haven't looked at it yet.", at: ["after"], say: "No problem, it takes 20 seconds. Can you open it while I've got you?", do: "They can't right now? Book a real time." },
{ q: "My web guy handles that.", at: ["google"], say: "Good, then this is a free second opinion. If it all looks fine, you've lost nothing.", do: "Don't criticize their website." },
{ q: "How long does it take to work?", at: ["google"], say: "Profile fixes can show up quickly. Busy searches usually take months, and some may not move at all." },
{ q: "Do you need my Google password?", at: ["google"], say: "No, and please don't send it. You add us as a manager and you stay the owner." },
{ q: "Can you get me reviews?", at: ["google"], say: "We make it easy to ask, with a link and a QR code. We never write them or pay for them." }
] };
// Script tab: the whole call down the page, with a side bar of pushbacks that follows the part you're on. Words live in script_data.js.
(function () {
  const D = window.SCRIPT_DATA, EARLY = new Set(["open", "hook", "send"]);
  let H, lead = null, part = "open", hold = false, find = "", openQ = "";
  const root = document.getElementById("scriptRoot"), q = (s) => root.querySelector(s), qa = (s) => [...root.querySelectorAll(s)];
  const label = (l) => `${l.name}, ${l.city}`;
  const industry = (t) => t && D.industries.find((x) => new RegExp(x.re, "i").test(t));
  const trade = (t) => t && t !== "Other" ? /\btree/i.test(t) ? "tree services" : industry(t)?.many || t.toLowerCase() : "";

  // Blanks fill in from the picked lead. Anything we don't know stays in brackets, so nobody reads out a guess.
  function fill(s) {
    const first = (H.state().ME.name || "").split(" ")[0];
    const v = { Business: lead?.name, town: lead?.city, trade: trade(lead?.trade), number: lead?.reviews, "your name": first, name: (lead?.ownerName || "").split(" ")[0] };
    return H.esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[([^\]]+)\]/g, (m, k) => `<span class="cs-fill">${v[k] ? H.esc(v[k]) : m}</span>`);
  }
  const say = (s) => `<p class="cs-say">“${fill(s)}”</p>`, note = (s) => `<p class="cs-do">${fill(s)}</p>`, cond = (s) => `<p class="cs-if">${fill(s)}</p>`;
  const SPECIAL = {
    hook: () => (!lead || lead.reviews ? say("I was looking up [trade] in [town] and saw you've got [number] Google reviews but no website.") : "") +
      (!lead ? note("No review count on the lead? Say \"you've got a solid Google listing but no website.\" Never guess the number.") : lead.reviews ? "" : say("I was looking up [trade] in [town] and saw you've got a solid Google listing but no website.")),
    industry: () => {
      const one = (x) => say(x.say) + note(x.do) + (x.rules ? note("Licensed profession: never say \"best\", \"number one\" or promise results, on the call or on the site. They check the wording against their own rules before it goes live.") : "");
      const x = industry(lead?.trade);
      return x ? cond(`If they ask why they'd need one (${x.t.toLowerCase()})`) + one(x)
        : D.industries.map((i) => `<details class="cs-ob"><summary>${H.esc(i.t)}</summary><div class="cs-ans">${one(i)}</div></details>`).join("").replace(/^/, cond("Why they'd need one, by industry"));
    },
    demo: () => lead?.demo ? `<div class="btnrow"><button class="btn call" type="button" data-copy="demo">Copy their demo link</button><a class="btn ghost" target="_blank" rel="noopener" href="${H.esc(demoUrl())}">Open demo</a></div>`
      : cond("No demo on the lead yet") + say("I'm making yours right now. While that loads, what kind of work do you want more of?") +
        (lead ? '<div class="btnrow"><button class="btn call" type="button" data-build>Build their demo</button></div>' : note("Build it in **New demo**. It's usually ready in seconds.")) +
        note("Taking too long? Agree on a time to call back today. Never say a site is already built unless the link is on the lead."),
    launch: () => H.launch() > 0 ? cond(`Launch offer, ${H.launch()} of 3 left, Standard only`) + say("We're new, so our first three customers also get six months of small edits free, up to two a month, if we can show your site as an example.") : "",
    pay: () => lead ? '<div class="btnrow"><button class="btn call" type="button" data-copy="standard">Copy $900 link</button><button class="btn ghost" type="button" data-copy="premium">Copy $1,200 link</button></div>'
      : note("Open the lead, copy the $900 or $1,200 link and send it while you're on the phone."),
  };
  const demoUrl = () => `${H.site}/${encodeURIComponent(lead.demo)}/`;
  const lines = (b) => b.trim().split("\n").map((l) => l[0] === "@" ? SPECIAL[l.slice(1)]() : ({ ">": say, "-": note, "?": cond })[l[0]](l.slice(2))).join("");

  function drawScript() {
    q("#csParts").innerHTML = D.parts.map((p, i) => `<section class="card cs-part" id="cs-${p.id}"><h2>${i + 1}. ${H.esc(p.t)} <small>${H.esc(p.tip)}</small></h2>${lines(p.b)}</section>`).join("");
    qa("[data-copy]").forEach((b) => b.onclick = () => H.copy(b.dataset.copy === "demo" ? demoUrl() : H.payLink(b.dataset.copy, lead.demo)));
    q("[data-build]")?.addEventListener("click", () => H.openLead(lead.id));
    q("#csLead").hidden = !lead;
    mark();
  }
  function item(o) {
    const a = { ...o, ...(EARLY.has(part) ? o.early : part === "google" ? o.google : null) };
    return `<details class="cs-ob" data-q="${H.esc(o.q)}"${o.q === openQ ? " open" : ""}><summary>${H.esc(o.q)}</summary><div class="cs-ans">${say(a.say)}${a.ask ? `<div class="cs-ask"><b>Then ask</b>${say(a.ask)}</div>` : ""}${a.do ? note(a.do) : ""}${a.go ? `<button class="btn ghost" type="button" data-go="${a.go}">Open that script</button>` : ""}</div></details>`;
  }
  function drawSide() {
    const p = D.parts.find((x) => x.id === part), words = find.toLowerCase().split(/\s+/).filter(Boolean);
    const here = D.objections.filter((o) => o.at.includes(part)).sort((a, b) => (b.at[0] === part) - (a.at[0] === part)), rest = D.objections.filter((o) => !o.at.includes(part));
    q("#csTitle").textContent = find ? "Search results" : `They push back: ${p.s}`;
    q("#csFab").textContent = `They pushed back (${here.length})`;
    const hits = words.length ? [...here, ...rest].filter((o) => words.every((w) => `${o.q} ${o.say}`.toLowerCase().includes(w))) : null;
    q("#csList").innerHTML = hits ? hits.map(item).join("") || '<p class="empty">Nothing matches. Try one word, like "price" or "wife".</p>'
      : here.map(item).join("") + '<div class="sec">Everything else</div>' + rest.map(item).join("");
    qa("#csList .cs-ob summary").forEach((s) => s.onclick = (e) => { // one answer open at a time
      e.preventDefault(); const d = s.parentElement, was = d.open; qa(".cs-ob[open]").forEach((x) => x.open = false); d.open = !was; openQ = was ? "" : d.dataset.q;
      if (!was) d.scrollIntoView({ block: "nearest" });
    });
    qa("[data-go]").forEach((b) => b.onclick = () => { drawer(false); jump(b.dataset.go); });
  }
  function mark() {
    qa(".cs-part").forEach((c) => c.classList.toggle("on", c.id === "cs-" + part));
    qa("#csJump button").forEach((b) => { const on = b.dataset.p === part; b.classList.toggle("on", on); if (on) { const j = q("#csJump"); j.scrollTo({ left: b.offsetLeft - j.offsetLeft - j.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); } });
  }
  function setPart(id) { if (id === part) return; part = id; openQ = ""; mark(); drawSide(); if (!find) q("#csList").scrollTop = 0; }
  // A tapped part stays picked until the person scrolls by hand, so a short part near the bottom can't jump to the next one.
  function jump(id) { hold = true; setPart(id); q("#cs-" + id).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
  function follow() {
    if (hold || !root.offsetParent || q(".cs-open")) return;
    const max = document.documentElement.scrollHeight - innerHeight, line = 150 + (max > 0 ? Math.min(1, scrollY / max) : 0) * (innerHeight - 250);
    setPart((qa(".cs-part").filter((c) => c.getBoundingClientRect().top <= line).pop() || q(".cs-part")).id.slice(3));
  }
  function drawer(on) { q("#csWrap").classList.toggle("cs-open", on); document.body.style.overflow = on ? "hidden" : ""; if (on) q("#csX").focus({ preventScroll: true }); }
  function pick(l) { lead = l || null; drawScript(); drawSide(); }
  const names = () => { q("#csNames").innerHTML = H.mine().map((l) => `<option value="${H.esc(label(l))}">`).join(""); };

  function open(id) {
    const l = id && H.mine().find((x) => x.id === id);
    if (l) { q("#csWho").value = label(l); pick(l); hold = false; part = "open"; mark(); drawSide(); }
  }
  window.CALLSCRIPT = {
    init(h, id) {
      H = h;
      root.innerHTML = `<div class="cs-pick"><input id="csWho" type="search" list="csNames" autocomplete="off" aria-label="Who are you calling?" placeholder="Who are you calling? Pick a lead to fill in the script"><datalist id="csNames"></datalist><button class="btn ghost" type="button" id="csLead" hidden>Open lead</button></div>
        <nav class="cs-jump" id="csJump" aria-label="Parts of the call">${D.parts.map((p, i) => `<button type="button" data-p="${p.id}">${i + 1}. ${H.esc(p.s)}</button>`).join("")}</nav>
        <div class="cs-grid" id="csWrap"><div id="csParts"></div><div class="cs-bg" id="csBg"></div>
        <aside class="cs-side" aria-label="Answers to pushbacks"><div class="cs-hd"><div><h2 id="csTitle"></h2><button class="cs-x" type="button" id="csX">Close</button></div><input id="csFind" type="search" autocomplete="off" aria-label="Search pushbacks" placeholder="What did they say?"></div><div class="cs-list" id="csList"></div></aside></div>
        <button class="cs-fab" type="button" id="csFab"></button>`;
      names(); drawScript(); drawSide();
      q("#csWho").oninput = (e) => { const l = H.mine().find((x) => label(x).toLowerCase() === e.target.value.trim().toLowerCase()); if (l !== (lead || undefined)) pick(l); };
      q("#csLead").onclick = () => H.openLead(lead.id);
      q("#csFind").oninput = (e) => { find = e.target.value.trim(); drawSide(); };
      q("#csFab").onclick = () => drawer(true); q("#csX").onclick = q("#csBg").onclick = () => drawer(false);
      qa("#csJump button").forEach((b) => b.onclick = () => jump(b.dataset.p));
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && q(".cs-open")) drawer(false); });
      for (const ev of ["wheel", "touchmove", "keydown"]) addEventListener(ev, () => { hold = false; }, { passive: true });
      addEventListener("scroll", follow, { passive: true });
      open(id);
    },
    open,
    sync() { names(); if (lead) lead = H.mine().find((x) => x.id === lead.id) || null; drawScript(); },
  };
})();
