// Sales & Revenue department: the 15-step pipeline, who may contact whom, one history per customer, and the numbers.
// Head office only. A lead stays in the CRM (crm.mjs); what the department adds sits on it as `sales`, so there is one record per business.
// Blobs store "sales" holds the department's own lists. Claude writes with the admin key, so updates need no deploy.
// The limits live here, not in the agents' instructions: contact rules, cold email allowance, listed prices, and money only from confirmed payments.
import { getStore } from "@netlify/blobs";
import * as C from "./crm.mjs";
import * as M from "./marketing.mjs";
import { sendOne } from "./outbox.mjs";
import { CALLS_OPEN } from "./calls.mjs";

export const store = () => getStore({ name: "sales", consistency: "strong" });
const LISTS = ["agents", "tasks", "approvals", "calls", "coaching", "intel", "handoffs", "targets", "tests", "costs", "payments", "reports"];
const WRITE = new Set(LISTS.filter((k) => !["payments", "calls"].includes(k))); // payments come from Stripe, calls from the phone system
const DAY = 864e5, ymd = (d = new Date()) => new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
const cents = (n) => Math.round(n * 100) / 100, sum = (a, f) => cents(a.reduce((n, x) => n + f(x), 0));

// ---------- the pipeline ----------
export const STEPS = ["Identified", "Researched", "Qualified", "Outreach started", "Contact made", "Interested", "Discovery done", "Appointment or demo booked", "Proposal sent", "Negotiating", "Deal closed", "Invoice sent", "Payment collected", "Onboarding", "Keep and grow"];
/** What an agent may record, and the step it proves. There is no mark for "paid": only Stripe or an owner's "Mark paid" can do that. */
export const MARKS = { contact: 5, interested: 6, discovery: 7, booked: 8, proposal: 9, negotiation: 10, verbal: 10, signed: 11, invoiced: 12, pending: 12, onboarding: 14, live: 15 };
const INTEREST = new Set(["Interested, sent demo", "Showed their site", "Come back", "Has a site, wants Google check"]);
const TALKED = new Set(["Call back later", "Not interested", "Already has a website", "Appointment set", "Sold"]);
export const isPaid = (l) => !!(l.paid || l.setup);
const isTest = (l) => /^test\b/i.test(l.name || "");
const cameToUs = (l) => !!l.mkt || l.source === "website" || (l.demoClaims || 0) > 0;
export const emailed = (l) => (l.history || []).filter((h) => h.type === "email" || /^Emailed\b|follow-?up (email )?sent|emailed follow/i.test(h.note || ""));
/** Which of the 15 steps a lead has reached, from what is on record. 0 means it is out of the pipeline. */
export function stepOf(l) {
  const m = l.sales?.marks || {}, h = l.history || [], b = l.sales?.brief;
  const top = (from, to) => Math.max(0, ...Object.keys(m).map((k) => MARKS[k] || 0).filter((n) => n >= from && n <= to));
  if (isPaid(l)) return l.launch?.liveAt ? 15 : Math.max(13, top(13, 15));
  if (["Lost", "Do not contact"].includes(l.stage)) return 0;
  if (l.stage === "Won") return Math.max(11, top(11, 12));
  let n = b ? (b.qualified ? 3 : 2) : 1;
  if (l.stage === "Contacted" || l.stage === "Demo sent" || l.calls > 0 || l.visit?.n > 0 || emailed(l).length) n = 4;
  if (h.some((x) => TALKED.has(x.outcome)) || l.stage === "Call back") n = Math.max(n, 5);
  if (cameToUs(l) || l.warm || h.some((x) => INTEREST.has(x.outcome))) n = Math.max(n, 6);
  if (l.stage === "Appointment") n = Math.max(n, 8);
  return Math.max(n, top(1, 12));
}
/** How firm the money is. "Collected" needs a payment on record. */
export function moneyState(l) {
  const m = l.sales?.marks || {};
  if (isPaid(l)) return "Collected";
  if (["Lost", "Do not contact"].includes(l.stage)) return "Out";
  for (const [k, t] of [["pending", "Payment pending"], ["invoiced", "Invoiced"], ["signed", "Agreed in writing"], ["verbal", "Said yes"]]) if (m[k]) return t;
  if (l.stage === "Won") return "Said yes";
  const s = stepOf(l);
  return s >= 6 ? "Interested" : s >= 3 ? "Qualified" : "Prospect";
}
export const hasSite = (l) => { const w = String(l.web || "").toLowerCase(); return !!w && !/^none|^no |facebook|instagram|offline|under construction|another compan/.test(w); };
/** The service that fits, at list price. A first guess until an agent writes a brief. */
export function offer(l) {
  const b = l.sales?.brief || {}, site = hasSite(l);
  return { service: b.service || (site ? "Google Setup" : "Website"), worth: Number(b.worth) || (site ? C.SEO.setup : C.PRICES.Standard), monthly: Number(b.monthly) || (site ? C.SEO.price : C.CARE.price) };
}
const ODDS = [0, 0.01, 0.01, 0.02, 0.03, 0.05, 0.15, 0.25, 0.3, 0.4, 0.5, 0.8, 0.9]; // our guesses, until about 20 sales say otherwise
export function priority(l) {
  const s = stepOf(l), b = l.sales?.brief;
  if (!s || isPaid(l) || l.paused) return 0;
  const fit = b?.fit ?? l.value ?? 0, intent = s >= 11 ? 50 : s >= 6 ? 40 : s === 5 ? 22 : l.visit && !l.visit.done ? 18 : s === 4 ? 6 : 0;
  return Math.round(Math.min(100, fit * 0.5 + intent + (l.nextDate && l.nextDate <= ymd() ? 10 : 0)));
}

