// Merriton rep CRM: lead storage, value scoring and fair assignment.
// All leads live in one JSON document in Netlify Blobs (store "crm", key "leads"),
// written with an etag check so two saves at once can't overwrite each other.
import crypto from "node:crypto";

export const STAGES = ["New", "Contacted", "Call back", "Appointment", "Demo sent", "Won", "Lost", "Do not contact"];
export const OPEN = new Set(["New", "Contacted", "Call back", "Appointment", "Demo sent"]);
export const WEEKLY_QUOTA = 100;   // new leads each rep gets per week
export const MORE_BATCH = 25;      // extra leads when a rep runs low
export const LOW_WATER = 10;       // "running low" = fewer than this many uncalled leads

// ---------- auth (same cookie as netlify/edge-functions/hub-gate.js) ----------
let REPS = null; // set by loadReps() at the start of each request
let PAUSED = new Set(); // reps who log in but get no leads yet (head office toggles this on the Team tab)
export async function loadPaused(crmStore) {
  try { PAUSED = new Set(((await crmStore.get("paused-reps", { type: "json", consistency: "strong" })) || []).map((n) => n.toLowerCase())); } catch { PAUSED = new Set(); }
  return PAUSED;
}
export const isPaused = (name) => PAUSED.has(String(name).toLowerCase());
/** Everyone who can log in: REP_PINS (env) plus reps added when they sign the agreement (Blobs store "hub-reps"). REP_PINS wins. */
export async function loadReps(repStore) {
  let env = {};
  try { env = JSON.parse(process.env.REP_PINS || "{}"); } catch {}
  const extra = {};
  if (repStore) {
    try {
      const { blobs } = await repStore.list();
      await Promise.all(blobs.map(async ({ key }) => { const v = await repStore.get(key, { type: "json" }); if (v && v.active !== false) extra[key] = v; }));
    } catch (e) { console.error("hub-reps read failed", e); }
  }
  REPS = { ...extra, ...env };
  return REPS;
}
export function reps() {
  if (REPS) return REPS;
  try { return JSON.parse(process.env.REP_PINS || "{}"); } catch { return {}; }
}
export function currentUser(req) {
  const m = (req.headers.get("cookie") || "").match(/(?:^|;\s*)mhub=([^;]+)/);
  const secret = process.env.HUB_SECRET;
  if (!m || !secret) return null;
  const [name64, exp, sig] = m[1].split(".");
  if (!name64 || !exp || !sig || Number(exp) < Date.now() / 1000) return null;
  const good = crypto.createHmac("sha256", secret).update(`${name64}.${exp}`).digest("base64url");
  if (good.length !== sig.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(sig))) return null;
  const name = Buffer.from(name64, "base64url").toString("utf8");
  const r = reps()[name];
  if (!r) return null;
  const admin = isAdmin(name, r);
  return { name, email: r.email || "", admin, rep: !admin || r.rep === true, founder: admin ? "" : founderLevel(name, r) };
}
/** Head office: "admin": true in REP_PINS, or listed in HUB_ADMINS (comma separated names and/or emails). */
export function isAdmin(name, r = reps()[name] || {}) {
  const list = String(process.env.HUB_ADMINS || "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);
  return !!r.admin || list.includes(name.toLowerCase()) || (!!r.email && list.includes(String(r.email).toLowerCase()));
}
/**
 * Founder access: a working rep who also sees every head office tab except Hot Work. They stay a rep everywhere else (leads, commission, bonuses, links).
 * HUB_FOUNDERS is a comma separated list of names or emails. Plain = "view": sees everything, but money, approvals, rep controls and other reps' leads
 * stay with head office. "Name:approve" can also approve posts and emails and set the email limits. "Name:all" can press everything head office can.
 * The edge gate (hub-gate.js) reads the same setting.
 */
export function founderLevel(name, r = reps()[name] || {}) {
  for (const x of String(process.env.HUB_FOUNDERS || "").split(",")) {
    const [who, level] = x.trim().toLowerCase().split(":");
    if (who && (who === name.toLowerCase() || who === String(r.email || "").toLowerCase())) return ["approve", "all"].includes(level) ? level : "view";
  }
  return "";
}
/** Head office routes a founder may use. Anything not listed here is refused, so a new route stays with head office until someone adds it. */
export function founderMay(level, route, method) {
  if (level === "all") return true;
  if (method === "GET") return /^(owner|launch|charts|export|visits|marketing(\/draft(-company)?)?|sales(\/customer(\/.+)?)?)$/.test(route);
  if (/^(assign|demo|visits\/.+|lead\/[a-z0-9-]+\/launch)$/.test(route)) return true;
  return level === "approve" && /^(marketing\/decide|sales\/(decide|authority))$/.test(route);
}
export const emailHash = (e) => crypto.createHash("sha256").update(String(e || "").trim().toLowerCase()).digest("hex");
export function hasAdminKey(req) {
  const k = process.env.CRM_ADMIN_KEY, got = req.headers.get("x-admin-key") || "";
  return !!k && got.length === k.length && crypto.timingSafeEqual(Buffer.from(got), Buffer.from(k));
}
/** Reps who get leads: everyone in REP_PINS except admins (unless an admin also has "rep": true) and inactive ones. */
export function activeReps() {
  return Object.entries(reps()).filter(([n, r]) => (r.rep !== false && !isAdmin(n, r)) || r.rep === true)
    .filter(([n, r]) => r.active !== false && !isPaused(n)).map(([name, r]) => ({ name, quota: Number(r.quota) || WEEKLY_QUOTA }));
}

// ---------- helpers ----------
export const slugify = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "")
  .replace(/&/g, " and ").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
