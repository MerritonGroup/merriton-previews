// Shared basics for the public site functions: addresses, reserved paths, email, preview requests.
import { getStore } from "@netlify/blobs";
import nodemailer from "nodemailer";
import crypto from "node:crypto";
import * as C from "./crm.mjs";

export const SITE = "https://merriton-previews.netlify.app";
export const REPO = "MerritonGroup/merriton-previews";
export const PHONE = "587-366-0999";
/** Top-level folders a demo can never use as its address. Keep tools/auto_demo.py RESERVED in step. */
export const RESERVED = new Set(["hub", "rep", "start", "starter", "agreement", "tools", "clients", "netlify", "live-test", "brand", "assets", "api",
  "buy", "preview", "open", "sample", "no-website", "terms", "plumber-websites", "hvac-websites", "electrician-websites", "roofing-websites", "auto-repair-websites", "landscaping-websites"]);
export const SLUG = /^[a-z0-9][a-z0-9-]{1,60}$/;
export const FOOT = `Merriton Digital Group\n52 Vista Rd SE, Medicine Hat, AB T1B 4S9 · ${PHONE}`;

export const isLive = async (slug) => {
  const r = await fetch(`${SITE}/${slug}/?t=${Date.now()}`, { method: "HEAD" }).catch(() => null);
  return !!r && r.ok;
};

export async function sendMail({ to, subject, text, replyTo }) {
  const user = process.env.GMAIL_USER, pass = process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) throw new Error("no Gmail credentials");
  const t = nodemailer.createTransport({ service: "gmail", auth: { user, pass }, connectionTimeout: 7000, socketTimeout: 8000 });
  await t.sendMail({ from: `Merriton Digital Group <${user}>`, to: to || user, subject, text, ...(replyTo ? { replyTo } : {}) });
}
/** Email to head office's own inbox. */
export const tellOffice = (subject, text, replyTo) => sendMail({ subject, text, replyTo });

/** Start the GitHub build. The repo and its logs are public: never pass the customer's name or email here. */
export async function startBuild(r) {
  const token = process.env.GH_DISPATCH_TOKEN;
  if (!token) return false;
  const res = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/build-demo.yml/dispatches`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "user-agent": "merriton-site" },
    body: JSON.stringify({ ref: "main", inputs: { business: r.business, phone: r.phone, town: r.town, trade: r.trade, services: r.services, slug: r.slug, rep: "website", rep_email: "" } }),
  }).catch((e) => ({ ok: false, status: e.message, text: async () => "" }));
  if (!res.ok) console.error("dispatch failed", res.status, await res.text());
  return res.ok;
}

// ---------- preview requests (Blobs store "previews", key "<slug>/<token>") ----------
export const previews = () => getStore({ name: "previews", consistency: "strong" });
export const today = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
/** Each build is one Netlify production deploy (15 credits), so automatic builds are capped. Extra requests wait for the daily run. */
export const MAX_BUILDS_DAY = 5, MAX_BUILDS_MONTH = 25, MAX_REQUESTS_DAY = 20, MAX_PER_VISITOR = 3;
/** who = the visitor's IP and email, kept only as short hashes and only in the current month's counter. */
export async function counts(add = {}, who = []) {
  const st = getStore({ name: "preview-limits", consistency: "strong" }), day = today(), month = day.slice(0, 7);
  const c = (await st.get(month, { type: "json" })) || {};
  c.builds = (c.builds || 0) + (add.builds || 0);
  c.days = c.days || {};
  const d = (c.days[day] = c.days[day] || { builds: 0, requests: 0 });
  d.builds += add.builds || 0; d.requests += add.requests || 0;
  d.who = d.who || {};
  const ids = who.filter(Boolean).map((w) => crypto.createHash("sha256").update(`${day}:${w}`).digest("hex").slice(0, 12));
  if (add.requests) for (const h of ids) d.who[h] = (d.who[h] || 0) + 1;
  if (add.builds || add.requests) await st.setJSON(month, c);
  return { canBuild: c.builds < MAX_BUILDS_MONTH && d.builds < MAX_BUILDS_DAY, canRequest: d.requests < MAX_REQUESTS_DAY && ids.every((h) => (d.who[h] || 0) < MAX_PER_VISITOR) };
}
export const stopLink = (key) => `${SITE}/api/preview-stop?k=${encodeURIComponent(key)}`;
/** Private link in the "ready" email. Opening it shows the person really wanted this, so follow-ups may go out. */
export const openLink = (key) => `${SITE}/open/${key}`;
export const loadCrm = async () => (await C.load(getStore({ name: "crm", consistency: "strong" }))).leads;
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

Standard is $900 and Premium is $1,200, one time. After you pay, a 5-minute form collects your logo, photos and changes. You get two rounds of changes before launch, and your site goes live in about a week.

Something not right? Reply to this email and tell us what to change. If you don't want it, you don't owe anything. If you didn't ask for this, ignore it and we won't email you again.

${FOOT}` });
  } catch (e) {
    console.error("ready email failed", e.message);
    delete r.readyAt; await st.setJSON(key, r);
    return false;
  }
  return true;
}