// ---------- who may contact whom ----------
export const COLD = { max: 3, gapDays: 3, ceiling: 15 }; // cold touches per business, days between them, and the most an owner can allow a day
const CHANNELS = ["email", "call", "ai-call", "message", "visit"];
// 10 new owners a weekday: Austin, Jan 1, 2027. Changing it in Sales > Approvals wins over this.
export const defaults = { coldEmail: 10, aiCallbacks: false };
const touches = (l) => [...emailed(l), ...(l.history || []).filter((h) => ["call", "visit"].includes(h.type) && h.outcome)].sort((a, b) => b.at.localeCompare(a.at));
/** CRTC calling hours, in Alberta time: weekdays 9 to 9:30 PM, weekends 10 to 6. */
export function callHours(now = new Date()) {
  const t = new Date(now.toLocaleString("en-US", { timeZone: "America/Edmonton" })), m = t.getHours() * 60 + t.getMinutes(), end = [0, 6].includes(t.getDay());
  return end ? m >= 600 && m < 1080 : m >= 540 && m < 1290;
}
/** May this agent contact this lead this way now? kind: "cold" (default), "reply" (they wrote to us) or "service" (a customer's own order). */
export function gate(l, { channel = "email", agent = "", kind = "cold", auth = defaults, coldToday = 0 } = {}, now = new Date()) {
  const why = [], hold = l.sales?.hold;
  if (!CHANNELS.includes(channel)) why.push("Unknown channel.");
  if (l.stage === "Do not contact") why.push("They asked us not to contact them.");
  if (hold && hold.agent !== agent && hold.until > now.toISOString()) why.push(`${hold.agent} is already talking to them, until ${ymd(hold.until)}.`);
  if (kind === "service" && !isPaid(l)) why.push("Not a customer yet.");
  if (kind === "reply" && stepOf(l) < 5 && !isPaid(l)) why.push("Nothing on record says they wrote to us. Mark the contact first, with what they said.");
  if (l.rep && kind !== "service") why.push(`This lead belongs to ${l.rep}. Hand it a brief or a task instead.`);
  if (kind === "cold") {
    if (l.paused) why.push("This lead is paused.");
    if (isPaid(l)) why.push("Already a customer.");
    if (l.stage === "Lost") why.push("They said no.");
    if (l.visit && !l.visit.done && channel !== "visit") why.push("Head office is visiting them in person.");
    const t = touches(l), last = t[0];
    if (t.length >= COLD.max) why.push(`Contacted ${t.length} times with no yes. Stop here.`);
    if (last && now - new Date(last.at) < COLD.gapDays * DAY) why.push(`Contacted ${ymd(last.at)}. Wait ${COLD.gapDays} days.`);
    if (channel === "email") {
      if (!auth.coldEmail) why.push("New cold emails aren't switched on. An owner sets the daily number.");
      else if (coldToday >= auth.coldEmail) why.push(`Today's ${auth.coldEmail} cold emails are used.`);
    }
  }
  if (channel === "email" && !l.ownerEmail) why.push("No email address on record.");
  if (channel === "call" && !CALLS_OPEN && kind === "cold") why.push("Sales calls aren't open: Merriton isn't registered yet.");
  if (channel === "ai-call") {
    if (!auth.aiCallbacks) why.push("AI callbacks aren't switched on.");
    if (!l.sales?.aiCallOk || C.digits(l.sales.aiCallOk.phone).length !== 10) why.push("They haven't agreed to a call from an AI on a named number. Canadian rules require that first, businesses included.");
  }
  if (["call", "ai-call"].includes(channel) && !callHours(now)) why.push("Outside calling hours (weekdays 9 AM to 9:30 PM, weekends 10 AM to 6 PM).");
  return { ok: !why.length, why };
}
/** Prices in a message must be ones we list. */
export const LISTED = new Set([0, ...Object.values(C.PRICES), C.CARE.price, C.SEO.setup, C.SEO.price, C.CRM_PLAN.price, C.PRICES.Standard + C.CRM_PLAN.price, C.PRICES.Premium + C.CRM_PLAN.price, 39, 75]);
export function checkWords(text, kind) {
  const bad = [...String(text).matchAll(/\$\s?([\d,]+(?:\.\d+)?)/g)].map((m) => Number(m[1].replace(/,/g, ""))).filter((n) => !LISTED.has(n));
  if (bad.length) return `$${bad[0]} isn't a listed price.`;
  if (/\b\d+\s?% off\b|\bdiscount|\bguarantee/i.test(text)) return "No discounts or guarantees without an owner's OK.";
  if (kind === "cold" && !(/52 Vista Rd/i.test(text) && /587-366-0999/.test(text) && /\bstop\b/i.test(text))) return "A cold email needs our address, phone number and a way to say stop (Canada's anti-spam law).";
  return "";
}

