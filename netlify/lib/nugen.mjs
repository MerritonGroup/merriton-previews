// Nu/Gen, our ads partner. Two directions:
//   out: a rep asks an owner, then sends their details to Nu/Gen from the home base (Nu/Gen tab).
//   in:  Nu/Gen sends us an owner who needs a website, on the private page /nu-gen/ (functions/nugen-partner.mjs).
// Introductions we send live in Blobs store "nugen-intros", beside the ones owners ask for on /more-leads/.
// Leads they send us are normal CRM leads with intro: { from: "Nu/Gen", ... }.
// Nothing real moves either way until head office opens it, which waits for the signed agreement.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import * as C from "./crm.mjs";
import * as S from "./site.mjs";
import { CALLS_OPEN } from "./calls.mjs";

export const PARTNER = "shayaan@nu-gen.co";
export const FEE = 0.25;       // the partner fee, both ways: one-time payments and the first 12 monthly ones
export const REP_SHARE = 0.25; // a rep's share of the fee Nu/Gen pays Merriton (Austin, Jan 1, 2027)
export const STATUSES = ["Sent", "Couldn't reach them", "Talking", "Call booked", "Client", "Not now", "You already knew them", "Said they didn't agree"];
const HOW = ["In person", "On a call", "By text or email"];
const MAX_DAY = 20; // introductions one rep can send in a day

