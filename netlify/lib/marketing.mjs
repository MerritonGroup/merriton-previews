// Marketing department: what the Marketing and Social tabs show, and where the department's agents write. Head office only.
// Everything lives in the Blobs store "marketing", one list per key. Claude writes with the admin key, so updates need no deploy.
// Safeguards kept here, not in the agents' instructions: the activity log only grows, inbox messages are never deleted,
// and an item that needs the owners' OK can only be approved by a logged-in owner, never by the key.
import { getStore } from "@netlify/blobs";
import * as C from "./crm.mjs";

const CAP = { agents: 30, platforms: 40, ideas: 400, calendar: 600, campaigns: 100, inbox: 1500, reports: 400, metrics: 3000, posts: 800, competitors: 100, activity: 3000 };
const LISTS = Object.keys(CAP);
const MORE = { tasks: 3000, approvals: 500, calls: 3000, coaching: 300, intel: 500, handoffs: 1000, targets: 60, tests: 200, costs: 1000, payments: 3000 }; // the sales store uses the same rules (sales.mjs)
const KEEP = new Set(["inbox", "activity", "approvals", "calls", "payments", "costs", "handoffs"]); // never drop old rows to make room
export const INBOX = ["lead", "client", "partner", "sales rep", "vendor", "recruitment", "general", "spam", "urgent"];
export const store = () => getStore({ name: "marketing", consistency: "strong" });
const DRAFTS = ["draft", "draft-company"];
const day = (d = new Date()) => new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const tidy = (v, depth = 0) => {
  if (typeof v === "string") return C.clean(v, 6000);
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (v === null || typeof v === "boolean") return v;
  if (depth > 3) return null;
  if (Array.isArray(v)) return v.slice(0, 120).map((x) => tidy(x, depth + 1));
  if (typeof v === "object") return Object.fromEntries(Object.entries(v).slice(0, 60).map(([k, x]) => [C.clean(k, 40), tidy(x, depth + 1)]));
  return null;
};

export async function change(st, key, fn, empty = []) {
  for (let i = 0; i < 6; i++) {
    const r = await st.getWithMetadata(key, { type: "json", consistency: "strong" });
    const data = r?.data || structuredClone(empty), out = await fn(data);
    if (out?.error) return out;
    const res = await st.setJSON(key, data, r?.etag ? { onlyIfMatch: r.etag } : { onlyIfNew: true });
    if (res?.modified !== false) return out;
    await new Promise((d) => setTimeout(d, 60 + Math.random() * 180));
  }
  throw new Error("Busy, try again.");
}

/** Add or update rows by id. Only `decide` may write `ok`, and a row waiting for an OK can't be moved on without one. */
function merge(list, rows, name, by) {
  const now = new Date().toISOString(), ids = [], refused = [];
  for (const raw of rows) {
    const x = tidy(raw), hit = list.find((y) => x.id && y.id === x.id);
    delete x.ok;
    // The OK covers what the owner saw: change the words or who it goes to, and it needs a new one.
    if (hit?.ok && ["title", "text", "caption", "draft", "to", "budget", "link", "grant"].some((k) => k in x && JSON.stringify(x[k]) !== JSON.stringify(hit[k]))) { delete hit.ok; hit.status = "needs ok"; }
    if (hit?.needsOk && !hit.ok?.yes) { delete x.needsOk; if (["approved", "scheduled", "published", "sent", "active"].includes(x.status)) { refused.push(hit.id); delete x.status; } }
    if (!hit && x.needsOk) x.status = "needs ok";
    if (name === "inbox" && x.category && !INBOX.includes(x.category)) x.category = "general";
    if (hit) Object.assign(hit, x, { updated: now });
    else { const row = { ...x, id: x.id || uid(), created: now, updated: now, by: x.by || by }; list.push(row); ids.push(row.id); continue; }
    ids.push(hit.id);
  }
  const cap = CAP[name] ?? MORE[name];
  if (list.length > cap) { if (KEEP.has(name)) return { error: `The ${name} list is full. Move old rows to project files first.` }; list.splice(0, list.length - cap); }
  return { ids, refused };
}
export const put = (st, name, rows, by) => change(st, name, (list) => merge(list, rows, name, by));
export const log = (st, rows, by) => change(st, "activity", (list) => {
  for (const r of rows) list.push({ id: uid(), at: new Date().toISOString(), agent: C.clean(r.agent || by, 40), what: C.clean(r.what, 600), where: C.clean(r.where, 60), link: C.clean(r.link, 300), by: C.clean(by, 60) });
  if (list.length > CAP.activity) return { error: "The activity log is full. Move old rows to project files first." };
  return { ok: true };
});

/** A form on the website came in: put it in the marketing inbox with where it came from. Never throws: true if it was saved. */
export async function inquiry(r) {
  try {
    const st = store();
    await put(st, "inbox", [{ category: "lead", channel: "Website", from: r.name, business: r.business, contact: [r.phone, r.email].filter(Boolean).join(" · "), subject: r.subject, text: r.text, status: "new", priority: "high", leadId: r.leadId || "", source: where(r.from), at: r.at }], "Website");
    return true;
  } catch (e) { console.error("marketing inbox failed", e?.message); return false; }
}
/** "plumber-websites / instagram" -> { page, src } */
export function where(from) {
  const [page, src] = String(from || "").split(" / ").map((x) => C.clean(x, 40).toLowerCase());
  return { page: page || "", src: src || "direct" };
}
/** First touch wins: a lead keeps the source that first brought them to us. */
export function tag(l, from, at = new Date().toISOString()) { if (!l.mkt) l.mkt = { ...where(from), at }; return l.mkt; }

