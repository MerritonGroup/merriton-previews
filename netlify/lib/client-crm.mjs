// The CRM that comes with a client's website. Each client has their own storage ("client-crm-<slug>"), so one client's pages can never read another's.
// site.crm = { on, look, accent?, dark? } on the client's site record switches it on. The rules for the data are in assets/crm/core.mjs.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import * as Core from "../../assets/crm/core.mjs";
import * as R from "./render.mjs";
import * as S from "./site.mjs";

export const LOOKS = ["site", "light", "night"];
const HEX = /^#[0-9a-f]{6}$/i, DAYS = 30, KEEP_BACKUPS = 30;
const store = (slug) => getStore({ name: `client-crm-${slug}`, consistency: "strong" });
const backups = () => getStore({ name: "client-crm-backups", consistency: "strong" });
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");

/** The client's site if its CRM is switched on, otherwise null. */
export async function open(slug) { const site = await S.getSite(slug); return site?.crm?.on ? site : null; }
export const load = async (slug) => (await store(slug).get("data", { type: "json" })) || Core.empty();
/** Change the data without losing another change made at the same moment. fn(doc) edits the document. */
export async function change(slug, fn) {
  const st = store(slug);
  for (let i = 0; i < 6; i++) {
    const got = await st.getWithMetadata("data", { type: "json" }), doc = got?.data || Core.empty(), out = fn(doc);
    const w = await st.setJSON("data", doc, got ? { onlyIfMatch: got.etag } : { onlyIfNew: true });
    if (w?.modified !== false) return { doc, out };
    await new Promise((r) => setTimeout(r, 40 * (i + 1) * Math.random()));
  }
  throw new Error(`client crm ${slug} is busy`);
}
/** A request from the client's website. Never throws: the email to the client still goes out if this fails. */
export async function addRequest(slug, site, r) {
  if (!site?.crm?.on) return false;
  try { await change(slug, (doc) => Core.apply(doc, { type: "request.add", ...r }, { now: new Date().toISOString() })); return true; }
  catch (e) { console.error("client crm request failed", slug, e.message); return false; }
}

