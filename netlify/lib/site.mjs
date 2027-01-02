// Shared basics for the public site functions: addresses, reserved paths, email, preview requests.
import { getStore } from "@netlify/blobs";
import nodemailer from "nodemailer";
import crypto from "node:crypto";
import * as C from "./crm.mjs";
import * as R from "./render.mjs";

export const SITE = "https://merriton-previews.netlify.app";
export const PHONE = "587-366-0999";
/** Top-level folders a demo can never use as its address. */
export const RESERVED = new Set(["hub", "rep", "site", "start", "starter", "agreement", "tools", "clients", "netlify", "live-test", "brand", "assets", "api", "crm",
  "buy", "preview", "open", "sample", "no-website", "local-seo", "more-leads", "crm-sample", "nu-gen-agreement", "nu-gen", "terms", "plumber-websites", "hvac-websites", "electrician-websites", "roofing-websites", "auto-repair-websites", "landscaping-websites"]);
export const SLUG = /^[a-z0-9][a-z0-9-]{1,60}$/;
export const FOOT = `Merriton Digital Group\n52 Vista Rd SE, Medicine Hat, AB T1B 4S9 · ${PHONE}`;

export const isLive = async (slug) => {
  const r = await fetch(`${SITE}/${slug}/?t=${Date.now()}`, { method: "HEAD" }).catch(() => null);
  return !!r && r.ok;
};

export async function sendMail({ to, subject, text, replyTo, fromName }) {
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("no Gmail credentials");
  const t = nodemailer.createTransport({ service: "gmail", auth: { user, pass }, connectionTimeout: 7000, socketTimeout: 8000 });
  await t.sendMail({ from: `${fromName || "Merriton Digital Group"} <${user}>`, to: to || user, subject, text, ...(replyTo ? { replyTo } : {}) });
}
/** Email to head office's own inbox. */
export const tellOffice = (subject, text, replyTo) => sendMail({ subject, text, replyTo });

// ---------- customer sites (Blobs store "sites", key "<slug>") ----------
// { lead, createdAt, paid?: {session, pkg, at}, leadsEmail?, updatedAt? }. Drawn on request by site-page.mjs, so there is no build and no deploy.
export const sites = () => getStore({ name: "sites", consistency: "strong" });
export const getSite = (slug) => (SLUG.test(slug || "") ? sites().get(slug, { type: "json" }) : null);
/** An address nobody else uses: not a page, not a demo, not another customer. */
export async function freeSlug(business, town, phone, leads) {
  const base = C.slugify(business).slice(0, 40).replace(/-+$/, ""), t = C.slugify(town).slice(0, 15).replace(/-+$/, "");
  for (const slug of [base, `${base}-${t}`, `${base}-${t}-${C.digits(phone).slice(-4)}`]) {
    if (!SLUG.test(slug) || RESERVED.has(slug) || leads.some((l) => l.demo === slug) || await isLive(slug)) continue;
    return slug;
  }
  return `${base || "site"}-${crypto.randomBytes(3).toString("hex")}`;
}
/** Create the site for a request. It is viewable as soon as this returns. */
export async function createSite(r, leads = []) {
  const near = leads.filter((l) => l.demo && l.city?.toLowerCase() === r.town.toLowerCase()).length;
  const lead = R.newLead(r, near);
  const w = await sites().setJSON(r.slug, { lead, createdAt: new Date().toISOString() }, { onlyIfNew: true });
  if (w?.modified === false) throw new Error(`site ${r.slug} already exists`);
  return lead;
}
/** Save a change to a site without losing another one made at the same moment. fn returns the new record. */
export async function editSite(slug, fn) {
  for (let i = 0; i < 5; i++) {
    const got = await sites().getWithMetadata(slug, { type: "json" }), next = await fn(got?.data || null);
    if (!next) return got?.data || null;
    const w = await sites().setJSON(slug, next, got ? { onlyIfMatch: got.etag } : { onlyIfNew: true });
    if (w?.modified !== false) return next;
  }
  throw new Error(`site ${slug} is busy`);
}