const money = (l) => (l.paid?.amount || 0) + (l.setup?.amount || 0) + (l.care?.payments || []).reduce((n, p) => n + (p.amount || 0), 0);
export function funnel(leads) {
  const by = {};
  for (const l of leads) {
    if (!l.mkt) continue;
    const k = l.mkt.src || "direct", x = by[k] ||= { src: k, leads: 0, open: 0, won: 0, revenue: 0, campaigns: {} };
    x.leads++; if (C.OPEN.has(l.stage)) x.open++; if (l.stage === "Won") x.won++; x.revenue += money(l);
    if (l.mkt.campaign) x.campaigns[l.mkt.campaign] = (x.campaigns[l.mkt.campaign] || 0) + 1;
  }
  return Object.values(by).sort((a, b) => b.revenue - a.revenue || b.leads - a.leads);
}

/** One page view. Totals only: no cookies, no addresses, nothing about the person. */
export async function hit(path, src, isNew, now = new Date()) {
  const d = day(now);
  return change(store(), "hits-" + d.slice(0, 7), (m) => {
    const t = m[d] ||= { visits: 0, views: 0, pages: {}, src: {} };
    t.views++; if (isNew) t.visits++;
    if (t.pages[path] || Object.keys(t.pages).length < 150) t.pages[path] = (t.pages[path] || 0) + 1;
    if (isNew && (t.src[src] || Object.keys(t.src).length < 80)) t.src[src] = (t.src[src] || 0) + 1;
    return {};
  }, {});
}
async function hits(st) {
  const months = [29, 15, 0].map((k) => day(new Date(Date.now() - k * 864e5)).slice(0, 7)); // 30 days can touch three months, around February
  const all = Object.assign({}, ...(await Promise.all([...new Set(months)].map((k) => st.get("hits-" + k, { type: "json" })))).filter(Boolean));
  const from = day(new Date(Date.now() - 29 * 864e5));
  return Object.entries(all).filter(([d]) => d >= from).sort().map(([date, x]) => ({ date, ...x }));
}

export async function marketing(crm, sub, who, b, method, byKey) {
  const st = store(), austin = !byKey && (/^austin\b/i.test(who.name) || !!who.founder);
  // Private plan cards in the Marketing tab (DRAFTS), for Austin's login and founder access (HUB_FOUNDERS) only. The words live in storage because this repo is public.
  // The department's agents don't get it with the other lists, so it can't end up in a post by accident.
  if (DRAFTS.includes(sub)) {
    if (!byKey && !austin) return { error: "Not found." };
    if (method !== "POST") return { draft: (await st.get(sub, { type: "json", consistency: "strong" })) || null };
    if (!b.draft || typeof b.draft !== "object" || Array.isArray(b.draft)) return { error: "Send a draft." };
    await st.setJSON(sub, { ...tidy({ ...b.draft, sections: null }), sections: (Array.isArray(b.draft.sections) ? b.draft.sections : []).slice(0, 20).map((s) => tidy(s)), updated: new Date().toISOString() });
    return { ok: true };
  }
  if (method !== "POST") {
    const d = Object.fromEntries(await Promise.all(LISTS.map(async (k) => [k, (await st.get(k, { type: "json" })) || []])));
    d.activity = d.activity.slice(-250).reverse();
    const { leads } = await C.load(crm);
    return { ...d, ...(austin ? { drafts: (await Promise.all(DRAFTS.map((k) => st.get(k, { type: "json" })))).filter(Boolean) } : {}), hits: await hits(st), funnel: funnel(leads), today: day() };
  }
  const by = byKey ? C.clean(b.agent, 40) || "Claude" : who.name, rows = (Array.isArray(b.items) ? b.items : []).slice(0, 300);
  if (sub === "log") return rows.length ? log(st, rows, by) : { error: "Nothing to log." };
  if (sub === "decide") {
    if (byKey) return { error: "Only Austin can approve this, from their own login." };
    if (!["calendar", "campaigns", "inbox", "ideas"].includes(b.list)) return { error: "Unknown list." };
    const yes = b.yes === true;
    const out = await change(st, b.list, (list) => {
      const x = list.find((y) => y.id === b.id);
      if (!x) return { error: "Not found." };
      x.ok = { yes, by: who.name, at: new Date().toISOString(), note: C.clean(b.note, 500) };
      x.status = yes ? "approved" : "declined"; x.updated = x.ok.at;
      return { item: x };
    });
    if (!out.error) await log(st, [{ agent: who.name, what: `${yes ? "Approved" : "Declined"}: ${out.item.title || out.item.subject || out.item.name || out.item.id}${b.note ? ` (${C.clean(b.note, 300)})` : ""}` }], who.name);
    return out;
  }
  // Say where a lead came from, or which campaign it belongs to. Money and stages stay with the CRM's own routes.
  if (sub === "lead") {
    const { out } = await C.mutate(crm, (leads) => {
      const l = leads.find((x) => x.id === b.id);
      if (!l) return { error: "Lead not found.", __skip: true };
      tag(l, `${b.page || ""} / ${b.src || ""}`);
      if (b.campaign !== undefined) l.mkt.campaign = C.clean(b.campaign, 40);
      if (b.note) l.history.unshift({ at: new Date().toISOString(), by, type: "note", note: C.clean(b.note, 1000) });
      l.updated = new Date().toISOString();
      return { mkt: l.mkt };
    });
    return out;
  }
  if (LISTS.includes(sub) && sub !== "activity") return rows.length ? put(st, sub, rows, by) : { error: "Send items." };
  return { error: "Unknown route." };
}