// ---------- one history per customer ----------
const same = (x, l) => {
  const t = `${x.contact || ""} ${x.phone || ""} ${x.email || ""}`, p = C.digits(l.phone), d = t.replace(/\D/g, "");
  return (x.leadId && x.leadId === l.id) || (p.length === 10 && d.includes(p)) || (!!l.ownerEmail && t.toLowerCase().includes(l.ownerEmail.toLowerCase()));
};
export function find(leads, q) {
  if (q.id) return leads.find((l) => l.id === q.id);
  const p = C.digits(q.phone), e = String(q.email || "").trim().toLowerCase();
  return (p.length === 10 && leads.find((l) => C.digits(l.phone) === p)) || (e && leads.find((l) => (l.ownerEmail || "").toLowerCase() === e)) || undefined;
}
const KIND = { call: "Call", visit: "Visit", email: "Email", paid: "Payment", assigned: "Given to a rep", note: "Note", edit: "Updated" };
/** Everything any department knows about one business, newest first. */
export function timeline(l, { inbox = [], calls = [], tasks = [], payments = [] } = {}) {
  const t = (l.history || []).map((h) => ({ at: h.at, dept: h.type === "paid" ? "Money" : /^(website|demo page)$/i.test(h.by) ? "Marketing" : "Sales", what: [h.outcome, h.note].filter(Boolean).join(": ") || KIND[h.type] || "Updated", kind: KIND[h.type] || "Updated", by: h.by }));
  for (const x of inbox) if (same(x, l)) t.push({ at: x.at || x.created, dept: "Marketing", kind: `Message, ${x.channel || "inbox"}`, what: [x.subject, x.text].filter(Boolean).join(": ").slice(0, 600), by: x.from || "" });
  for (const x of calls) if (x.leadId === l.id) t.push({ at: x.at, dept: "Sales", kind: "AI call", what: `${x.outcome}: ${x.summary || "no summary"}`, by: x.agent });
  for (const x of tasks) if (x.leadId === l.id && x.status === "done") t.push({ at: x.updated, dept: "Sales", kind: "Task done", what: x.title, by: x.agent || "" });
  for (const x of payments) if (x.leadId === l.id && x.type !== "paid") t.push({ at: x.at, dept: "Money", kind: "Stripe", what: x.what, by: "Stripe" });
  return t.filter((x) => x.at).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200);
}

