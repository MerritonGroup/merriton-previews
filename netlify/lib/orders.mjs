// After a payment: the preview becomes the buyer's own site, and their details form updates it. No one at Merriton is needed for either.
// Blobs: "orders" (key = Stripe checkout session id, or "waiting/<id>" for a form that beat Stripe's message), "site-files" (logos and photos).
// The checkout session id is the buyer's key to their form: only they and Stripe have it, so never log it or show it to anyone else.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import * as C from "./crm.mjs";
import * as R from "./render.mjs";
import * as S from "./site.mjs";
import { turnOnForOrder } from "./client-crm.mjs";

const orders = () => getStore({ name: "orders", consistency: "strong" });
export const files = () => getStore({ name: "site-files", consistency: "strong" });
export const SESSION = /^cs_(live|test)_[A-Za-z0-9]{10,200}$/;
export const siteLink = (slug) => `${S.SITE}/site/${slug}/`;
export const formLink = (id) => `${S.SITE}/start/?session_id=${encodeURIComponent(id)}`;
export const getOrder = (id) => (SESSION.test(id || "") ? orders().get(id, { type: "json" }) : null);
const EMAIL = /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/;

/** Record a payment and switch the buyer's site on. Safe to run twice for one payment. */
export async function openOrder(o) {
  const had = await getOrder(o.id);
  if (had) return had;
  const order = { ...o };
  if (o.slug) {
    const site = await S.editSite(o.slug, (cur) => {
      const lead = cur?.lead || R.staticLead(o.slug);
      if (!lead) return null;
      if (cur?.paid && cur.paid.session !== o.id) { order.clash = true; return null; }
      return { createdAt: o.at, ...cur, lead, leadsEmail: cur?.leadsEmail || o.email, paid: { session: o.id, pkg: o.pkg, at: o.at } };
    });
    if (!site || order.clash) order.slug = ""; // unknown preview, or someone else's: their form makes a new site
  }
  await orders().setJSON(o.id, order);
  return order;
}

const text = (v, n) => C.clean(v, n).replace(/\s+/g, " ");
const TYPES = [["jpg", "image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8], ["png", "image/png", (b) => b.subarray(1, 4).toString() === "PNG"], ["webp", "image/webp", (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP"]];
export const typeOf = (name) => TYPES.find(([x]) => name.endsWith(`.${x}`))?.[1];
/** Copy an uploaded picture from Netlify Forms to our own storage. Returns its address on the site, or null if it isn't a picture we can show. */
async function keepPicture(slug, name, upload) {
  const url = typeof upload === "string" ? upload : upload?.url;
  if (!url) return undefined; // nothing uploaded
  let u; try { u = new URL(url); } catch { return null; }
  if (u.protocol !== "https:" || !/(^|\.)(cloudfront\.net|netlify\.com|netlify\.app|netlifyusercontent\.com)$/.test(u.hostname)) return null;
  const res = await fetch(u, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!res?.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer()), type = buf.length < 9e6 && TYPES.find(([, , is]) => is(buf));
  if (!type) return null;
  const file = `${name}-${crypto.randomBytes(4).toString("hex")}.${type[0]}`;
  await files().set(`${slug}/${file}`, new Blob([buf]));
  return `/site/${slug}/files/${file}`;
}

/** Put the form's answers on a lead. "prefilled" means the buyer saw the current values, so a cleared box means "remove it". */
export function mergeDetails(lead, d) {
  const L = structuredClone(lead), seen = d.prefilled === "1", name = text(d.business_name, 80), phone = text(d.site_phone, 30);
  if (name && name !== L.name) { const old = L.name; L.name = name; for (const k of ["tagline", "services_intro"]) if (L[k]) L[k] = L[k].replaceAll(old, name); L.highlights = L.highlights?.map((h) => h.replaceAll(old, name)); }
  if (C.digits(phone).length === 10) L.phone = R.phoneText(phone);
  const address = text(d.site_address, 160), hours = text(d.hours, 160);
  if (address) L.address = address; else if (seen) delete L.address;
  if (hours) L.hours = hours; else if (seen) delete L.hours;
  const brokerage = text(d.brokerage, 120); if (brokerage) L.brokerage = brokerage; // real estate: the licensed name, shown on every page
  const services = R.listOf(d.services, 12, 60), areas = R.listOf(d.areas, 20, 40);
  if (services.length) L.services = R.servicesFor(services, L.trade, L.services);
  if (areas.length) L.areas = [L.city, ...areas.filter((a) => a.toLowerCase() !== L.city.toLowerCase())];
  return L;
}