// ---------- preview requests (Blobs store "previews", key "<slug>/<token>") ----------
export const previews = () => getStore({ name: "previews", consistency: "strong" });
export const today = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
/** Previews cost nothing to make. The daily limit protects our Gmail sending limit from abuse. */
export const MAX_REQUESTS_DAY = 100, MAX_PER_VISITOR = 3;
/** who = the visitor's IP and email, kept only as short hashes and only in the current month's counter. */
export async function counts(add = {}, who = []) {
  const st = getStore({ name: "preview-limits", consistency: "strong" }), day = today(), month = day.slice(0, 7);
  const c = (await st.get(month, { type: "json" })) || {};
  c.days = c.days || {};
  const d = (c.days[day] = c.days[day] || { requests: 0 });
  d.requests += add.requests || 0;
  d.who = d.who || {};
  const ids = who.filter(Boolean).map((w) => crypto.createHash("sha256").update(`${day}:${w}`).digest("hex").slice(0, 12));
  if (add.requests) for (const h of ids) d.who[h] = (d.who[h] || 0) + 1;
  if (add.requests) await st.setJSON(month, c);
  return { canRequest: d.requests < MAX_REQUESTS_DAY && ids.every((h) => (d.who[h] || 0) < MAX_PER_VISITOR) };
}
export const stopLink = (key) => `${SITE}/api/preview-stop?k=${encodeURIComponent(key)}`;
/** Private link in the "ready" email. Opening it shows the person really wanted this, so follow-ups may go out. */
export const openLink = (key) => `${SITE}/open/${key}`;
export const loadCrm = async () => (await C.load(getStore({ name: "crm", consistency: "strong" }))).leads;
/** Run the one-time lead re-score if it hasn't happened yet, and email head office what changed. Never throws. */
export async function fixScores() {
  try {
    const fix = await C.rescoreOnce(getStore({ name: "crm", consistency: "strong" }));
    if (fix) await tellOffice(`Lead scores fixed: ${fix.changed.length} of ${fix.total} changed`, `"Auto repair" leads were scored as HVAC. The old scores are saved and assignments did not change.\n\n${fix.changed.join("\n")}`);
  } catch (e) { console.error("rescore failed", e); }
}
/** Stages where someone is already dealing with the owner, or they said no. The outreach emails use the same rule. */
const NO_FOLLOWUP = new Set(["Do not contact", "Lost", "Won", "Appointment", "Call back"]);
/** No follow-ups: used a stop link before, or the CRM lead is in one of the stages above. */
export function isBlocked(r, leads, records = []) {
  return records.some((x) => x.stopped && x.email === r.email)
    || leads.some((l) => NO_FOLLOWUP.has(l.stage) && ((l.ownerEmail || "").toLowerCase() === r.email || C.digits(l.phone) === C.digits(r.phone) || l.demo === r.slug));
}
export async function recordsFor(slug) {
  const st = previews(), { blobs } = await st.list({ prefix: `${slug}/` });
  return blobs.map((b) => b.key);
}
/** Email the owner once their preview is live. The etag check means only one caller sends it. */
export async function markReady(key) {
  const st = previews(), got = await st.getWithMetadata(key, { type: "json" });
  if (!got || got.data.readyAt) return false;
  const r = { ...got.data, readyAt: new Date().toISOString() };
  const w = await st.setJSON(key, r, { onlyIfMatch: got.etag });
  if (w?.modified === false) return false;
  try {
    await sendMail({ to: r.email, subject: `Your website preview is ready: ${r.business}`, text: `Hi ${r.name},

Your free preview for ${r.business} is ready:
${openLink(key)}

Open it on your phone. That's how most of your customers will see it.

Like it? Pick a package and check out here, and we'll take it live:
${SITE}/buy/?site=${r.slug}

Standard is $900 and Premium is $1,200, one time. After you pay, a 5-minute form collects your details, logo and photos, and your site updates itself right away. Then we connect your own domain. That takes about a week.

Something not right? Reply to this email and tell us what to change. If you don't want it, you don't owe anything, and you can take the preview down here:
${stopLink(key)}&remove=1

If you didn't ask for this, ignore it and we won't email you again.

${FOOT}` });
  } catch (e) {
    console.error("ready email failed", e.message);
    delete r.readyAt; await st.setJSON(key, r);
    return false;
  }
  return true;
}