// ---------- the numbers ----------
const gross = (l) => (l.paid?.amount || 0) + (l.setup?.amount || 0) + (l.care?.payments || []).reduce((n, p) => n + p.amount, 0);
/** Monthly plans still being paid: last payment within 35 days and not cancelled. */
export function plans(l, now = new Date()) {
  const out = {};
  for (const p of l.care?.payments || []) out[C.planOf(p)] = p;
  return Object.entries(out).filter(([k, p]) => now - new Date(p.at) < 35 * DAY && !(l.sales?.ended?.[k] > p.at)).map(([plan, p]) => ({ plan, amount: p.amount, at: p.at }));
}
export function numbers(all, costs = [], now = new Date()) {
  const leads = all.filter((l) => !isTest(l)), won = leads.filter(isPaid), month = C.monthKey(now), inMonth = (at) => C.monthKey(at) === month;
  const pays = won.flatMap((l) => [l.paid && { l, at: l.paid.at, amount: l.paid.amount, service: l.paid.package, rep: l.paid.rep }, l.setup && { l, at: l.setup.at, amount: l.setup.amount, service: "Google Setup", rep: l.setup.rep }, ...(l.care?.payments || []).map((p) => ({ l, at: p.at, amount: p.amount, service: C.planOf(p), rep: l.care.rep, monthly: true }))].filter(Boolean));
  const group = (f) => Object.entries(pays.reduce((o, p) => { const k = f(p) || "Not recorded"; (o[k] ||= { k, amount: 0, n: 0 }).amount += p.amount; o[k].n++; return o; }, {})).map(([, x]) => ({ ...x, amount: cents(x.amount) })).sort((a, b) => b.amount - a.amount);
  const active = won.flatMap((l) => plans(l, now).map((p) => ({ ...p, id: l.id, name: l.name }))), mrr = sum(active, (p) => p.amount);
  const first = (l) => [l.paid?.at, l.setup?.at].filter(Boolean).sort()[0];
  const cycle = won.map((l) => (new Date(first(l)) - new Date(l.created)) / DAY).filter((d) => d >= 0);
  const steps = leads.map((l) => ({ l, s: stepOf(l) })), at = (n) => steps.filter((x) => x.s >= n || (x.l.stage === "Lost" && n === 4)).length;
  const appts = leads.filter((l) => l.stage === "Appointment" || l.sales?.marks?.booked || (l.history || []).some((h) => h.outcome === "Appointment set")), spend = sum(costs, (c) => Number(c.cad) || 0);
  const open = steps.filter((x) => x.s && x.s < 13), pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
  const owing = leads.filter((l) => !isPaid(l) && ["Said yes", "Agreed in writing", "Invoiced", "Payment pending"].includes(moneyState(l)));
  return {
    collected: sum(pays, (p) => p.amount), month: sum(pays.filter((p) => inMonth(p.at)), (p) => p.amount),
    newRevenue: sum(pays.filter((p) => !p.monthly), (p) => p.amount), newThisMonth: sum(pays.filter((p) => !p.monthly && inMonth(p.at)), (p) => p.amount),
    customers: won.length, customersMonth: won.filter((l) => inMonth(first(l))).length, mrr, arr: cents(mrr * 12), plans: active,
    average: won.length ? cents(sum(won, gross) / won.length) : null, spend, cac: won.length && spend ? cents(spend / won.length) : null, cycle: cycle.length ? Math.round(cycle.reduce((a, b) => a + b, 0) / cycle.length) : null,
    leadToSale: pct(won.length, at(4)), apptToSale: pct(appts.filter(isPaid).length, appts.length), contacted: at(4), appointments: appts.length,
    byService: group((p) => p.service), bySeller: group((p) => p.rep || "House"), bySource: group((p) => p.l.source), byChannel: group((p) => (p.l.mkt ? p.l.mkt.src : "We found them")), byCampaign: group((p) => p.l.mkt?.campaign || "No campaign"),
    steps: STEPS.map((name, i) => ({ n: i + 1, name, count: steps.filter((x) => x.s === i + 1).length, worth: sum(steps.filter((x) => x.s === i + 1 && i < 12), (x) => offer(x.l).worth) })),
    lost: leads.filter((l) => l.stage === "Lost").length, blocked: leads.filter((l) => l.stage === "Do not contact").length,
    active: open.filter((x) => x.s >= 5).length, expected: Math.round(open.reduce((n, x) => n + offer(x.l).worth * (ODDS[x.s] || 0), 0)),
    owing: owing.map((l) => ({ id: l.id, name: l.name, state: moneyState(l), amount: Number(l.sales?.deal) || offer(l).worth, since: l.updated })),
    money: [...leads.reduce((m, l) => m.set(moneyState(l), (m.get(moneyState(l)) || 0) + 1), new Map())].map(([k, n]) => ({ k, n })),
  };
}
const brief1 = (l) => ({ id: l.id, name: l.name, city: l.city, trade: l.trade, stage: l.stage, rep: l.rep, step: stepOf(l), money: moneyState(l), score: priority(l), ...offer(l), nextDate: l.nextDate, nextAction: l.nextAction, visit: l.visit && !l.visit.done ? l.visit.date : "", brief: l.sales?.brief, hold: l.sales?.hold, deal: l.sales?.deal });

