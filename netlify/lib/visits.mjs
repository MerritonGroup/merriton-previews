// In-person visits: head office only. A stop is a CRM lead with a "visit" record on it.
// Leads with one are never shared out to reps (crm.mjs assign), and reps never see the record (crm.mjs forRep).
import * as C from "./crm.mjs";

const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "");
const STAGE = {
  "Sold": "Won", "Showed their site": "Demo sent", "Come back": "Call back", "Owner not in": "Contacted", "Shop closed": null,
  "Not interested": "Lost", "Already has a website": "Lost", "Asked us not to come back": "Do not contact",
};
const DONE = new Set(["Won", "Lost", "Do not contact"]);
export const office = () => Object.entries(C.reps()).filter(([n, r]) => r.active !== false && (C.isAdmin(n, r) || C.founderLevel(n, r))).map(([n]) => n);
const lastOrder = (leads, date) => Math.max(0, ...leads.filter((l) => l.visit && l.visit.date === date).map((l) => l.visit.order || 0));

function plan(leads, l, b) {
  if (b.date !== undefined) {
    const date = isDay(b.date) ? b.date : "";
    if (date !== l.visit.date || !l.visit.order) { l.visit.date = ""; l.visit.order = lastOrder(leads, date) + 1; l.visit.date = date; }
    if (l.stage !== "New" && C.OPEN.has(l.stage)) l.nextDate = date;
    l.visit.done = false;
  }
  if (b.by !== undefined) l.visit.by = office().find((n) => n === b.by) || "";
  if (b.hours !== undefined) l.visit.hours = C.clean(b.hours, 60);
}

function add(leads, who, b, iso) {
  let l = b.id ? leads.find((x) => x.id === b.id) : null;
  if (b.id && !l) return { error: "Lead not found." };
  if (!l) {
    if (C.clean(b.name, 120).length < 2 || C.digits(b.phone).length < 10 || !C.clean(b.city, 60) || !C.clean(b.address, 160)) return { error: "Add the shop's name, 10-digit phone, town and address." };
    l = leads.find((x) => C.digits(x.phone) === C.digits(b.phone));
    if (!l) {
      // Check the id too: upsert would fold a same-named business in the same town into the existing lead.
      if (leads.some((x) => x.id === C.slugify(`${C.clean(b.name, 120)} ${C.clean(b.city, 60)}`))) return { error: "That business is already in the CRM with another phone number. Pick it from the list." };
      C.upsert(leads, [{ name: b.name, phone: b.phone, city: b.city, address: b.address, trade: b.trade, source: "visit" }]);
      l = leads.find((x) => C.digits(x.phone) === C.digits(b.phone));
    }
  }
  if (l.rep) return { error: `${l.name} belongs to ${l.rep}. Change the rep on the lead first.` };
  if (l.paused && l.region !== "AB") return { error: "That lead is outside Alberta and paused." }; // paused Alberta leads are head office's own
  if (!C.OPEN.has(l.stage)) return { error: `${l.name} is marked "${l.stage}".` };
  if (l.visit && !l.visit.done) return { error: `${l.name} is already on your visits.` };
  if (!l.address && b.address) l.address = C.clean(b.address, 160);
  l.visit = { ...(l.visit || { n: 0 }), date: "", order: 0, by: "", hours: "", done: false };
  plan(leads, l, { date: "", ...b });
  l.history.unshift({ at: iso, by: who.name, type: "visit", note: "Added to in-person visits" });
  l.updated = iso;
  return { lead: l };
}

function log(leads, l, who, b, now, iso) {
  const outcome = C.clean(b.outcome, 40);
  if (!Object.hasOwn(STAGE, outcome)) return { error: "Pick what happened." };
  if (b.ownerName) l.ownerName = C.clean(b.ownerName, 80);
  if (b.ownerEmail) l.ownerEmail = C.clean(b.ownerEmail, 120);
  // A client who has already paid stays Won, whatever is logged.
  if (STAGE[outcome] && !l.paid && !l.setup) l.stage = STAGE[outcome];
  const over = DONE.has(l.stage), back = !over && isDay(b.backDate) ? b.backDate : "";
  l.visit.n = (l.visit.n || 0) + 1; l.visit.last = iso; l.visit.outcome = outcome;
  // "Showed their site" with no date still needs a follow-up; the others go back on the list for another day.
  if (over) { l.visit.done = true; l.nextDate = ""; l.nextAction = ""; }
  else {
    plan(leads, l, { date: back });
    l.nextDate = back || (outcome === "Showed their site" ? C.addDays(now, 2) : ""); l.nextAction = back ? "Go back in person" : outcome === "Showed their site" ? "Follow up on their site" : "";
    if (outcome === "Showed their site" && !back) l.visit.done = true;
  }
  const extra = outcome === "Sold" && b.package ? ` (${C.clean(b.package, 30)})` : "";
  l.history.unshift({ at: iso, by: who.name, type: "visit", outcome, note: C.clean(b.notes, 1000) + extra });
  l.updated = iso;
  return { lead: l };
}

/** Routes under /hub/api/crm/visits. The caller has already checked this is head office. */
export async function visits(store, path, who, body, method, now = new Date()) {
  if (path === "" && method !== "POST") return { office: office(), launchLeft: C.launchStatus((await C.load(store)).leads).left };
  if (method !== "POST") return { error: "Not found." };
  const iso = now.toISOString(), m = path.match(/^([a-z0-9-]+)\/(plan|log|up|remove)$/);
  if (path !== "add" && !m) return { error: "Not found." };
  const { out } = await C.mutate(store, (leads) => {
    const r = (() => {
      if (path === "add") return add(leads, who, body, iso);
      const l = leads.find((x) => x.id === m[1]);
      if (!l || !l.visit) return { error: "That stop isn't on your visits." };
      if (m[2] === "log") return log(leads, l, who, body, now, iso);
      if (m[2] === "plan") plan(leads, l, body);
      if (m[2] === "remove") { delete l.visit; l.history.unshift({ at: iso, by: who.name, type: "visit", note: "Taken off in-person visits" }); }
      if (m[2] === "up") {
        const day = leads.filter((x) => x.visit && !x.visit.done && x.visit.date === l.visit.date && C.OPEN.has(x.stage)).sort((a, b) => a.visit.order - b.visit.order);
        const i = day.indexOf(l);
        if (i > 0) [day[i - 1].visit.order, l.visit.order] = [l.visit.order, day[i - 1].visit.order];
      }
      l.updated = iso;
      return { lead: l };
    })();
    return r.error ? { ...r, __skip: true } : { lead: { ...r.lead, history: r.lead.history.slice(0, 30) } };
  });
  return out;
}