const intros = () => getStore({ name: "nugen-intros", consistency: "strong" });
const conf = () => getStore({ name: "nugen", consistency: "strong" });
export const settings = async () => (await conf().get("settings", { type: "json" })) || { open: false };
export const text = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
export const phone10 = (v) => { const d = String(v ?? "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, ""); return d.length === 10 ? d : ""; };
const cents = (n) => Math.round(n * 100) / 100;
const isTest = (b) => /^test\b/i.test(b);
const sum = (a) => cents(a.reduce((s, x) => s + x.amount, 0));
const codeOK = (a, b) => { const h = (x) => crypto.createHash("sha256").update(String(x || "")).digest(); return !!a && !!b && crypto.timingSafeEqual(h(a), h(b)); };

/** The details both directions need. Returns { r } or { error }. */
export function readOwner(b) {
  const r = { business: text(b.business, 80), does: text(b.does, 120), city: text(b.city, 40), phone: phone10(b.phone), contact: text(b.contact, 60), note: text(b.note, 300) };
  if (r.business.length < 2 || r.does.length < 2 || r.city.length < 2 || r.contact.length < 2) return { error: "Fill in the business, what they do, their city and who said yes." };
  if (!r.phone) return { error: "Check the phone number. It needs 10 digits." };
  if ([r.business, r.does, r.city, r.contact, r.note].some((x) => /https?:|www\.|\/\//i.test(x))) return { error: "Leave links out of the details." };
  if (b.consent !== "yes" && b.consent !== true) return { error: "Only send an owner who said yes." };
  return { r };
}
const facts = (r) => `Business: ${r.business}\nWhat they do: ${r.does}\nCity: ${r.city}\nBest number: ${r.phone.replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3")}\nWho to ask for: ${r.contact}${r.note ? `\nGood to know: ${r.note}` : ""}`;

async function listIntros() {
  const st = intros(), { blobs } = await st.list();
  const all = await Promise.all(blobs.map(async ({ key }) => ({ key, ...(await st.get(key, { type: "json" })) })));
  return all.filter((x) => x.business).sort((a, b) => b.at.localeCompare(a.at));
}
/** What the home base shows. Reps get only their own, without keys to Nu/Gen's update page. */
function shape(x, admin) {
  const fees = (x.fees || []).map((f) => ({ at: f.at, amount: f.amount, share: x.rep ? cents(f.amount * REP_SHARE) : 0 }));
  return { key: x.key, business: x.business, city: x.city, at: x.at, sent: !!x.sentAt, test: !!x.test, status: x.status || "Sent", statusAt: x.statusAt || "", earned: cents(fees.reduce((s, f) => s + f.share, 0)),
    ...(admin ? { phone: x.phone, rep: x.rep || "", via: x.rep || x.by || "Website form", contact: x.contact || "", fees, received: sum(fees) } : {}) };
}

/** Send one owner to Nu/Gen. live is false on previews, and then nothing leaves our own inbox. */
async function send(st, who, b, live) {
  const { r, error } = readOwner(b);
  if (error) return { error };
  const how = HOW.includes(b.how) ? b.how : "";
  if (!how) return { error: "Say how they told you yes." };
  const test = isTest(r.business), cfg = await settings();
  if (test && !who.admin) return { error: "Practice runs are for head office. Send only real owners." };
  if (!cfg.open && !test) return { error: "Not open yet. We start once both companies have signed the agreement." };
  const { leads } = await C.load(st), lead = test ? null : leads.find((l) => C.digits(l.phone) === r.phone);
  if (lead?.stage === "Do not contact") return { error: "This owner asked not to be contacted, so we can't pass them on." };
  if (lead && !who.admin && lead.rep !== who.name && (lead.rep || lead.visit)) return { error: "Someone else at Merriton is already working with this business." };
  const all = await listIntros(), now = new Date().toISOString(), key = `out-${test ? "test-" : ""}${r.phone}`;
  const before = all.find((x) => !x.test && !test && phone10(x.phone) === r.phone && x.key !== key && x.sentAt);
  if (before) return { error: `Already sent to Nu/Gen on ${before.at.slice(0, 10)}. The first introduction counts.` };
  if (!who.admin && all.filter((x) => x.rep === who.name && S.today(new Date(x.at)) === S.today()).length >= MAX_DAY) return { error: `That's ${MAX_DAY} today. Text head office if you have more.` };
  const ist = intros(), old = await ist.getWithMetadata(key, { type: "json" });
  if (old?.data?.sentAt && !test) return { error: `Already sent to Nu/Gen on ${old.data.at.slice(0, 10)}. The first introduction counts.` };
  if (old && !test && old.data.rep !== (who.admin ? "" : who.name)) return { error: "Someone else at Merriton is already sending this business." };
  if (old && Date.now() - new Date(old.data.tryAt) < 30000 && !test) return { error: "That one is still sending. Give it a few seconds." };
  const rec = { ...r, ok: true, how, okAt: now, rep: who.admin ? "" : who.name, by: who.name, leadId: lead?.id || "", at: now, tryAt: now, status: "Sent", token: crypto.randomBytes(18).toString("hex"), ...(test ? { test: true } : {}) };
  // saved before the email goes, so the dated record exists and two people can't send the same owner
  const w = await ist.setJSON(key, rec, old ? { onlyIfMatch: old.etag } : { onlyIfNew: true });
  if (w?.modified === false) return { error: "Someone just sent this business." };
  const to = live && !test ? PARTNER : undefined; // undefined is our own inbox
  const mark = to ? "" : "TEST: ", sender = who.admin ? "Merriton" : `${who.name} at Merriton`;
  try {
    await S.sendMail({ to, subject: `${mark}Introduction from Merriton: ${r.business}, ${r.city}`, text: `Hi Shay,\n\n${r.contact} at ${r.business} would like to hear from Nu/Gen about ads and agreed to us sharing these details with you.\n\n${facts(r)}\n\nIntroduced by: ${sender}\nThey said yes: ${how.toLowerCase()}, ${S.today()}\n\nPlease call them within one business day and say Merriton introduced you.\n\nWhen something changes, tap here to let us know. It takes two seconds:\n${S.SITE}/nu-gen/?l=${encodeURIComponent(key)}&t=${rec.token}\n\n${S.FOOT}` });
  } catch (e) {
    console.error("nugen send failed", e);
    await ist.setJSON(key, { ...rec, tryAt: new Date(0).toISOString() }).catch(() => {});
    return { error: "The email to Nu/Gen didn't go out. Press send again in a moment." };
  }
  await ist.setJSON(key, { ...rec, sentAt: new Date().toISOString() });
  await S.tellOffice(`${mark}Nu/Gen introduction sent: ${r.business}, ${r.city}`, `${to ? `Sent to Nu/Gen (${PARTNER}).` : "Nothing was sent to Nu/Gen."} Keep this as the record of the introduction.\n\n${facts(r)}\n\nSent by: ${who.name}\nThey said yes: ${how.toLowerCase()}\nAt: ${now}`).catch((e) => console.error("nugen office copy failed", e));
  if (lead) await C.mutate(st, (ls) => {
    const l = ls.find((x) => x.id === lead.id); if (!l) return { __skip: true };
    l.history.unshift({ at: now, by: who.name, type: "note", note: `Introduced to Nu/Gen for ads. ${r.contact} said yes (${how.toLowerCase()}).` }); l.updated = now; return {};
  }).catch((e) => console.error("nugen lead note failed", e));
  return { sent: true };
}

/** What we owe Nu/Gen on a lead they sent: 25% of one-time payments and of the first 12 monthly ones per plan.
    Only services signed up for within 12 months of the introduction count (agreement section 3, MDG-NUGEN-1.1).
    A plan's sign-up is its first payment, and its later payments count even past the 12 months. */
export function owed(l) {
  if (!l.intro || l.intro.known) return 0;
  const end = new Date(l.intro.at); end.setUTCFullYear(end.getUTCFullYear() + 1);
  const inTime = (x) => !x?.at || new Date(x.at) <= end, once = (x) => x && inTime(x) ? x.amount || 0 : 0;
  const plans = {};
  for (const p of l.care?.payments || []) (plans[C.planOf(p)] ||= []).push(p);
  const monthly = Object.values(plans).map((ps) => ps.sort((a, b) => String(a.at || "").localeCompare(String(b.at || "")))).filter((ps) => inTime(ps[0])).flatMap((ps) => ps.slice(0, 12));
  return cents((once(l.paid) + once(l.setup) + monthly.reduce((s, p) => s + p.amount, 0)) * FEE);
}
const edit = async (key, fn) => {
  for (let i = 0; i < 4; i++) {
    const got = await intros().getWithMetadata(String(key || ""), { type: "json" });
    if (!got?.data) return { error: "Introduction not found." };
    const bad = fn(got.data); if (bad) return { error: bad };
    if ((await intros().setJSON(key, got.data, { onlyIfMatch: got.etag }))?.modified !== false) return { x: got.data };
  }
  return { error: "Busy, try again." };
};
const setStatus = (x, status, by) => { const at = new Date().toISOString(); x.status = status; x.statusAt = at; (x.updates ||= []).push({ at, by, status }); };

/** Home base routes under /hub/api/crm/nugen. */
export async function nugen(st, route, who, b, method, live) {
  if (route === "" && method === "GET") {
    const cfg = await settings(), all = await listIntros(), mine = who.admin ? all : all.filter((x) => x.rep === who.name);
    const out = { open: cfg.open === true, intros: mine.map((x) => shape(x, who.admin)) };
    if (who.admin) {
      out.link = cfg.code ? `${S.SITE}/nu-gen/?i=${cfg.code}` : "";
      out.from = (await C.load(st)).leads.filter((l) => l.intro).map((l) => ({ id: l.id, name: l.name, city: l.city, at: l.intro.at, rep: l.rep, stage: l.stage, known: !!l.intro.known, owed: owed(l), paid: sum(l.intro.fees || []) }));
    }
    return out;
  }
  if (method !== "POST") return { error: "Not found." };
  if (route === "send") return send(st, who, b, live);
  if (!who.admin) return { error: "Head office only." };
  if (route === "open") {
    const cfg = await settings();
    await conf().setJSON("settings", { ...cfg, open: b.open === true, code: cfg.code || crypto.randomBytes(12).toString("hex"), by: who.name, at: new Date().toISOString() });
    return { open: b.open === true };
  }
  if (route === "status") { if (!STATUSES.includes(b.status)) return { error: "Pick a status." }; const { error } = await edit(b.key, (x) => setStatus(x, b.status, who.name)); return error ? { error } : { ok: true }; }
  if (route === "fee") {
    const amount = cents(Number(b.amount));
    if (!b.undo && !(amount > 0 && amount < 100000)) return { error: "Enter the amount Nu/Gen paid us." };
    const { error } = await edit(b.key, (x) => {
      x.fees ||= [];
      if (b.undo) { if (!x.fees.length) return "No payments to remove."; x.fees.pop(); return; }
      x.fees.push({ at: new Date().toISOString(), amount, by: who.name }); if (x.status !== "Client") setStatus(x, "Client", who.name);
    });
    return error ? { error } : { ok: true };
  }
  if (route === "known" || route === "feepaid") {
    const amount = cents(Number(b.amount));
    if (route === "feepaid" && !(amount > 0 && amount < 100000)) return { error: "Enter the amount we paid Nu/Gen." };
    return (await C.mutate(st, (ls) => {
      const l = ls.find((x) => x.id === b.id && x.intro); if (!l) return { error: "Lead not found.", __skip: true };
      if (route === "known") l.intro.known = b.known === true; else (l.intro.fees ||= []).push({ at: new Date().toISOString(), amount, by: who.name });
      return { ok: true };
    })).out;
  }
  return { error: "Not found." };
}

// ---------- Nu/Gen's side, used by functions/nugen-partner.mjs ----------
export const inviteOK = async (code) => { const c = await settings(); return { ok: codeOK(code, c.code), open: c.open === true }; };
export async function introFor(key, token) { const x = /^out-(test-)?\d{10}$/.test(key || "") ? await intros().get(key, { type: "json" }) : null; return x && codeOK(token, x.token) ? x : null; }

export async function partnerStatus(key, token, status) {
  const before = await introFor(key, token);
  if (!before || !STATUSES.slice(1).includes(status)) return { error: "That didn't save. Please try again." };
  if (before.status === status) return { x: before };
  const { x, error } = await edit(key, (r) => setStatus(r, status, "Nu/Gen"));
  if (error) return { error };
  const t = x.test ? "TEST: " : "", client = status === "Client", email = x.rep && C.reps()[x.rep]?.email;
  await Promise.all([
    S.tellOffice(`${t}Nu/Gen update: ${x.business} is now "${status}"`, `Nu/Gen changed this on their page.\n\n${facts(x)}\nSent by: ${x.by}\n\n${client ? "Their 25% is due to us within 14 days of each client payment clearing. When it lands, record it in the Nu/Gen tab so the rep's share is worked out." : status === "Said they didn't agree" ? `Check with ${x.by} what happened before they send anyone else.` : "Nothing to do."}\n\n${S.SITE}/hub/`),
    client && email ? S.sendMail({ to: email, subject: `${x.business} signed with Nu/Gen`, text: `Hi ${x.rep.split(" ")[0]},\n\n${x.business}, the owner you introduced, is now a Nu/Gen client.\n\nYou earn 25% of what Nu/Gen pays Merriton for them. We pay you within 14 days of that money reaching us. Follow it in the Nu/Gen tab:\n${S.SITE}/hub/\n\n${S.FOOT}` }) : null,
  ].filter(Boolean).map((p) => p.catch((e) => console.error("nugen update email failed", e))));
  return { x };
}

const TALKING = new Set(["Call back", "Appointment", "Demo sent", "Won"]);
/** An owner Nu/Gen sends us. Goes to a rep in turn once calls are open. Until then head office rings them. */
export async function receive(st, b) {
  const { r, error } = readOwner(b);
  if (error) return { error };
  const needs = text(b.needs, 40), test = isTest(r.business), now = new Date().toISOString();
  let out = { test };
  if (!test) ({ out } = await C.mutate(st, (leads) => {
    const find = () => leads.find((l) => C.digits(l.phone) === r.phone) || leads.find((l) => l.id === C.slugify(`${r.business} ${r.city}`));
    let l = find();
    if (l?.stage === "Do not contact") return { blocked: true, __skip: true };
    if (l?.intro) return { repeat: true, rep: l.rep, __skip: true };
    const known = !!l && (TALKING.has(l.stage) || !!l.paid || !!l.setup || (l.history || []).some((h) => h.type === "call" && !["No answer", "Left voicemail"].includes(h.outcome)));
    if (!l) { C.upsert(leads, [{ name: r.business, city: r.city, phone: r.phone, trade: r.does, source: "Nu/Gen" }]); l = find(); }
    l.intro = { from: "Nu/Gen", at: now, needs, ...(known ? { known: true } : {}) };
    if (!l.rep && CALLS_OPEN) { // in turn: whoever has had the fewest of these
      const had = (n) => leads.filter((x) => x.intro && x.rep === n).length, next = C.activeReps().map((x) => x.name).sort((a, z) => had(a) - had(z))[0];
      if (next) { l.rep = next; l.assignedAt = now; l.assignedWeek = C.weekKey(); delete l.visit; }
    }
    if (!l.paid) { l.stage = "Call back"; l.nextDate = S.today(); l.nextAction = `Nu/Gen introduced them${needs ? ` (${needs})` : ""}. Call within one business day`; }
    l.ownerName ||= r.contact; l.updated = now;
    l.history.unshift({ at: now, by: "Nu/Gen", type: "note", note: `Introduced by Nu/Gen. ${r.contact} agreed to hear from us.${needs ? ` Needs: ${needs}.` : ""}${r.note ? ` ${r.note}` : ""}` });
    return { known, rep: l.rep };
  }));
  const email = out.rep && CALLS_OPEN && C.reps()[out.rep]?.email;
  const todo = test ? "This is a test. Nothing was added to the CRM." : out.blocked ? "They once asked us not to contact them, so nothing was added. Check with Shay before anyone calls." : out.repeat ? "Nu/Gen already sent us this owner. Nothing changed."
    : `${out.known ? "We were already talking to this owner, so no fee is owed. Tell Shay today.\n" : ""}${CALLS_OPEN && out.rep ? `${out.rep} has the lead.` : "Calls aren't open for reps yet, so head office needs to ring them."} Call within one business day and say Nu/Gen introduced you.`;
  await S.tellOffice(`${test ? "TEST: " : ""}Nu/Gen sent us a lead: ${r.business}, ${r.city}`, `${todo}\n\n${facts(r)}\nNeeds: ${needs || "-"}\n\n${S.SITE}/hub/`);
  if (email && !out.blocked && !out.repeat) await S.sendMail({ to: email, subject: `New lead from Nu/Gen: ${r.business}, ${r.city}`, text: `Hi ${out.rep.split(" ")[0]},\n\nNu/Gen introduced this owner and they're expecting a call from us.\n\n${facts(r)}\nNeeds: ${needs || "-"}\n\nCall within one business day and say Nu/Gen introduced you. The lead is in your home base:\n${S.SITE}/hub/\n\n${S.FOOT}` }).catch((e) => console.error("nugen rep email failed", e));
  return { ok: true };
}