// ---------- calls from the phone system ----------
const RESULT = ["Wants a callback", "Booked", "Interested", "Question answered", "Not interested", "Asked us to stop", "Wrong number", "Hung up", "Test", "Other"];
/** One AI call in, from the phone system's webhook or from the daily run reading it. Safe to run twice for one call. */
export async function takeCall(x, now = new Date()) {
  const st = store(), iso = now.toISOString(), id = C.clean(x.id, 80);
  if (!id) return { error: "No call id." };
  const c = { id, at: x.at || iso, secs: Math.max(0, Math.round(Number(x.secs) || 0)), agent: C.clean(x.agent, 60) || "Front desk", direction: x.direction === "outbound" ? "outbound" : "inbound", channel: C.clean(x.channel, 30) || "web",
    phone: C.clean(x.phone, 30), name: C.clean(x.name, 80), business: C.clean(x.business, 120), town: C.clean(x.town, 60), need: C.clean(x.need, 400), when: C.clean(x.when, 120), objection: C.clean(x.objection, 300),
    outcome: RESULT.includes(x.outcome) ? x.outcome : "Other", summary: C.clean(x.summary, 1500), transcript: String(x.transcript || "").slice(0, 24000), leadId: "" };
  if (((await st.get("calls", { type: "json" })) || []).some((y) => y.id === id)) return { ok: true, again: true };
  const real = c.outcome !== "Test" && c.outcome !== "Wrong number", { out } = await C.mutate(getStore({ name: "crm", consistency: "strong" }), (leads) => {
    let l = find(leads, { phone: c.phone });
    const wants = ["Wants a callback", "Booked", "Interested"].includes(c.outcome);
    if (!l && real && wants && c.business && C.digits(c.phone).length === 10) { C.upsert(leads, [{ name: c.business, city: c.town, phone: c.phone, source: "ai call", stage: "Contacted" }]); l = find(leads, { phone: c.phone }); }
    if (!l || !real) return { __skip: true };
    M.tag(l, ` / ai-${c.channel}`, c.at);
    l.ownerName ||= c.name;
    const s = (l.sales ||= {}), m = (s.marks ||= {});
    m.contact ||= c.at;
    if (c.outcome === "Asked us to stop" && !isPaid(l)) { l.stage = "Do not contact"; l.nextDate = ""; l.nextAction = ""; }
    else if (wants && !isPaid(l) && l.stage !== "Do not contact") { m.interested ||= c.at; if (["New", "Contacted", "Lost"].includes(l.stage)) l.stage = "Call back"; l.nextDate = ymd(now); l.nextAction = `Call them back${c.when ? `: ${c.when}` : ""}`.slice(0, 200); }
    l.history.unshift({ at: c.at, by: c.agent, type: "note", note: `AI call, ${c.outcome.toLowerCase()}. ${c.summary}`.slice(0, 1000) }); l.updated = iso;
    return { id: l.id, name: l.name, wants, rep: l.rep };
  });
  c.leadId = out.id || "";
  await M.change(st, "calls", (list) => { if (!list.some((y) => y.id === id)) list.push({ ...c, created: iso }); for (const y of list) if (y.transcript && now - new Date(y.at) > 90 * DAY) y.transcript = ""; return {}; }); // transcripts are kept 90 days
  if (["Wants a callback", "Booked", "Interested"].includes(c.outcome)) await M.put(st, "tasks", [{ id: `call-${id}`, title: `Call back ${c.business || c.name || c.phone || "the caller"}${c.when ? `, ${c.when}` : ""}`, agent: "Closer", who: out.rep || "Austin", due: ymd(now), status: "open", leadId: c.leadId, notes: [c.phone, c.need].filter(Boolean).join(" · ") }], c.agent);
  await M.log(st, [{ agent: c.agent, what: `${c.direction === "inbound" ? "Took" : "Made"} a call (${Math.round(c.secs / 6) / 10} min): ${c.outcome.toLowerCase()}${c.business ? `, ${c.business}` : ""}`, where: "AI calls" }], c.agent);
  return { ok: true, leadId: c.leadId, outcome: c.outcome };
}
/** Something Stripe told us that isn't a plain website sale: a monthly payment, a failed card, a cancellation, a refund. Never throws. */
export async function moneyEvent(x) {
  try { await M.put(store(), "payments", [{ ...x, at: x.at || new Date().toISOString() }], "Stripe"); await M.log(store(), [{ agent: "Revenue", what: x.what, where: "Stripe" }], "Stripe"); return true; }
  catch (e) { console.error("sales payments list failed", e?.message); return false; }
}