async function apply(order, d) {
  const todo = [], fields = { business: text(d.business_name, 80) || order.business, phone: text(d.site_phone, 30) || order.phone, town: text(d.town, 40), trade: text(d.trade, 40), services: d.services };
  let slug = order.slug;
  if (!slug) {
    const leads = await S.loadCrm();
    if (!fields.town) { fields.town = "Alberta"; todo.push("They didn't give a town. Ask them, then fix it on the site."); }
    slug = await S.freeSlug(fields.business, fields.town, fields.phone, leads);
    await S.createSite({ ...fields, slug }, leads);
    await orders().setJSON(order.id, { ...order, slug });
  }
  const pics = {};
  for (const k of ["logo", "photo1", "photo2"]) { pics[k] = await keepPicture(slug, k, d[k]).catch(() => null); if (pics[k] === null) todo.push(`Their ${k === "logo" ? "logo" : "photo"} couldn't be used. Ask for a JPG or PNG.`); }
  const leadsEmail = text(d.leads_email, 120).toLowerCase() || text(d.contact_email, 120).toLowerCase(), at = new Date().toISOString();
  const site = await S.editSite(slug, (cur) => {
    const lead = mergeDetails(cur.lead, d);
    if (pics.logo) lead.logo = pics.logo;
    const photos = [pics.photo1, pics.photo2].filter(Boolean).map((p) => [p, ""]);
    if (photos.length) lead.photos = [...photos, ...(lead.photos || [])].slice(0, 8);
    return { ...cur, lead, leadsEmail: EMAIL.test(leadsEmail) ? leadsEmail : cur.leadsEmail || order.email, paid: cur.paid || { session: order.id, pkg: order.pkg, at: order.at }, updatedAt: at };
  });
  if (text(d.other_changes, 3000)) todo.push(`Make this change by hand: ${text(d.other_changes, 3000)}`);
  if (["realestate", "dental", "health", "professional"].includes(site.lead.trade)) todo.push("Licensed profession: have them check the wording against their own regulator's rules before the domain goes on. No \"best\", \"#1\" or guarantees.");
  if (site.lead.trade === "realestate" && !site.lead.brokerage) todo.push("Real estate: don't connect the domain yet. Get the brokerage name exactly as it's licensed and add it to the site. Alberta requires it on every page.");
  if (!order.domainAsked) todo.push(`Connect their domain. They said: ${[text(d.domain_status, 60), text(d.domain, 100)].filter(Boolean).join(", ") || "nothing, so ask them"}.`);
  if (order.pkg === "Premium" && !order.domainAsked) todo.push("Premium: set up their Google Business Profile.");
  await orders().setJSON(order.id, { ...order, slug, domainAsked: true, detailsAt: at });

  const crm = order.crm ? await turnOnForOrder({ ...order, slug }) : {};
  if (crm.error) todo.push(`Their CRM isn't on: ${crm.error}`);
  const url = siteLink(slug), to = EMAIL.test(text(d.contact_email, 120)) ? text(d.contact_email, 120) : order.email;
  if (to) await S.sendMail({ to, subject: `Your website is updated: ${site.lead.name}`, text: `Hi,

Your details are on your website. Take a look:
${url}

Check your phone number, hours and services first. Requests from the form on your site go to ${site.leadsEmail}.${crm.url ? `\n\nThey land in your CRM too. Sign in with ${order.email}:\n${crm.url}` : ""}

Want to change something? Use the same form again:
${formLink(order.id)}
${text(d.other_changes, 3000) ? "\nWe'll do the extra changes you asked for by hand and email you when they're done.\n" : ""}
Next, we connect your own domain, within about a week. We'll email you if we need anything for it.

Questions? Reply to this email or call or text ${S.PHONE}.

${S.FOOT}` }).catch((e) => { console.error("site updated email failed", e.message); todo.push(`Email them their site link: ${url}. The automatic email failed.`); });
  return { url, todo };
}

/** Details form received. Returns { url, todo } for head office. */
export async function takeDetails(d) {
  const id = text(d.checkout_session, 220);
  if (!SESSION.test(id)) return { todo: ["No checkout is linked to this form, so nothing was changed. Check Stripe for their payment."] };
  const order = await getOrder(id);
  if (order) return apply(order, d);
  await orders().setJSON(`waiting/${id}`, d);
  const late = await getOrder(id); // Stripe's message may have arrived in between
  if (late) { await orders().delete(`waiting/${id}`); return apply(late, d); }
  return { todo: ["Stripe hasn't confirmed this payment yet. The site updates by itself when it does. If no PAID email arrives today, check Stripe."] };
}
/** The payment just arrived: use a form that was sent before it, if there is one. */
export async function applyWaiting(id) {
  const d = await orders().get(`waiting/${id}`, { type: "json" }), order = d && await getOrder(id);
  if (!order) return;
  await orders().delete(`waiting/${id}`);
  const { url, todo } = await apply(order, d);
  await S.tellOffice(`ACTION: Client details applied: ${order.business}`, `Their payment came through, so the details they sent are on their site: ${url}\n\nStill to do:\n${todo.map((t) => `- ${t}`).join("\n")}`, order.email);
}
