// Runs automatically on every verified Netlify Forms submission.
// For the "rep-agreement" form (the signed contractor agreement at /agreement/):
//   1. picks the rep's home base name (first name, or full name if the first name is taken)
//   2. creates a 6-digit PIN and saves the rep to the Netlify Blobs store "hub-reps"
//   3. emails the rep their home base link and PIN from merritongroup@gmail.com
// Email needs GMAIL_USER and GMAIL_APP_PASSWORD (a Gmail app password) in Netlify env vars.
// Without them the rep is still created, and the PIN is shown in the function log for head office.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import nodemailer from "nodemailer";
import { takeDetails } from "../lib/orders.mjs";
import { tellOffice } from "../lib/site.mjs";

const HUB = "https://merriton-previews.netlify.app/hub/";
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
export const pinHash = (name, pin) => crypto.createHash("sha256").update(`${name.toLowerCase()}:${pin}`).digest("hex");

// Head office signers: fixed hub name, admin (sees everything, gets no leads).
const HEAD_OFFICE = { "camerongreaves2004@hotmail.com": "Cam" };

function envReps() {
  try { return JSON.parse(process.env.REP_PINS || "{}"); } catch { return {}; }
}

async function onSignature(d, submissionId, createdAt) {
  const legal = clean(d.legal_name, 100);
  const email = clean(d.email, 120).toLowerCase();
  if (legal.split(" ").length < 2 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.log("rep-agreement: skipped, missing name or email", submissionId);
    return;
  }
  if (/^test\b/i.test(legal)) { console.log("rep-agreement: TEST signature, no rep created", submissionId); return; }

  const store = getStore({ name: "hub-reps", consistency: "strong" });
  const env = envReps();
  const { blobs } = await store.list();
  const existing = {};
  for (const b of blobs) existing[b.key] = await store.get(b.key, { type: "json" });

  // Same email signed before? Reuse that rep name and issue a fresh PIN.
  const sameEmail = [...Object.entries(env), ...Object.entries(existing)].find(([, r]) => (r?.email || "").toLowerCase() === email);
  const headOffice = HEAD_OFFICE[email];
  let name = headOffice || (sameEmail ? sameEmail[0] : legal.split(" ")[0]);
  const taken = (n) => n.toLowerCase() !== (sameEmail?.[0] || "").toLowerCase() &&
    [...Object.keys(env), ...Object.keys(existing)].some((k) => k.toLowerCase() === n.toLowerCase());
  if (!headOffice && taken(name)) name = legal;
  for (let i = 2; !headOffice && taken(name); i++) name = `${legal} ${i}`;
  if (env[name]) {
    console.log(`rep-agreement: ${name} already has a PIN in REP_PINS; signature logged, no new PIN`);
    return;
  }

  const pin = String(crypto.randomInt(100000, 1000000));
  await store.setJSON(name, {
    email, legal_name: legal, phone: clean(d.phone, 30), pin_hash: pinHash(name, pin), active: true, ...(headOffice ? { admin: true } : {}),
    signed_at: clean(d.signed_at_utc, 40) || createdAt, agreement_version: clean(d.agreement_version, 20),
    submission_id: submissionId, created_at: new Date().toISOString(),
  });
  console.log(`rep-agreement: created home base login for ${name} <${email}>`);

  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.log(`rep-agreement: no Gmail credentials, email not sent. Give ${name} this PIN by hand: ${pin}`);
    return;
  }
  const first = legal.split(" ")[0];
  const text = `Hi ${first},

Thanks for signing your contractor agreement. Your home base is ready.

Log in here: ${HUB}
Name: ${name}
PIN: ${pin}

Your home base has your call list, demo links, call log and your personal checkout links. Keep your PIN private; it's your login.

Keep the starter pack open while you call: https://merriton-previews.netlify.app/starter/

Any questions, text or call Austin at 587-366-0999.

Merriton Digital Group
52 Vista Rd SE, Medicine Hat, AB T1B 4S9 · 587-366-0999`;
  try {
    const t = nodemailer.createTransport({ service: "gmail", auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } });
    await t.sendMail({
      from: `Merriton Digital Group <${process.env.GMAIL_USER}>`, to: email,
      bcc: process.env.GMAIL_USER, subject: "Your Merriton home base login", text,
    });
    console.log(`rep-agreement: emailed login to ${email}`);
  } catch (e) {
    console.error(`rep-agreement: email failed (${e.message}). Give ${name} this PIN by hand: ${pin}`);
  }
  return;
}

// "client-intake" (the details form a client fills in after paying): put it on their site and email head office a copy.
async function onIntake(d) {
  const skip = new Set(["form-name", "company_website", "ip", "user_agent", "referrer", "prefilled"]);
  const val = (v) => (v && typeof v === "object" ? v.url || v.filename || JSON.stringify(v) : String(v ?? "")).slice(0, 3000);
  const copy = Object.entries(d).filter(([k, v]) => !skip.has(k) && val(v)).map(([k, v]) => `${k.replace(/_/g, " ")}: ${val(v)}`).join("\n");
  let result;
  try { result = await takeDetails(d); } catch (e) { console.error("client-intake: not applied", e?.stack || e); result = { todo: ["Put these details on their site by hand. The automatic update failed."] }; }
  const todo = result.todo || [];
  await tellOffice(`${todo.length ? "ACTION: " : ""}Client details in: ${clean(d.business_name, 100) || "new client"}`,
    `${result.url ? `Their site is updated: ${result.url}\n\n` : ""}${todo.length ? `Still to do:\n${todo.map((t) => `- ${t}`).join("\n")}\n\n` : ""}What they sent:\n\n${copy}`, clean(d.contact_email, 120) || undefined);
  console.log("client-intake: handled", result.url ? "and applied" : "not applied");
}

// "seo-check" (free Google check request from /local-seo/): email head office, who sends the check by hand.
async function onSeoCheck(d) {
  const v = (k, n = 120) => clean(d[k], n);
  await tellOffice(`Free Google check: ${v("business", 80) || "unknown business"}, ${v("town", 40)}`,
    `Send their one-page Google check within 2 business days.\n\nBusiness: ${v("business", 80)}\nTown: ${v("town", 40)}\nWebsite: ${v("site") || "-"}\nSearches they want: ${v("searches", 300) || "-"}\nName: ${v("name", 60)}\nPhone: ${v("phone", 30)}\nEmail: ${v("email")}\nCame from: ${v("from", 40)}`, v("email") || undefined);
}

// File name "submission-created" makes Netlify call this for every verified form submission.
export default async (req) => {
  let payload;
  try { ({ payload } = await req.json()); } catch { return new Response("bad request", { status: 400 }); }
  if (!payload || !["rep-agreement", "client-intake", "seo-check"].includes(payload.form_name)) return new Response("ignored");
  try {
    if (payload.form_name === "client-intake") { await onIntake(payload.data || {}); return new Response("ok"); }
    if (payload.form_name === "seo-check") { await onSeoCheck(payload.data || {}); return new Response("ok"); }
    await onSignature(payload.data || {}, payload.id || "", payload.created_at || new Date().toISOString());
  } catch (e) {
    console.error(`${payload.form_name}: failed`, e?.stack || e);
  }
  return new Response("ok");
};