// ---------- logins: a 6-digit code by email, so there are no passwords to forget or leak ----------
const secret = () => { const s = process.env.HUB_SECRET; if (!s) throw new Error("HUB_SECRET missing"); return s; };
const sign = (s) => crypto.createHmac("sha256", secret()).update("client-crm:" + s).digest("base64url");
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const COOKIE = "mcrm";
export function cookieFor(slug, email) {
  const body = `${slug}.${Buffer.from(email).toString("base64url")}.${Math.floor(Date.now() / 1000) + DAYS * 86400}`;
  return `${COOKIE}=${body}.${sign(body)}; Path=/api/client-crm/${slug}; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}
export const clearCookie = (slug) => `${COOKIE}=; Path=/api/client-crm/${slug}; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
/** Who is asking, checked against the client's current user list, so removing someone locks them out right away. */
export function userFor(req, slug, doc) {
  const m = (req.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  const [s, mail, exp, sig] = (m?.[1] || "").split(".");
  if (!sig || s !== slug || !(Number(exp) > Date.now() / 1000) || !same(sig, sign(`${s}.${mail}.${exp}`))) return null;
  const email = Buffer.from(mail, "base64url").toString();
  return doc.users.find((u) => u.email === email) || null;
}
const codeKey = (email) => "code/" + sha(email).slice(0, 32);
/** Email a sign-in code if this address has a login. The caller answers the same either way, so nobody can test who has one. */
export async function sendCode(slug, site, email) {
  const st = store(slug), user = (await load(slug)).users.find((u) => u.email === email);
  if (!user) return;
  const had = await st.get(codeKey(email), { type: "json" }), hour = Date.now() - 36e5, sent = (had?.sent || []).filter((t) => t > hour);
  if (sent.length >= 5) return;
  const code = String(crypto.randomInt(0, 1e6)).padStart(6, "0");
  await st.setJSON(codeKey(email), { hash: sign(`${slug}:${email}:${code}`), until: Date.now() + 6e5, tries: 0, sent: [...sent, Date.now()] });
  await S.sendMail({ to: email, subject: `${code} is your ${site.lead.name} sign-in code`, text: `Hi ${user.name},\n\nYour sign-in code is ${code}. It works for 10 minutes.\n\nIf you didn't ask for it, you can ignore this email.\n\n${S.FOOT}` });
}
export async function checkCode(slug, email, code) {
  const st = store(slug), key = codeKey(email);
  for (let i = 0; i < 5; i++) {
    const got = await st.getWithMetadata(key, { type: "json" }), c = got?.data;
    if (!c?.hash || c.until < Date.now() || c.tries >= 5) return false;
    const ok = same(c.hash, sign(`${slug}:${email}:${code}`));
    // Count the try before answering. The etag means tries made at the same moment are all counted.
    const w = await st.setJSON(key, ok ? { sent: c.sent } : { ...c, tries: c.tries + 1 }, { onlyIfMatch: got.etag });
    if (w?.modified !== false) return ok;
  }
  return false;
}

/** Tell a team member a job was given to them. No customer details in the email. Never throws. */
export async function tellAssigned(slug, site, doc, jobId, before, by) {
  const j = doc.jobs.find((x) => x.id === jobId), u = j?.who && j.who !== before && j.who !== by.id && doc.users.find((x) => x.id === j.who);
  if (!u) return;
  await S.sendMail({ to: u.email, subject: `${by.name} gave you a job`, text: `Hi ${u.name},\n\nYou have a new job in the ${site.lead.name} CRM. Open it here:\n${S.SITE}/crm/${slug}/\n\n${S.FOOT}` }).catch((e) => console.error("assigned email failed", slug, e.message));
}

// ---------- head office ----------
export async function turnOn(slug, { email, name, look, accent, dark, kind } = {}) {
  if (kind && !Object.hasOwn(Core.KINDS, kind)) return { error: `Kinds: ${Object.keys(Core.KINDS).join(", ")}.` };
  const mail = String(email || "").trim().toLowerCase();
  if (!/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(mail)) return { error: "Needs the owner's email address." };
  if ((accent && !HEX.test(accent)) || (dark && !HEX.test(dark))) return { error: "Colours look like #0284c7." };
  const before = await S.getSite(slug);
  if (!before?.paid) return { error: "That website hasn't been paid for yet." };
  const words = Core.kindFor(before.lead.trade);
  if (!words) return { error: "Not for dental or health offices yet: patient details fall under Alberta's Health Information Act." };
  await change(slug, (doc) => { if (kind || !doc.customers.length) doc.kind = kind || words; const o = doc.users.find((u) => u.owner); if (o) Object.assign(o, { email: mail, name: name || o.name }); else doc.users.unshift({ id: crypto.randomUUID().slice(0, 8), role: "manager", email: mail, name: String(name || "Owner").slice(0, 40), owner: true }); doc.users = doc.users.filter((u, i, all) => all.findIndex((x) => x.email === u.email) === i); });
  await S.editSite(slug, (s) => ({ ...s, crm: { ...s.crm, on: true, look: LOOKS.includes(look) ? look : s.crm?.look || "site", ...(accent ? { accent } : {}), ...(dark ? { dark } : {}), since: s.crm?.since || new Date().toISOString() } }));
  return { url: `${S.SITE}/crm/${slug}/` };
}
/** After a payment that includes the CRM: switch it on for the buyer. Returns { url } or { error }, never throws. */
export async function turnOnForOrder(order) {
  if (!order?.crm || !order.slug) return {};
  try { const had = await open(order.slug); return had ? { url: `${S.SITE}/crm/${order.slug}/` } : await turnOn(order.slug, { email: order.email, name: order.buyer }); }
  catch (e) { console.error("client crm switch-on failed", order.slug, e.message); return { error: "Switching the CRM on failed." }; }
}
export const turnOff = async (slug) => { await S.editSite(slug, (s) => s && { ...s, crm: { ...s.crm, on: false } }); return { off: true }; };
/** Nightly copy of every client's data, kept for 30 days. */
export async function backupAll(now = new Date()) {
  const { blobs } = await S.sites().list(), b = backups(), day = S.today(now), oldest = S.today(new Date(now - KEEP_BACKUPS * 864e5));
  let n = 0;
  for (const { key: slug } of blobs) {
    if (!(await S.getSite(slug))?.crm) continue;
    try { await b.setJSON(`${slug}/${day}`, await load(slug)); n++; for (const x of (await b.list({ prefix: `${slug}/` })).blobs) if (x.key.split("/")[1] < oldest) await b.delete(x.key); }
    catch (e) { console.error("client crm backup failed", slug, e.message); }
  }
  return n;
}
/** Put a day's copy back. Today's data is saved first, as "<day>-before-restore". */
export async function restore(slug, day) {
  const b = backups(), old = /^\d{4}-\d{2}-\d{2}$/.test(day || "") && await b.get(`${slug}/${day}`, { type: "json" });
  if (!old) return { error: "There's no copy from that day." };
  await b.setJSON(`${slug}/${S.today()}-before-restore`, await load(slug));
  const { doc } = await change(slug, (d) => { const rev = (d.rev || 0) + 1; for (const k of Object.keys(d)) delete d[k]; Object.assign(d, old, { rev }); });
  return { restored: day, customers: doc.customers.length, jobs: doc.jobs.length };
}

// ---------- the page ----------
/** Colours for the app, from the client's website unless they asked for their own. */
export function theme(site) {
  const accent = site.crm?.accent || site.lead.accent, dark = site.crm?.dark || site.lead.dark, p = R.palette(accent, dark);
  return { accent, dark, btn: p.btn, on: p.on, ink: p.ink, glow: p.glow, look: site.crm?.look || "site" };
}
export function page(slug, site) {
  const e = R.e, t = theme(site), biz = { slug, name: site.lead.name, phone: site.lead.phone, logo: site.lead.logo || "", letter: R.letterOf(site.lead), site: S.SITE + `/site/${slug}/` };
  return `<!DOCTYPE html>
<html lang="en-CA" data-look="${t.look}" style="--a:${t.accent};--d:${t.dark};--btn:${t.btn};--on:${t.on};--ink-a:${t.ink};--glow:${t.glow}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow">
<title>${e(site.lead.name)}</title><meta name="theme-color" content="${t.dark}"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="${e(site.lead.name)}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(R.favicon(site.lead, t))}"><link rel="stylesheet" href="/assets/crm/app.css">
</head><body><div id="app"></div><script type="application/json" id="biz">${JSON.stringify(biz).replace(/</g, "\\u003c")}</script>
<script type="module" src="/assets/crm/live.mjs"></script></body></html>`;
}