export const digits = (p) => String(p || "").replace(/\D/g, "").slice(-10);
export const clean = (v, n = 500) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f]+/g, " ").trim().slice(0, n);
export function weekKey(d = new Date()) { // ISO week, e.g. 2026-W51, in Alberta time
  const t = new Date(new Date(d).toLocaleString("en-US", { timeZone: "America/Edmonton" }));
  t.setHours(0, 0, 0, 0); t.setDate(t.getDate() + 3 - ((t.getDay() + 6) % 7));
  const w1 = new Date(t.getFullYear(), 0, 4);
  const n = 1 + Math.round(((t - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7);
  return `${t.getFullYear()}-W${String(n).padStart(2, "0")}`;
}

// ---------- value score: how worth calling a lead is (0-100) ----------
// Rough guesses at what one new customer is worth to them, until our own sales say otherwise.
const TRADE_W = { roofing: 30, hvac: 30, plumbing: 25, dental: 25, realestate: 25, electrical: 22, painting: 20, auto: 18, cleaning: 18, moving: 18, detailing: 16, photo: 15, landscaping: 15, beauty: 14, pets: 14, fitness: 14, health: 14, professional: 20 };
export function tradeKey(t) {
  t = String(t || "").toLowerCase();
  if (/dental|dentist|denturist|orthodont/.test(t)) return "dental"; if (/real estate|realtor|realty/.test(t)) return "realestate";
  if (/detailing|car wash/.test(t)) return "detailing"; if (/chimney/.test(t)) return "other"; if (/clean|janitor|maid|carpet/.test(t)) return "cleaning";
  if (/paint/.test(t)) return "painting"; if (/moving|mover|junk/.test(t)) return "moving"; if (/photo|videograph/.test(t)) return "photo";
  if (/\bpets?\b|groom|dog/.test(t)) return "pets"; if (/hair|beauty|salon|barber|nail|lash|esthetic|\bspa\b/.test(t)) return "beauty";
  if (/fitness|gym|personal train|yoga/.test(t)) return "fitness"; if (/health|wellness|massage|physio|chiro|clinic|counsel/.test(t)) return "health";
  if (/account|bookkeep|\blaw\b|lawyer|legal|insurance|mortgage|professional|consult/.test(t)) return "professional";
  if (/roof|exterior/.test(t)) return "roofing"; if (/hvac|furnace|heating & air|\bair\b/.test(t)) return "hvac";
  if (/plumb|gas/.test(t)) return "plumbing"; if (/electric/.test(t)) return "electrical";
  if (/auto|mechanic|\bcars?\b/.test(t)) return "auto"; if (/landscap|lawn|yard|tree/.test(t)) return "landscaping";
  return "other";
}
export function score(l) {
  let s = TRADE_W[tradeKey(l.trade)] ?? 10;
  const rev = Number(l.reviews) || 0, rat = Number(l.rating) || 0;
  s += Math.min(rev, 150) / 150 * 30;
  if (rat) s += Math.max(0, Math.min(15, (rat - 3.5) * 10));
  const web = String(l.web || "").toLowerCase();
  s += !web || /^none/.test(web) ? 15 : /facebook|instagram/.test(web) ? 10 : 5;
  if (l.demo) s += 10;
  return Math.round(Math.min(100, s));
}
export const tier = (v) => (v >= 65 ? "A" : v >= 45 ? "B" : "C");

/**
 * Runs once after the scoring rules change (last: Jan 1, 2027, industries beyond the trades). Saves the old scores under
 * "scores-backup-2027-01-01", then scores every lead again. Changes nothing else, so assignments stay as they are.
 */
let rescored = false;
export async function rescoreOnce(store) {
  if (rescored || await store.get("rescored-2027-01-01")) { rescored = true; return null; }
  const { leads } = await load(store);
  await store.setJSON("scores-backup-2027-01-01", Object.fromEntries(leads.map((l) => [l.id, { value: l.value, tier: l.tier }])), { onlyIfNew: true });
  const { out } = await mutate(store, (all) => {
    const changed = [];
    for (const l of all) { const v = score(l); if (v !== l.value || tier(v) !== l.tier) { changed.push(`${l.name} (${l.trade}): ${l.value} to ${v}${l.rep ? `, stays with ${l.rep}` : ""}`); l.value = v; l.tier = tier(v); } }
    return { total: all.length, changed, ...(changed.length ? {} : { __skip: true }) };
  });
  await store.set("rescored-2027-01-01", new Date().toISOString());
  rescored = true;
  return out;
}

// ---------- storage ----------
export async function load(store) {
  const r = await store.getWithMetadata("leads", { type: "json", consistency: "strong" });
  return { leads: r?.data || [], etag: r?.etag };
}
/** Read-modify-write with retry. fn(leads) mutates and returns a result. */
export async function mutate(store, fn) {
  for (let i = 0; i < 5; i++) {
    const { leads, etag } = await load(store);
    const out = await fn(leads);
    if (out && out.__skip) { delete out.__skip; return { leads, out }; }
    const res = await store.setJSON("leads", leads, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
    if (res?.modified !== false) return { leads, out };
    await new Promise((r) => setTimeout(r, 80 + Math.random() * 200));
  }
  throw new Error("Busy, try again.");
}

// ---------- normalising an incoming lead (import, demo request) ----------
export function normalise(x, now = new Date().toISOString()) {
  const name = clean(x.name || x.business, 120);
  const city = clean(x.city || x.town, 60);
  const l = {
    id: clean(x.id || x.slug, 70) || slugify(`${name} ${city}`),
    name, city, phone: clean(x.phone, 30), trade: clean(x.trade, 40), region: clean(x.region || "AB", 10),
    rating: x.rating === "" || x.rating == null ? null : Number(x.rating) || null,
    reviews: x.reviews === "" || x.reviews == null ? null : Number(x.reviews) || null,
    web: clean(x.web, 120), verified: clean(x.verified, 120), address: clean(x.address, 160),
    demo: clean(x.demo || (x.slug && x.hasDemo !== false ? x.slug : ""), 80).replace(/^https?:\/\/[^/]+\//, "").replace(/\/$/, ""),
    info: clean(x.info || x.notes, 1000), source: clean(x.source || "import", 60),
    stage: STAGES.includes(x.stage) ? x.stage : "New",
    rep: clean(x.rep, 60), assignedAt: x.rep ? now : "", assignedWeek: x.rep ? weekKey(new Date(now)) : "",
    nextAction: clean(x.nextAction, 200), nextDate: clean(x.nextDate, 20),
    ownerName: "", ownerEmail: "", calls: Number(x.calls) || 0, lastCall: clean(x.lastCall, 30),
    paused: !!x.paused, created: now, updated: now, history: [],
  };
  l.value = score(l); l.tier = tier(l.value);
  return l;
}
/** Merge new leads in, skipping duplicates by id or phone. Returns {added, skipped}. */
export function upsert(leads, incoming) {
  const byId = new Map(leads.map((l) => [l.id, l])), byPhone = new Map(leads.filter((l) => digits(l.phone)).map((l) => [digits(l.phone), l]));
  let added = 0, updated = 0; const skipped = [];
  for (const raw of incoming) {
    const l = normalise(raw);
    if (!l.name || !l.phone) { skipped.push(l.name || "(no name)"); continue; }
    const hit = byId.get(l.id) || byPhone.get(digits(l.phone));
    if (hit) { // fill blanks only; never overwrite a rep's work
      for (const k of ["rating", "reviews", "web", "verified", "address", "demo", "trade", "info"]) if (!hit[k] && l[k]) hit[k] = l[k];
      hit.value = score(hit); hit.tier = tier(hit.value); updated++; continue;
    }
    leads.push(l); byId.set(l.id, l); byPhone.set(digits(l.phone), l); added++;
  }
  return { added, updated, skipped };
}

// ---------- assignment ----------
const assignable = (l) => !l.rep && l.stage === "New" && !l.paused && !l.visit; // visits belong to head office
/**
 * Fair weekly assignment. Each rep is topped up to their weekly quota of new leads.
 * Leads go out best-value first in a snake draft (A,B,C,C,B,A,...) so every rep gets
 * the same count and a similar mix of value.
 * extra: {repName: n} hands a rep n leads beyond their quota (the "send more" button).
 */
export function assign(leads, repsList, { now = new Date(), extra = {} } = {}) {
  const wk = weekKey(now), iso = now.toISOString();
  const need = new Map();
  for (const r of repsList) {
    const got = leads.filter((l) => l.rep === r.name && l.assignedWeek === wk && !["own demo", "rep"].includes(l.source)).length;
    const n = Math.max(0, r.quota - got) + (extra[r.name] || 0);
    if (n > 0) need.set(r.name, n);
  }
  const pool = leads.filter(assignable).sort((a, b) => b.value - a.value);
  // the rep who needs the most picks first; then snake order (A,B,C, C,B,A, ...)
  const order = [...need.keys()].sort((a, b) => need.get(b) - need.get(a));
  const given = Object.fromEntries(order.map((n) => [n, 0]));
  let round = 0, p = 0;
  while (p < pool.length) {
    const seq = order.filter((n) => need.get(n) > 0);
    if (!seq.length) break;
    if (round++ % 2) seq.reverse();
    for (const who of seq) {
      if (p >= pool.length) break;
      const l = pool[p++];
      l.rep = who; l.assignedAt = iso; l.assignedWeek = wk; l.updated = iso;
      l.history.unshift({ at: iso, by: "system", type: "assigned", note: `Assigned to ${who}` });
      need.set(who, need.get(who) - 1); given[who]++;
    }
  }
  return given;
}

// ---------- logging a call / editing a lead ----------
const OUTCOME_STAGE = {
  "Sold": "Won", "Appointment set": "Appointment", "Interested, sent demo": "Demo sent", "Call back later": "Call back",
  "No answer": "Contacted", "Left voicemail": "Contacted", "Not interested": "Lost", "Already has a website": "Lost", "Has a site, wants Google check": "Contacted",
  "Do not contact": "Do not contact", "Other": null,
};
const clock = (t) => { const m = t.match(/^(\d{1,2}):(\d{2})/); return m ? `${m[1] % 12 || 12}:${m[2]} ${m[1] < 12 ? "AM" : "PM"}` : t; };
export function logCall(l, who, b, now = new Date()) {
  const iso = now.toISOString(), outcome = clean(b.outcome, 40);
  l.calls = (l.calls || 0) + 1; l.lastCall = iso;
  const st = OUTCOME_STAGE[outcome];
  if (st) l.stage = st; else if (l.stage === "New") l.stage = "Contacted";
  if (b.ownerName) l.ownerName = clean(b.ownerName, 80);
  if (b.ownerEmail) l.ownerEmail = clean(b.ownerEmail, 120);
  if (outcome === "Appointment set" && b.apptDate) { l.nextDate = clean(b.apptDate, 10); l.nextAction = `Appointment${b.apptTime ? " at " + clock(clean(b.apptTime, 8)) : ""}`; }
  else if (outcome === "Call back later" && b.callbackDate) { l.nextDate = clean(b.callbackDate, 10); l.nextAction = "Call back"; }
  else if (outcome === "Has a site, wants Google check") { l.nextDate = addDays(now, 3); l.nextAction = "Follow up on the free Google check"; }
  else if (outcome === "Interested, sent demo") { l.nextDate = addDays(now, 2); l.nextAction = "Follow up on the demo"; }
  else if (["Won", "Lost", "Do not contact"].includes(l.stage)) { l.nextDate = ""; l.nextAction = ""; }
  else if (l.stage === "Contacted" && !l.nextDate) { l.nextDate = addDays(now, 1); l.nextAction = "Try again"; }
  if (!l.rep && !who.admin) { l.rep = who.name; l.assignedAt = iso; l.assignedWeek = weekKey(now); }
  const extra = outcome === "Sold" ? ` (${clean(b.package, 30)}; ${clean(b.paid, 40)})` : "";
  l.history.unshift({ at: iso, by: who.name, type: "call", outcome, note: clean(b.notes, 1000) + extra });
  l.updated = iso;
}
export function editLead(l, who, b, now = new Date()) {
  const iso = now.toISOString(), changes = [];
  if (b.stage && STAGES.includes(b.stage) && b.stage !== l.stage) { changes.push(`Stage: ${l.stage} → ${b.stage}`); l.stage = b.stage; }
  for (const [k, n] of [["nextDate", 10], ["nextAction", 200], ["ownerName", 80], ["ownerEmail", 120]]) {
    if (b[k] !== undefined && clean(b[k], n) !== (l[k] || "")) { l[k] = clean(b[k], n); changes.push(k === "nextDate" ? `Follow-up: ${l[k] || "none"}` : k === "nextAction" ? `Next: ${l[k] || "none"}` : `${k === "ownerName" ? "Owner" : "Email"}: ${l[k]}`); }
  }
  if (who.admin && b.rep !== undefined && b.rep !== l.rep) {
    changes.push(`Rep: ${l.rep || "none"} → ${b.rep || "none"}`); l.rep = clean(b.rep, 60);
    if (l.rep) delete l.visit; // handed to a rep, so it leaves head office's visits
    l.assignedAt = l.rep ? iso : ""; l.assignedWeek = l.rep ? weekKey(now) : "";
  }
  const note = clean(b.note, 1000);
  if (note || changes.length) l.history.unshift({ at: iso, by: who.name, type: note ? "note" : "edit", note: [note, ...changes].filter(Boolean).join(" · ") });
  l.updated = iso;
}
export function addDays(d, n) { const t = new Date(new Date(d).toLocaleString("en-US", { timeZone: "America/Edmonton" })); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); }

/** What a rep sees: their own leads (admins see everything), with history trimmed. */
export function view(leads, who) {
  const mine = who.admin ? leads : leads.filter((l) => l.rep === who.name);
  return mine.map((l) => { const v = { ...l, history: (l.history || []).slice(0, 30) }; return who.admin ? v : forRep(v); });
}
export function teamStats(leads, repsList, now = new Date()) {
  const wk = weekKey(now);
  return repsList.map((r) => {
    const m = leads.filter((l) => l.rep === r.name);
    const by = (s) => m.filter((l) => l.stage === s).length;
    return { rep: r.name, quota: r.quota, thisWeek: m.filter((l) => l.assignedWeek === wk && !["own demo", "rep"].includes(l.source)).length, total: m.length,
      uncalled: by("New"), open: m.filter((l) => OPEN.has(l.stage)).length, appointments: by("Appointment"), won: by("Won"),
      calls: m.reduce((a, l) => a + (l.calls || 0), 0), value: Math.round(m.filter((l) => l.stage === "New").reduce((a, l) => a + l.value, 0) / Math.max(1, by("New"))) };
  });
}

// ---------- money: payments received, commission, spiffs (head office only) ----------
export const COMMISSION = 0.25;
export const PRICES = { Standard: 900, Premium: 1200, "Website + CRM": 900, Everything: 1200 }; // one time. The two with a CRM also pay CRM_PLAN every month from launch
/** The CRM plan: what Website + CRM and Everything pay each month. Covers the CRM, hosting, the domain and everything in Care Plus. */
export const CRM_PLAN = { name: "CRM plan", price: 99 };
export const PLANS = ["Care Plus", "Local SEO", CRM_PLAN.name];
/** Care Plus: monthly plan. Reps earn commission on a client's first CARE_MONTHS payments only. */
export const CARE = { price: 79, months: 12 };
/** Google Setup (one time) and Local SEO (monthly). Local SEO payments live beside Care Plus ones, with their own 12-payment commission count. */
export const SEO = { setup: 450, price: 299 };
export const planOf = (p) => p.plan || "Care Plus";
export const careFee = (amt) => Math.round((amt * 0.036 + 0.3) * 100) / 100; // card fee plus 0.7% Stripe Billing
export const stripeFee = (amt) => Math.round((amt * 0.029 + 0.3) * 100) / 100;
export const DEFAULT_SPIFFS = { enabled: false, period: "month", tiers: [{ closes: 10, bonus: 200 }, { closes: 20, bonus: 300 }, { closes: 30, bonus: 400 }] };
export function monthKey(d = new Date()) { return new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Edmonton" }).slice(0, 7); }
/** Spiff earned for a number of paid closes in one month: every tier reached pays its bonus once. */
export function spiffFor(closes, tiers) {
  const t = [...tiers].sort((a, b) => a.closes - b.closes);
  const hit = t.filter((x) => closes >= x.closes), next = t.find((x) => closes < x.closes);
  return { earned: hit.reduce((a, x) => a + x.bonus, 0), tiersHit: hit.length, next: next ? { ...next, toGo: next.closes - closes } : null };
}
/**
 * Launch offer (Austin, Dec 31, 2026): the first three Standard buyers get six months of free small edits, up to two a month,
 * counted from the day their site goes live, and we may show their site as our example. The price stays $900.
 * Kept on the lead as launch: { n, at, liveAt, edits: [{at, by, note}] }. TEST leads never take a spot.
 */
export const LAUNCH = { spots: 3, months: 6, perMonth: 2 };
export function launchStatus(leads) {
  const clients = leads.filter((l) => l.launch).map((l) => ({ id: l.id, name: l.name, city: l.city, ...l.launch, ...launchUse(l.launch) })).sort((a, b) => a.n - b.n);
  return { spots: LAUNCH.spots, used: clients.length, left: Math.max(0, LAUNCH.spots - clients.length), clients };
}
const ymd = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
export function launchUse(x, now = new Date()) {
  let endsAt = "";
  if (x.liveAt) { const d = new Date(`${x.liveAt}T12:00:00Z`), day = d.getUTCDate(); d.setUTCMonth(d.getUTCMonth() + LAUNCH.months); if (d.getUTCDate() !== day) d.setUTCDate(0); endsAt = d.toISOString().slice(0, 10); }
  const month = monthKey(now), used = (x.edits || []).filter((e) => monthKey(e.at) === month).length, ended = !!endsAt && ymd(now) >= endsAt;
  return { endsAt, ended, usedThisMonth: used, leftThisMonth: ended ? 0 : Math.max(0, LAUNCH.perMonth - used) };
}
function giveLaunchSpot(l, leads, iso) {
  if (l.launch || l.paid?.package !== "Standard" || /^test\b/i.test(l.name)) return;
  const taken = new Set(leads.filter((x) => x.launch).map((x) => x.launch.n)), n = [1, 2, 3].slice(0, LAUNCH.spots).find((i) => !taken.has(i));
  if (!n) return;
  l.launch = { n, at: iso, liveAt: "", edits: [] };
  l.history.unshift({ at: iso, by: "system", type: "edit", note: `Launch customer ${n} of ${LAUNCH.spots}: six months of free small edits` });
}
/** Head office: set the day the site went live, log a free edit, or undo the last one. */
export function editLaunch(l, who, b, now = new Date()) {
  if (!l.launch) throw new Error("This client doesn't have the launch offer.");
  const iso = now.toISOString(), x = l.launch;
  let note;
  if (b.liveAt) { if (!/^\d{4}-\d{2}-\d{2}$/.test(b.liveAt)) throw new Error("Pick the date their site went live."); x.liveAt = b.liveAt; note = `Site live ${b.liveAt}: free edits run to ${launchUse(x, now).endsAt}`; }
  else if (b.undo) { if (!x.edits.length) throw new Error("No edits to remove."); x.edits.pop(); note = "Last free edit removed"; }
  else {
    const u = launchUse(x, now);
    if (u.ended) throw new Error(`Their free edits ended ${u.endsAt}.`);
    if (!u.leftThisMonth) throw new Error("Both free edits for this month are used.");
    const what = clean(b.note, 300); if (!what) throw new Error("Say what was changed.");
    x.edits.push({ at: iso, by: who.name, note: what }); note = `Free edit done: ${what}`;
  }
  l.history.unshift({ at: iso, by: who.name, type: "edit", note }); l.updated = iso;
}
/** Mark a Won lead as paid (or undo). Only head office calls this. Pass all leads so the launch offer can be counted. */
export function markPaid(l, who, b, now = new Date(), leads = []) {
  const iso = now.toISOString();
  if (b.undo && l.care && !l.setup) throw new Error("Remove the monthly payments first.");
  if (b.undo) { if (l.paid) l.history.unshift({ at: iso, by: who.name, type: "edit", note: "Payment mark removed" }); delete l.paid; delete l.launch; l.updated = iso; return; }
  const amount = Math.round(Number(b.amount) * 100) / 100;
  if (!(amount > 0 && amount < 100000)) throw new Error("Enter the amount received.");
  const at = /^\d{4}-\d{2}-\d{2}$/.test(b.date || "") ? `${b.date}T12:00:00.000Z` : iso;
  l.paid = { amount, at, by: who.name, package: clean(b.package, 30) || (Object.keys(PRICES).find((k) => PRICES[k] === amount) || (amount >= 1200 ? "Premium" : "Standard")), rep: l.rep || "" };
  if (l.stage !== "Won") l.stage = "Won";
  l.nextDate = ""; l.nextAction = "";
  l.history.unshift({ at: iso, by: who.name, type: "paid", note: `Payment received: $${amount.toLocaleString("en-CA")}` });
  if (leads.length) giveLaunchSpot(l, leads, iso);
  l.updated = iso;
}
/** Record one monthly payment (any of PLANS) on a paid client (or undo the last one). Only head office calls this. */
export function markCare(l, who, b, now = new Date()) {
  const iso = now.toISOString(), list = l.care ? l.care.payments : [];
  if (b.undo) {
    if (!list.length) throw new Error("No monthly payments to remove.");
    list.pop(); if (!list.length) delete l.care;
    l.history.unshift({ at: iso, by: who.name, type: "edit", note: "Last monthly payment removed" }); l.updated = iso; return;
  }
  if (!l.paid && !l.setup) throw new Error("Mark the website or Google Setup payment first.");
  const amount = Math.round(Number(b.amount) * 100) / 100;
  if (!(amount > 0 && amount < 10000)) throw new Error("Enter the amount received, before GST.");
  const at = /^\d{4}-\d{2}-\d{2}$/.test(b.date || "") ? `${b.date}T12:00:00.000Z` : iso;
  const plan = PLANS.includes(b.plan) ? b.plan : "Care Plus";
  if (list.some((p) => planOf(p) === plan && p.at.slice(0, 10) === at.slice(0, 10))) throw new Error("A monthly payment is already recorded for that date.");
  if (!l.care) l.care = { rep: (l.paid || l.setup).rep || l.rep || "", payments: list };
  list.push({ at, amount, by: who.name, ...(plan !== "Care Plus" ? { plan } : {}) });
  list.sort((x, y) => x.at.localeCompare(y.at));
  l.history.unshift({ at: iso, by: who.name, type: "paid", note: `${plan} payment ${list.filter((p) => planOf(p) === plan).length} received` });
  l.updated = iso;
}
/** Record the one-time Google Setup payment (or undo it). It does not count toward bonuses. */
export function markSetup(l, who, b, now = new Date()) {
  const iso = now.toISOString();
  if (b.undo) {
    if (l.care && !l.paid) throw new Error("Remove the monthly payments first.");
    if (l.setup) l.history.unshift({ at: iso, by: who.name, type: "edit", note: "Google Setup payment removed" }); delete l.setup; l.updated = iso; return;
  }
  if (l.setup) throw new Error("Google Setup is already marked paid.");
  const amount = Math.round(Number(b.amount) * 100) / 100;
  if (!(amount > 0 && amount < 10000)) throw new Error("Enter the amount received, before GST.");
  const at = /^\d{4}-\d{2}-\d{2}$/.test(b.date || "") ? `${b.date}T12:00:00.000Z` : iso;
  l.setup = { amount, at, by: who.name, rep: l.rep || l.paid?.rep || "" };
  l.stage = "Won"; l.nextDate = ""; l.nextAction = "";
  l.history.unshift({ at: iso, by: who.name, type: "paid", note: "Google Setup payment received" });
  l.updated = iso;
}
/** Every monthly payment (any of PLANS), with the commission owed on it. */
export function carePayments(leads) {
  return leads.filter((l) => l.care).flatMap((l) => {
    const rep = l.care.rep || "House";
    const seen = {};
    return l.care.payments.map((p) => { const plan = planOf(p), n = (seen[plan] = (seen[plan] || 0) + 1); return { id: l.id, name: l.name, rep, at: p.at, amount: p.amount, plan, n,
      commission: rep !== "House" && n <= CARE.months ? Math.round(p.amount * COMMISSION * 100) / 100 : 0 }; });
  });
}
/** What reps may see of a lead: no money amounts, nothing about head office's in-person visits. */
export function forRep(l) {
  const { paid, care, setup, launch, visit, sales, subs, ...rest } = l;
  return { ...rest, ...(sales?.brief ? { sales: { brief: sales.brief } } : {}), history: (l.history || []).filter((h) => h.type !== "visit"), paidAt: paid ? paid.at : setup ? setup.at : "" };
}
/** Paid closes per rep for a month (credited to the rep on the lead when payment was marked). */
export function paidCloses(leads, month = monthKey()) {
  const out = {};
  for (const l of leads) if (l.paid && monthKey(l.paid.at) === month) { const r = l.paid.rep || l.rep || "House"; out[r] = (out[r] || 0) + 1; }
  return out;
}
export function ownerReport(leads, repNames, spiffs, now = new Date()) {
  const paid = leads.filter((l) => l.paid).map((l) => ({ id: l.id, name: l.name, city: l.city, rep: l.paid.rep || l.rep || "House", amount: l.paid.amount, at: l.paid.at, package: l.paid.package }))
    .concat(leads.filter((l) => l.setup).map((l) => ({ id: l.id, name: l.name, city: l.city, rep: l.setup.rep || l.rep || "House", amount: l.setup.amount, at: l.setup.at, package: "Google Setup" })))
    .sort((a, b) => b.at.localeCompare(a.at));
  const sum = (a) => Math.round(a.reduce((s, x) => s + x.amount, 0) * 100) / 100;
  const thisMonth = monthKey(now), care = carePayments(leads);
  const cents = (n) => Math.round(n * 100) / 100, careSum = (a, k) => cents(a.reduce((s, x) => s + x[k], 0));
  const careFees = (a) => cents(a.reduce((s, x) => s + careFee(x.amount), 0));
  // last 6 months
  const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(now); d.setUTCDate(15); d.setUTCMonth(d.getUTCMonth() - i); months.push(monthKey(d)); }
  const monthly = months.map((m) => {
    const p = paid.filter((x) => monthKey(x.at) === m), c = care.filter((x) => monthKey(x.at) === m), gross = cents(sum(p) + sum(c));
    const comm = cents(careSum(c, "commission") + p.filter((x) => x.rep !== "House").reduce((s, x) => s + x.amount * COMMISSION, 0));
    const fees = cents(careFees(c) + p.reduce((s, x) => s + stripeFee(x.amount), 0));
    const per = {}; for (const x of p) if (x.rep !== "House" && x.package !== "Google Setup") per[x.rep] = (per[x.rep] || 0) + 1;
    const spiff = Object.values(per).reduce((s, n) => s + spiffFor(n, spiffs.tiers).earned, 0);
    return { month: m, sales: p.length, gross, care: sum(c), commission: comm, fees, spiffs: spiff, net: Math.round((gross - comm - fees - spiff) * 100) / 100 };
  });
  const all = { sales: paid.length, gross: cents(sum(paid) + sum(care)), care: sum(care) };
  all.commission = cents(careSum(care, "commission") + paid.filter((x) => x.rep !== "House").reduce((s, x) => s + x.amount * COMMISSION, 0));
  all.fees = cents(careFees(care) + paid.reduce((s, x) => s + stripeFee(x.amount), 0));
  // rep performance
  const wk = weekKey(now), weekAgo = now.getTime() - 7 * 864e5;
  const pcm = paidCloses(leads, thisMonth);
  const reps = repNames.map((name) => {
    const m = leads.filter((l) => l.rep === name);
    const calls = m.flatMap((l) => (l.history || []).filter((h) => h.type === "call" && h.by === name));
    const reached = m.filter((l) => l.stage !== "New").length;
    const won = m.filter((l) => l.stage === "Won").length;
    const mine = paid.filter((x) => x.rep === name), mineCare = care.filter((x) => x.rep === name);
    const sp = spiffFor(pcm[name] || 0, spiffs.tiers);
    return { rep: name, leads: m.length, uncalled: m.filter((l) => l.stage === "New").length, calls: calls.length,
      callsWeek: calls.filter((h) => new Date(h.at).getTime() > weekAgo).length,
      appointments: calls.filter((h) => h.outcome === "Appointment set").length, won, reached,
      closeRate: reached ? Math.round((won / reached) * 1000) / 10 : 0,
      paidCloses: mine.length, revenue: cents(sum(mine) + sum(mineCare)), commission: cents(sum(mine) * COMMISSION + careSum(mineCare, "commission")),
      paidThisMonth: pcm[name] || 0, spiffThisMonth: sp.earned, nextSpiff: sp.next };
  }).sort((a, b) => b.revenue - a.revenue || b.won - a.won || b.appointments - a.appointments || b.calls - a.calls);
  const awaiting = leads.filter((l) => l.stage === "Won" && !l.paid && !l.setup).map((l) => ({ id: l.id, name: l.name, rep: l.rep }));
  return { thisMonth, monthly, all, paid: paid.slice(0, 100), reps, awaiting, spiffs, wk, launch: launchStatus(leads) };
}