// ---------- routes under /hub/api/crm/sales ----------
export async function sales(crm, sub, who, b, method, byKey, query = new URLSearchParams()) {
  const st = store(), now = new Date(), iso = now.toISOString(), by = byKey ? C.clean(b.agent, 40) || "Claude" : who.name;
  const read = async (k, d = []) => (await st.get(k, { type: "json" })) || d, auth = { ...defaults, ...(await read("authority", {})) };
  const coldToday = async () => (await read("cold-" + ymd(now))).length;
  const onLead = (id, fn) => C.mutate(crm, (leads) => { const l = leads.find((x) => x.id === id); if (!l) return { error: "Lead not found.", __skip: true }; const r = fn(l, leads) || {}; if (r.error) return { ...r, __skip: true }; l.updated = iso; return { ok: true, id: l.id, step: stepOf(l), ...r }; }).then((r) => r.out);

  if (method !== "POST") {
    const { leads } = await C.load(crm);
    if (sub === "customer" || sub.startsWith("customer/")) {
      const l = find(leads, sub.startsWith("customer/") ? { id: sub.slice(9) } : { phone: query.get("phone"), email: query.get("email") });
      if (!l) return { error: "No one on record with that." };
      const [inbox, calls, tasks, payments, n] = await Promise.all([M.store().get("inbox", { type: "json" }).then((x) => x || []), read("calls"), read("tasks"), read("payments"), coldToday()]);
      const ctx = { auth, coldToday: n, agent: query.get("agent") || "" };
      return { ...brief1(l), phone: l.phone, ownerName: l.ownerName, ownerEmail: l.ownerEmail, source: l.source, mkt: l.mkt, web: l.web, collected: cents(gross(l)), plans: plans(l, now), marks: l.sales?.marks || {}, aiCallOk: l.sales?.aiCallOk || null,
        timeline: timeline(l, { inbox, calls, tasks, payments }), tasks: tasks.filter((t) => t.leadId === l.id && t.status !== "done"), may: Object.fromEntries(["email", "call", "ai-call"].map((channel) => [channel, gate(l, { ...ctx, channel }, now)])) };
    }
    if (sub) return { error: "Unknown route." };
    const d = Object.fromEntries(await Promise.all(LISTS.map(async (k) => [k, await read(k)]))), real = leads.filter((l) => !isTest(l));
    d.calls = d.calls.slice(-200).reverse(); d.payments = d.payments.slice(-200).reverse();
    return { ...d, activity: (await read("activity")).slice(-250).reverse(), authority: auth, coldToday: await coldToday(), ceiling: COLD.ceiling, callsOpen: CALLS_OPEN, voice: { webhook: !!process.env.ELEVENLABS_WEBHOOK_SECRET, agentId: (await read("voice", {})).agentId || "" }, today: ymd(now),
      numbers: numbers(leads, d.costs, now), leads: real.map(brief1).filter((x) => x.step && x.step < 13).sort((a, z) => z.score - a.score).slice(0, 120),
      customers: real.filter(isPaid).map((l) => ({ ...brief1(l), collected: cents(gross(l)), plans: plans(l, now), liveAt: l.launch?.liveAt || l.sales?.marks?.live || "", health: l.sales?.health || "" })), lost: real.filter((l) => l.stage === "Lost").map((l) => ({ ...brief1(l), why: l.sales?.lostWhy || (l.history || []).find((h) => h.note)?.note || "" })) };
  }

  const rows = (Array.isArray(b.items) ? b.items : []).slice(0, 300);
  if (sub === "log") return rows.length ? M.log(st, rows, by) : { error: "Nothing to log." };
  // Only an owner, logged in as themselves, can approve something or change what the department may do alone.
  if (sub === "decide" || sub === "authority") {
    if (byKey) return { error: "Only Austin can decide this, from their own login." };
    let grant = sub === "authority" ? b : null, item;
    if (sub === "decide") {
      const r = await M.change(st, "approvals", (list) => { const x = list.find((y) => y.id === b.id); if (!x) return { error: "Not found." }; x.ok = { yes: b.yes === true, by: who.name, at: iso, note: C.clean(b.note, 500) }; x.status = x.ok.yes ? "approved" : "declined"; x.updated = iso; return { item: structuredClone(x) }; });
      if (r.error) return r;
      item = r.item; if (item.ok.yes) grant = item.grant || null;
    }
    const next = { ...auth };
    if (grant?.coldEmail !== undefined) next.coldEmail = Math.max(0, Math.min(COLD.ceiling, Math.round(Number(grant.coldEmail)) || 0));
    if (grant?.aiCallbacks !== undefined) next.aiCallbacks = grant.aiCallbacks === true;
    if (grant) await st.setJSON("authority", { ...next, by: who.name, at: iso });
    await M.log(st, [{ agent: who.name, what: item ? `${item.ok.yes ? "Approved" : "Turned down"}: ${item.title}${b.note ? ` (${C.clean(b.note, 300)})` : ""}` : `Set the department's limits: ${next.coldEmail} new owner emails a weekday, AI callbacks ${next.aiCallbacks ? "on" : "off"}` }], who.name);
    return { ok: true, item, authority: next };
  }
  if (sub === "voice") { await st.setJSON("voice", { agentId: C.clean(b.agentId, 80), at: iso }); return { ok: true }; }
  if (sub === "call") return takeCall({ ...b, ...(b.item || {}) }, now);
  if (sub === "brief") {
    if (!rows.length) return { error: "Send items." };
    const { out } = await C.mutate(crm, (leads) => {
      const done = [], missing = [];
      for (const r of rows) {
        const l = leads.find((x) => x.id === r.id);
        if (!l) { missing.push(r.id); continue; }
        const t = (v, n = 400) => C.clean(v, n), list = (v) => (Array.isArray(v) ? v : []).slice(0, 8).map((x) => t(x, 300)).filter(Boolean);
        (l.sales ||= {}).brief = { fit: Math.max(0, Math.min(100, Math.round(Number(r.fit ?? l.value) || 0))), qualified: r.qualified === true, why: t(r.why), problems: list(r.problems), service: t(r.service, 40), worth: Number(r.worth) || 0, monthly: Number(r.monthly) || 0, maker: t(r.maker, 120), opener: t(r.opener), ask: list(r.ask), careful: t(r.careful), sources: list(r.sources).filter((u) => /^https:\/\//.test(u)), by, at: iso };
        l.updated = iso; done.push(l.id);
      }
      return { done: done.length, missing, ...(done.length ? {} : { __skip: true }) };
    });
    return out;
  }
  if (sub === "mark") {
    if (!Object.hasOwn(MARKS, b.mark) && !["lost", "ended", "health", "aiCallOk", "deal"].includes(b.mark)) return { error: "Unknown mark. A payment can't be marked here: it comes from Stripe or an owner." };
    const note = C.clean(b.note, 600);
    return onLead(b.id, (l) => {
      const s = (l.sales ||= {});
      if (["signed", "invoiced", "pending", "verbal", "lost", "aiCallOk", "ended", "deal"].includes(b.mark) && !note) return { error: "Say how we know, in a note." };
      if (["onboarding", "live", "ended", "health"].includes(b.mark) && !isPaid(l)) return { error: "They haven't paid yet." };
      if (b.undo) { if (s.marks) delete s.marks[b.mark]; if (b.mark === "aiCallOk") delete s.aiCallOk; }
      else if (b.mark === "lost") { if (isPaid(l)) return { error: "They're a customer." }; l.stage = "Lost"; l.nextDate = ""; l.nextAction = ""; s.lostWhy = note; }
      else if (b.mark === "ended") (s.ended ||= {})[C.clean(b.plan, 20) || "Care Plus"] = iso;
      else if (b.mark === "health") s.health = C.clean(b.value, 20);
      else if (b.mark === "deal") { const n = Number(b.value); if (!LISTED.has(n) || !n) return { error: "Use a listed price." }; s.deal = n; }
      else if (b.mark === "aiCallOk") { if (C.digits(b.phone).length !== 10) return { error: "Say which number they agreed to." }; s.aiCallOk = { phone: C.clean(b.phone, 30), how: note, at: iso }; }
      else {
        (s.marks ||= {})[b.mark] = iso;
        if (b.mark === "booked" && /^\d{4}-\d{2}-\d{2}$/.test(b.date || "")) { l.stage = "Appointment"; l.nextDate = b.date; l.nextAction = `Appointment${b.time ? ` at ${C.clean(b.time, 8)}` : ""}`; }
        if (["signed", "invoiced"].includes(b.mark) && !isPaid(l)) l.stage = "Won"; // shows under "Waiting on payment" until the money arrives
      }
      l.history.unshift({ at: iso, by, type: "note", note: `${b.undo ? "Removed: " : ""}${({ aiCallOk: "Agreed to an AI callback", ended: `${C.clean(b.plan, 20) || "Care Plus"} ended`, health: `Health: ${C.clean(b.value, 20)}`, deal: `Deal: $${b.value}` })[b.mark] || b.mark[0].toUpperCase() + b.mark.slice(1)}${note ? `. ${note}` : ""}` });
    });
  }
  // Take a lead before contacting it, so two agents never reach out at once.
  if (sub === "claim") {
    const n = await coldToday();
    return onLead(b.id, (l) => { const g = gate(l, { channel: b.channel, kind: b.kind, agent: by, auth, coldToday: n }, now); if (!g.ok) return { error: g.why.join(" ") }; (l.sales ||= {}).hold = { agent: by, channel: C.clean(b.channel, 20) || "email", until: new Date(+now + DAY).toISOString() }; });
  }
  if (sub === "release") return onLead(b.id, (l) => { if (l.sales) delete l.sales.hold; });
  if (sub === "email") {
    if (!byKey) return { error: "Head office tools only." };
    const kind = ["cold", "reply", "service"].includes(b.kind) ? b.kind : "cold", words = checkWords(`${b.subject}\n${b.text}`, kind);
    if (words) return { error: words };
    let spot = null, to = "";
    if (kind === "cold") { spot = await M.change(st, "cold-" + ymd(now), (list) => { if (list.length >= auth.coldEmail) return { error: auth.coldEmail ? `Today's ${auth.coldEmail} cold emails are used.` : "New cold emails aren't switched on. An owner sets the daily number." }; list.push({ id: b.id, at: iso }); return {}; }); if (spot.error) return spot; }
    const back = () => kind === "cold" && M.change(st, "cold-" + ymd(now), (list) => { const i = list.findIndex((x) => x.id === b.id && x.at === iso); if (i >= 0) list.splice(i, 1); return {}; });
    const took = await onLead(b.id, (l) => { const g = gate(l, { channel: "email", kind, agent: by, auth, coldToday: 0 }, now); if (!g.ok) return { error: g.why.join(" ") }; to = l.ownerEmail; (l.sales ||= {}).hold = { agent: by, channel: "email", until: new Date(+now + DAY).toISOString() }; });
    if (took.error) { await back(); return took; }
    const sent = await sendOne({ to, subject: b.subject, text: b.text, asAustin: kind === "cold" && b.asAustin === true }, (await C.load(crm)).leads);
    if (sent.error) { await back(); return sent; }
    await onLead(b.id, (l) => { l.history.unshift({ at: iso, by, type: "email", note: `Emailed "${C.clean(b.subject, 200)}"` }); if (l.stage === "New") l.stage = "Contacted"; if (/^\d{4}-\d{2}-\d{2}$/.test(b.next || "")) { l.nextDate = b.next; l.nextAction = "Follow up by email"; } });
    await M.log(st, [{ agent: by, what: `Emailed ${took.id}: ${C.clean(b.subject, 200)}`, where: "Email" }], by);
    return { ok: true, sent: true, id: b.id };
  }
  if (WRITE.has(sub)) return rows.length ? M.put(st, sub, rows, by) : { error: "Send items." };
  return { error: "Unknown route." };
}
