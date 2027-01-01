// Draws a customer site on request, so a preview exists the moment it is asked for (no build, no deploy).
// Same output as tools/build_site.py, which built the first 68 demos. tools/check_render.py compares the two.
import crypto from "node:crypto";
import D from "./site-data.mjs";
import { claimBar } from "./claim.mjs";

const AGENCY = "Merriton Digital Group", AGENCY_PHONE = "587-366-0999", BASE = "https://merriton-previews.netlify.app";
/** Premium includes up to 5 extra service pages. */
export const PREMIUM_PAGES = 5;

export const e = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const tel = (p) => "+1" + String(p).replace(/\D/g, "");
const svg = (name, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${D.ICON[name] || D.ICON.check}"/></svg>`;
export const serviceSlug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "service";
const quote = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase()).replace(/%2F/g, "/");
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => o[k] ?? m);
const title = (s) => s.replace(/[a-z]+/g, (w) => w[0].toUpperCase() + w.slice(1));

// ---- colour contrast (WCAG) ----
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const even = (x) => { const f = Math.floor(x), d = x - f; return d > .5 || (d === .5 && f % 2) ? f + 1 : f; }; // rounds halves like Python
const hex = (c) => "#" + c.map((x) => Math.max(0, Math.min(255, even(x))).toString(16).padStart(2, "0")).join("");
const lum = (h) => { const [r, g, b] = rgb(h).map((x) => x / 255).map((x) => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
function push(c, toward, against, need = 4.5) {
  const a = rgb(c), b = rgb(toward);
  for (let i = 0; i <= 20; i++) { const x = hex(a.map((v, k) => v + (b[k] - v) * (i / 20))); if (contrast(x, against) >= need) return x; }
  return toward;
}
export function palette(acc, dark) {
  const ink = "#0f172a";
  const [btn, on] = contrast("#ffffff", acc) >= 4.5 ? [acc, "#ffffff"] : contrast(ink, acc) >= 4.5 ? [acc, ink] : [push(acc, "#000000", "#ffffff"), "#ffffff"];
  return { btn, on, ink: push(acc, "#000000", "#fafaf9"), glow: push(acc, "#ffffff", dark) };
}

// ---- a new lead from the public form ----
export const pickTrade = (text) => Object.entries(D.KEYWORDS).find(([k]) => new RegExp(`\\b${k}`).test(String(text || "").toLowerCase()))?.[1] || "general";
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const listOf = (s, max, len = 40) => [...new Set(String(s || "").split(/[,\n;]/).map((x) => x.replace(/\s+/g, " ").trim().slice(0, len)).filter(Boolean))].slice(0, max);
const nice = (p) => { const d = String(p).replace(/\D/g, "").slice(-10); return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : String(p); };
export const phoneText = nice;
/** Service cards for typed names, keeping the text of any that were there before. */
export function servicesFor(names, trade, before = []) {
  const known = new Map([...D.DEFAULT_SERVICES[trade], ...before].map((s) => [s[0].toLowerCase(), s]));
  return names.map((n) => known.get(n.toLowerCase()) || [cap(n), D.TRADE[trade].book || D.TRADE[trade].private || D.TRADE[trade].brokerage ? "Call for details." : "Call for details and a quote.", "check"]);
}
/** near = how many other demos are in the same town, so neighbours don't get the same look. */
export function newLead({ slug, business, phone, town, trade: label, services, claim }, near = 0) {
  const trade = pickTrade(label), city = title(town.toLowerCase()), key = city.toLowerCase();
  const typed = listOf(services, 6), cards = servicesFor(typed, trade), have = new Set(cards.map((s) => s[0].toLowerCase()));
  cards.push(...D.DEFAULT_SERVICES[trade].filter((s) => !have.has(s[0].toLowerCase())).slice(0, Math.max(0, 4 - cards.length)));
  const n = (s) => parseInt(crypto.createHash("md5").update(s).digest("hex").slice(0, 8), 16) + near, photos = D.TRADE_PHOTOS[trade] || D.PHOTOS, heads = D.HEADLINES[trade];
  const [accent, dark] = D.PALETTE[trade];
  return { slug, name: business, trade, phone: nice(phone), city, region: "AB", ...(claim ? { claim: true } : {}),
    tagline: fill(D.TRADE[trade].tag || D.COPY.tag, { label: D.TRADE[trade].label, city }),
    highlights: [D.TRADE[trade].place ? `Located in ${city}` : `Based in ${city}`, claim ? `Serving ${city} and area` : "Locally owned", "Easy to reach: call or send a request"],
    services: cards, areas: [city, ...(D.NEARBY[key] || [])], accent, dark,
    layout: n(key + "layout") % 3, headline: heads[n(key + trade) % heads.length], hero: photos[n(key + "photo") % photos.length] };
}
/** The lead behind one of the reps' static demos, if there is one. */
export const staticLead = (slug) => (Object.hasOwn(D.LEADS, slug) ? structuredClone(D.LEADS[slug]) : null);

// ---- pages ----
// o.paid    the customer's own copy at /site/<slug>/: no preview banner, working form
// o.premium a page per service; o.maxPages limits how many
// o.fresh   the owner just asked for this preview, so the banner greets them
function ctx(L, o, depth) {
  const t = D.TRADE[L.trade], v = { ph: e(L.phone), city: e(L.city), label: e(t.label) };
  return { t, w: Object.fromEntries(Object.entries(D.COPY).map(([k, d]) => [k, fill(t[k] ?? d, v)])), pal: palette(L.accent, L.dark), up: "../".repeat(depth), assets: o.paid ? "/assets/hero/" : "../".repeat(depth) + "../assets/hero/", paid: !!o.paid, fresh: !!o.fresh,
    n: e(L.name), ph: e(L.phone), city: e(L.city), reg: e(L.region || "AB"), telh: tel(L.phone), url: `${BASE}/${L.slug}/` };
}
export const letterOf = (L) => (L.name.replace(/[^A-Za-z0-9]/g, "")[0] || "M").toUpperCase();
export const favicon = (L, pal) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${pal.btn}"/><text x="32" y="44" font-family="Arial,sans-serif" font-size="36" font-weight="700" text-anchor="middle" fill="${pal.on}">${e(letterOf(L))}</text></svg>`;

function head(L, c, ttl, desc, sub = false) {
  const v = { acc: L.accent, btn: c.pal.btn, on: c.pal.on, ink: c.pal.ink, glow: c.pal.glow, dark: L.dark };
  const css = D.CSS.replace(/%\((\w+)\)s/g, (_, k) => v[k]).replace(/%%/g, "%") + (L.logo ? ".brand .logo{height:44px;width:auto;max-width:180px;object-fit:contain}\n" : "");
  const icon = `<link rel="icon" href="data:image/svg+xml,${quote(favicon(L, c.pal))}">`;
  const og = c.paid ? `<meta property="og:title" content="${e(ttl)}"><meta property="og:description" content="${e(desc)}">`
    : `<meta property="og:title" content="${c.n} | website preview"><meta property="og:description" content="A free website preview built for ${c.n} by ${AGENCY}."><meta property="og:image" content="${D.LEADS[L.slug] ? `${c.url}og.png` : `${BASE}/assets/hero/${L.hero}-1600.webp`}"><meta property="og:url" content="${c.url}"><meta name="twitter:card" content="summary_large_image">`;
  const p = `${c.assets}${L.hero}`;
  const preload = sub ? "" : `<link rel="preload" as="image" href="${p}-800.webp" imagesrcset="${p}-800.webp 800w, ${p}-1600.webp 1600w" imagesizes="${L.layout === 2 ? "(max-width:860px) 100vw, 480px" : "100vw"}" fetchpriority="high">`;
  return `<!DOCTYPE html>
<html lang="en-CA"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title>${e(ttl)}</title>
<meta name="description" content="${e(desc)}">
<meta name="theme-color" content="${L.dark}">
${icon}
${og}
${preload}

<style>${css}</style></head>`;
}
function top(L, c, home) {
  const words = c.fresh ? `<b>Your free preview is ready.</b> We've emailed you the link too.` : `<b>Preview</b> built for ${c.n} by ${AGENCY}. Not the official website.`;
  const banner = c.paid ? "" : L.claim && !c.fresh ? claimBar(L, AGENCY) : `<div class="demo"><span>${words}</span><a href="/buy/?site=${L.slug}">${c.fresh ? "Like it? Make it live" : "Is this yours? Make it live"}</a></div>`;
  const h = home ? "" : c.up;
  const mark = L.logo ? `<img class="logo" src="${e(L.logo)}" alt="${c.n}">` : `<span class="mark" aria-hidden="true">${e(letterOf(L))}</span>${c.n}`;
  return `<body class="L${L.layout}"><a class="skip" href="#main">Skip to content</a>
${banner}
<header><div class="nav"><a class="brand" href="${h || "#"}">${mark}</a>
<nav class="links" aria-label="Main"><a href="${h}#services">Services</a><a href="${h}#areas">${c.t.place ? "Find us" : "Areas"}</a><a href="${h}#faq">FAQ</a><a href="${h}#contact">Contact</a></nav>
<a class="btn p" href="tel:${c.telh}">${svg("phone")}<span>${c.ph}</span></a></div></header>${brokerage(L, c)}`;
}
/** Real estate: the brokerage's licensed name, on every page. */
const brokerage = (L, c) => c.t.brokerage ? `<p class="brokerage" style="margin:0;padding:8px 20px;text-align:center;font-weight:700;background:#fff;color:#1f2937;border-bottom:1px solid var(--line)">${e(L.brokerage || D.BROKERAGE_TODO)}</p>` : "";
function bottom(L, c) {
  const note = c.paid ? `Website by <a href="tel:${tel(AGENCY_PHONE)}">${AGENCY}</a>` : `Preview by ${AGENCY} · ${AGENCY_PHONE}. Not affiliated with or endorsed by ${c.n}. Photo: Unsplash.`;
  return `<footer><div class="wrap"><div><b>${c.n}</b><br>${L.address ? e(L.address) : `${c.city}, ${c.reg}`}<br><a href="tel:${c.telh}">${c.ph}</a></div>
<div style="text-align:right">© ${new Date().getFullYear()} ${c.n}<br><small>${note}</small></div></div></footer>
<a class="callbar" href="tel:${c.telh}">${svg("phone")}Call ${c.ph}</a>
</body></html>`;
}
function form(L, c) {
  const attrs = c.paid ? `method="POST" action="/api/site-form?s=${L.slug}"`
    : `onsubmit="event.preventDefault();this.innerHTML='<p class=ok><b>Thanks!</b> On your live site, requests like this go straight to your email.</p>'"`;
  const extra = c.paid ? `<p hidden><label>Leave empty<input name="company" tabindex="-1" autocomplete="off"></label></p>` : "";
  const opts = c.t.opts.map((o) => `<option>${e(o)}</option>`).join("");
  return `<form ${attrs} aria-label="${e(c.t.cta)}">${extra}
<label>Name<input required name="name" autocomplete="name"></label>
<label>Phone<input required type="tel" name="phone" autocomplete="tel"></label>
${c.t.private /* health: never ask what's wrong */ ? `<label>What is this about?<select name="type">${opts}</select></label>
<p style="font-size:14px;color:var(--mut)">${D.PRIVATE_NOTE}</p>` : `<label>What do you need?<select name="type">${opts}</select></label>
<label>Details<textarea rows="4" name="message" placeholder="${c.w.ph}"></textarea></label>`}
<button type="submit">Send request</button></form>`;
}
function faq(L) {
  const base = [D.TRADE[L.trade].place ? ["Where are you located?", `We're in ${L.city}. Call ${L.phone} if you need directions.`] : ["What areas do you serve?", L.areas.length > 1 ? `We're based in ${L.city} and work across ${L.areas.slice(1, 4).join(", ")} and nearby.` : `We're based in ${L.city} and serve the surrounding area.`],
    [`How do I ${D.TRADE[L.trade].book ? "book" : "get started"}?`, `Call us at ${L.phone}, or send a request with the form on this page and we'll get back to you.`]];
  let extra = (D.TRADE_FAQ[L.trade] || []).map(([q, a]) => [q, fill(a, L)]);
  if (!extra.length) extra = [["Do you work with businesses too?", "Give us a call and tell us what you need. We'll let you know right away if it's something we handle."]];
  return [...base, ...extra].map(([q, a]) => `<details><summary>${e(q)}</summary><p>${e(a)}</p></details>`).join("");
}
const whyList = (items) => items.map((h) => `<li>${svg("check", "ck")}<span>${e(h)}</span></li>`).join("");
const chips = (L) => L.areas.map((a) => `<li>${e(a)}</li>`).join("");
const pagesFor = (L, o) => (o.premium ? L.services.slice(0, o.maxPages ?? PREMIUM_PAGES).map((s) => serviceSlug(s[0])) : []);

export function homePage(L, o = {}) {
  const c = ctx(L, o, 0), { t, n, ph, city } = c, addr = L.address, rating = L.rating, reviews = L.reviews, reg = L.region || "AB";
  const rurl = e(L.google_url || `https://www.google.com/maps/search/?api=1&query=${quote(`${L.name} ${L.city} ${reg}`)}`);
  const links = pagesFor(L, o);
  const cards = L.services.map((s, i) => {
    const inner = `${svg(s[2] || "check")}<h3>${e(s[0])}</h3><p>${e(s[1])}</p>`;
    return i < links.length ? `<a class="card" href="services/${links[i]}/">${inner}<span class="more">Learn more ${svg("arrow")}</span></a>` : `<article class="card">${inner}</article>`;
  }).join("");
  const badges = (L.badges || []).map((b) => `<span>${svg("shield")}${e(b)}</span>`).join("");
  const headline = e(fill(L.headline, { city: L.city, label: t.label })).replace(/\*(.+?)\*/g, "<em>$1</em>");
  const pill = rating && reviews ? `<a class="rate" href="${rurl}" target="_blank" rel="noopener">${svg("star", "st")}<b>${e(rating)}</b> on Google · ${e(reviews)} reviews</a>` : "";
  const src = `${c.assets}${L.hero}`, set = `srcset="${src}-800.webp 800w, ${src}-1600.webp 1600w"`;
  const img = `<img class="hbg" src="${src}-1600.webp" ${set} sizes="100vw" alt="" fetchpriority="high" decoding="async">`;
  const intro = `${pill}<h1>${headline}</h1><p class="lede">${e(L.tagline)}</p><div class="cta"><a class="btn p" href="tel:${c.telh}">${svg("phone")}Call ${ph}</a><a class="btn g" href="#contact">${e(t.cta)}</a></div>`;
  let hero;
  if (L.layout === 0) {
    hero = `<div class="hero">${img}<div class="hwrap"><div>${intro}</div><aside class="panel" aria-label="Contact"><h2>Talk to us today</h2><p class="sub">${c.w.talk}</p>`
      + `<div class="row">${svg("phone")}<div><a href="tel:${c.telh}">${ph}</a><br><span style="color:var(--mut);font-size:13px">Tap to call</span></div></div>`
      + `<div class="row">${svg("pin")}<div>${addr ? e(addr) : `Serving ${city} and area`}</div></div>`
      + (L.hours ? `<div class="row">${svg("clock")}<div>${e(L.hours)}</div></div>` : "")
      + (rating ? `<div class="row">${svg("star")}<div><b>${e(rating)} stars</b> from ${e(reviews)} Google reviews</div></div>` : "") + `</aside></div></div>`;
  } else if (L.layout === 1) {
    const third = rating ? `<div>${svg("star")}<a href="${rurl}" target="_blank" rel="noopener"><b>${e(rating)} on Google</b>${e(reviews)} reviews</a></div>`
      : `<div>${svg("clock")}<span><b>Quick answers</b>Call or send a request</span></div>`;
    hero = `<div class="hero">${img}<div class="hwrap"><div>${intro}</div></div></div><div class="strip"><div>${svg("phone")}<a href="tel:${c.telh}"><b>${ph}</b>Tap to call</a></div>`
      + `<div>${svg("pin")}<span><b>${city}, ${c.reg}</b>${addr ? e(addr) : "and surrounding area"}</span></div>${third}</div>`;
  } else {
    const tag = rating ? `<div class="tag">${svg("star", "st")}<b>${e(rating)}</b>&nbsp;from ${e(reviews)} Google reviews</div>` : `<div class="tag">${svg("pin")}<b>${city}</b>&nbsp;and area</div>`;
    hero = `<div class="hero"><div class="hwrap"><div>${intro}</div><div class="frame"><img src="${src}-800.webp" ${set} sizes="(max-width:860px) 100vw, 480px" alt="${e(D.PHOTO_ALT[L.hero] || "")}" fetchpriority="high">${tag}</div></div></div>`;
  }
  const proof = rating && reviews ? `<section class="reviews" aria-label="Reviews"><div class="wrap"><span class="eyebrow">Reviews</span><h2 class="t">What ${city} says about us</h2>`
    + `<div class="big"><span class="n">${e(rating)}</span><div><div class="stars" role="img" aria-label="${e(rating)} out of 5 stars">${svg("star", "st").repeat(even(Number(rating)))}</div>`
    + `<span>from ${e(reviews)} Google reviews</span></div></div><a class="btn g" href="${rurl}" target="_blank" rel="noopener">Read our Google reviews ${svg("arrow")}</a></div></section>` : "";
  const gallery = L.photos?.length ? `<section id="work" style="padding-top:0"><div class="wrap"><span class="eyebrow">Our work</span><h2 class="t">${c.w.work}</h2><div class="gallery">`
    + L.photos.slice(0, 8).map((p) => `<img src="${e(p[0])}" alt="${e(p[1] || `Recent work by ${L.name}`)}" loading="lazy" decoding="async">`).join("") + `</div></div></section>` : "";
  const steps = `<section id="how"><div class="wrap"><span class="eyebrow">How it works</span><h2 class="t">${c.w.how}</h2><ol class="steps"><li><b>Call or send a request</b><p>${c.w.s1}</p></li>`
    + `<li><b>We talk it through</b><p>${c.w.s2}</p></li><li><b>${c.w.h3}</b><p>${c.w.s3}</p></li></ol></div></section>`;
  const hours = L.hours ? `<p class="hours">${svg("clock")}${e(L.hours)}</p>` : "";
  return head(L, c, `${L.name} | ${title(t.label)} in ${L.city}, ${reg}`, L.tagline) + `
${top(L, c, true)}
<main id="main">
${hero}

<section id="services"><div class="wrap"><span class="eyebrow">Services</span><h2 class="t">What we do</h2>
<p class="sub2">${e(L.services_intro || D.INTRO[L.trade] || D.INTRO.general)}</p>
<div class="grid">${cards}</div></div></section>

<section style="padding-top:0"><div class="wrap split">
<div><span class="eyebrow">Why ${n}</span><h2 class="t">Local, reliable and easy to reach.</h2>
<p class="sub2">${c.w.why}</p></div>
<div><ul class="why">${whyList(L.highlights?.length ? L.highlights : ["Locally owned", `Serving ${L.city} and area`])}</ul>${badges ? `<div class="badges">${badges}</div>` : ""}</div></div></section>

${proof}
${gallery}
<section id="areas" class="areas"><div class="wrap"><span class="eyebrow">${t.place ? "Location" : "Service area"}</span><h2 class="t">${t.place ? `Find us in ${city}` : "Areas we serve"}</h2>
<p class="sub2">${t.place ? `We are in ${city}, and people come to us from nearby too.` : `Based in ${city}, working across the surrounding communities.`}</p><ul class="chips">${chips(L)}</ul></div></section>

${steps}

<section id="contact"><div class="wrap split" style="align-items:start">
<div><span class="eyebrow">Contact</span><h2 class="t">${e(t.cta)}</h2>
<p class="sub2">Call ${ph}, or send a few details and we'll get back to you.</p>${hours}
<iframe loading="lazy" src="https://maps.google.com/maps?q=${quote(addr || `${L.name} ${L.city} ${L.region || ""}`)}&output=embed" title="Map to ${n}"></iframe></div>
${form(L, c)}</div></section>

<section id="faq" style="padding-top:0"><div class="wrap" style="max-width:760px"><span class="eyebrow">FAQ</span><h2 class="t">Common questions</h2>${faq(L)}</div></section>
</main>
${bottom(L, c)}`;
}

/** One Premium service page, or null if this site has no such page. */
export function servicePage(L, slug, o = {}) {
  const links = pagesFor(L, o), i = links.indexOf(slug);
  if (i < 0) return null;
  const s = L.services[i], c = ctx(L, o, 2), { t, n, ph, city } = c, name = s[0], reg = L.region || "AB";
  const detail = t.detail || D.SERVICE_DETAIL.find(([re, , only]) => (!only.length || only.includes(L.trade)) && new RegExp(re, "i").test(name))?.[1] || D.GENERIC_DETAIL;
  const others = links.map((o2, k) => (o2 === slug ? "" : `<li><a href="../${o2}/">${e(L.services[k][0])}</a></li>`)).join("");
  return head(L, c, `${name} in ${L.city}, ${reg} | ${L.name}`, `${name} in ${L.city}, ${reg}. ${s[1]} Call ${L.phone}.`, true) + `
${top(L, c, false)}
<main id="main">
<section style="padding-bottom:40px"><div class="wrap">
<p class="crumb"><a href="../../">${n}</a> / Services</p>
<span class="eyebrow">${e(t.label)}</span><h1 style="color:var(--d);text-shadow:none">${e(name)} in ${city}</h1>
<div class="prose" style="margin-top:18px"><p>${e(s[1])} ${e(detail)}</p>
<p>${t.place ? `${n} is in ${city}.` : `${n} is based in ${city} and works across ${e(L.areas.slice(1, 4).join(", ") || "the surrounding area")}.`} Call ${ph} for the fastest answer, or send a request and we'll get back to you.</p></div>
<div class="cta" style="margin-top:8px"><a class="btn p" href="tel:${c.telh}">${svg("phone")}Call ${ph}</a><a class="btn p" style="background:var(--d);color:#fff" href="../../#contact">${e(t.cta)}</a></div>
</div></section>
<section style="padding-top:0"><div class="wrap split" style="align-items:start">
<div><span class="eyebrow">Why ${n}</span><h2 class="t">Local and easy to reach.</h2><ul class="why" style="margin-top:16px">${whyList(L.highlights?.length ? L.highlights : [`Based in ${L.city}`])}</ul></div>
<div><span class="eyebrow">Other services</span><ul class="why" style="margin-top:16px;font-weight:600">${others}</ul></div></div></section>
<section class="areas"><div class="wrap"><span class="eyebrow">${t.place ? "Location" : "Service area"}</span><h2 class="t">${e(name)} near you</h2><ul class="chips">${chips(L)}</ul></div></section>
<section id="faq"><div class="wrap" style="max-width:760px"><span class="eyebrow">FAQ</span><h2 class="t">Common questions</h2>${faq(L)}</div></section>
<section class="band"><div class="wrap"><h2>Need ${e(name.toLowerCase())} in ${city}?</h2><a class="btn" href="tel:${c.telh}">${svg("phone")}Call ${ph}</a></div></section>
</main>
${bottom(L, c)}`;
}
export const thanksPage = (L) => fill(D.THANKS, { acc: palette(L.accent, L.dark).btn, tel: tel(L.phone), ph: e(L.phone) });
