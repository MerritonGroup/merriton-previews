// Calendar: booked appointments. One JSON list in the "crm" Blobs store, key "appts", written with an etag check.
// An appointment belongs to whoever takes it (who). Head office and founders see all of them, a rep sees only their own.
// The lead stays the record of the business: every change here also sets its stage, follow-up and history.
import crypto from "node:crypto";
import * as C from "./crm.mjs";

// Alberta has been on UTC-6 all year since 2026. Written out because devices with old time zone data are still an hour behind.
const OFFSET = -6 * 36e5, MIN = 6e4, KEEP = 120 * 864e5;
export const LENGTHS = [15, 20, 30, 45, 60, 90];
export const HOW = ["Phone", "Video", "In person"];
const OUTCOMES = ["Went well", "Sold", "Not interested", "No-show"];
const pad = (n) => String(n).padStart(2, "0");
const abDay = (ms) => new Date(ms + OFFSET).toISOString().slice(0, 10);
const abTime = (ms) => { const d = new Date(ms + OFFSET), h = d.getUTCHours(); return `${h % 12 || 12}:${pad(d.getUTCMinutes())} ${h < 12 ? "AM" : "PM"}`; };
const nice = (ms) => `${new Date(ms + OFFSET).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" })} at ${abTime(ms)}`;
/** "2027-01-05" and "14:00" in Alberta, as a time in ms. NaN if either isn't real. */
export function albertaMs(date, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "") || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time || "")) return NaN;
  const ms = Date.parse(`${date}T${time}:00Z`) - OFFSET;
  return abDay(ms) === date ? ms : NaN; // refuses Feb 31
}

const read = async (store) => { const r = await store.getWithMetadata("appts", { type: "json", consistency: "strong" }); return { list: r?.data || [], etag: r?.etag }; };
async function change(store, fn) {
  for (let i = 0; i < 5; i++) {
    const { list, etag } = await read(store), out = fn(list);
    const res = await store.setJSON("appts", list, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
    if (res?.modified !== false) return out;
    await new Promise((r) => setTimeout(r, 80 + Math.random() * 200));
  }
  throw new Error("Busy, try again.");
}
const sees = (a, who, deck) => deck || a.who === who.name;
const people = () => Object.entries(C.reps()).filter(([, r]) => r.active !== false).map(([n]) => n);
const start = (a) => Date.parse(a.at), end = (a) => start(a) + a.mins * MIN;
const overlap = (list, a) => list.find((x) => x.id !== a.id && x.status === "booked" && x.who === a.who && start(x) < end(a) && start(a) < end(x));
const nextFor = (list, leadId, skip, now) => list.filter((x) => leadId && x.leadId === leadId && x.id !== skip && x.status === "booked" && end(x) > now).sort((a, b) => a.at.localeCompare(b.at))[0];

/** What the page loads: the last few months and everything ahead, plus whose calendars can be booked. */
export async function view(store, who, deck, full, now = Date.now()) {
  const { list } = await read(store);
  return { appts: list.filter((a) => sees(a, who, deck) && (start(a) > now - KEEP || a.status === "booked")), bookFor: full ? people() : [who.name] };
}

// ----- keeping the lead in step -----
const closed = (l) => l.stage === "Won" || l.stage === "Do not contact" || !!l.paid || !!l.setup; // never pulled back into the pipeline
function point(l, a) { l.stage = "Appointment"; l.nextDate = abDay(start(a)); l.nextAction = `Appointment at ${abTime(start(a))}`; }
function follow(l, next, stage, date, action) { if (closed(l)) return; if (next) return point(l, next); l.stage = stage; l.nextDate = date; l.nextAction = action; }
const hist = (l, who, iso, outcome, note) => { l.history.unshift({ at: iso, by: who.name, type: "appt", outcome, note }); l.updated = iso; };

/** Same rule as logging a call: a rep works their own leads and unassigned ones. */
function refuse(l, who, full) {
  if (full || l.rep === who.name) return "";
  return l.visit ? "Head office is already talking to this business." : l.rep ? "This lead belongs to another rep." : "";
}

async function save(store, old, who, full, b, now) {
  const ms = now.getTime(), iso = now.toISOString(), at = albertaMs(b.date, b.time), { list } = await read(store);
  if (!at) return { error: "Pick a day and a time." };
  if (at < ms - 30 * MIN && !(old && old.at === new Date(at).toISOString())) return { error: "That time has already passed." };
  if (at > ms + 730 * 864e5) return { error: "That's more than two years away. Check the date." };
  const person = full ? people().find((n) => n === (b.who || old?.who || who.name)) : who.name;
  if (!person) return { error: "Pick whose calendar it goes on." };
  const a = { ...(old || { id: crypto.randomUUID(), by: who.name, created: iso }), leadId: old?.leadId || C.clean(b.leadId, 70), name: C.clean(b.name, 120) || old?.name || "", phone: C.clean(b.phone, 30) || old?.phone || "", city: C.clean(b.city, 60) || old?.city || "",
    owner: C.clean(b.owner, 80), who: person, at: new Date(at).toISOString(), mins: LENGTHS.includes(Number(b.mins)) ? Number(b.mins) : 20, how: HOW.includes(b.how) ? b.how : "Phone", notes: C.clean(b.notes, 1000), status: "booked", seq: old ? (old.seq || 0) + 1 : 0, updated: iso };
  delete a.outcome; delete a.doneNote;
  if (!a.leadId && !a.name) return { error: "Who is it with?" };
  if (a.phone && C.digits(a.phone).length < 10) return { error: "That phone number is too short." };
  // Sent twice, e.g. a second tap on a slow connection
  const twin = !old && list.find((x) => x.status === "booked" && x.who === a.who && x.at === a.at && (a.leadId ? x.leadId === a.leadId : x.name === a.name));
  if (twin) return { appt: twin };
  const clash = overlap(list, a);
  if (clash && b.force !== true) return { clash: { name: clash.name, when: nice(start(clash)), mins: clash.mins, who: clash.who } };

  // The lead first: if the second write fails, the lead still shows the day, and saving again is safe.
  if (a.leadId || a.phone) {
    const { out } = await C.mutate(store, (leads) => {
      const stop = (error) => ({ error, __skip: true });
      let l = a.leadId ? leads.find((x) => x.id === a.leadId) : leads.find((x) => C.digits(x.phone) === C.digits(a.phone));
      if (!l && a.leadId) return stop("Lead not found.");
      if (l && !old) { const no = refuse(l, who, full); if (no) return stop(no); }
      if (l?.stage === "Do not contact") return stop("They asked not to be contacted. Change the stage on the lead first if that's wrong.");
      if (!l) {
        if (leads.some((x) => x.id === C.slugify(`${a.name} ${a.city}`))) return stop("That business is already in the CRM with another phone number. Pick it from the list.");
        C.upsert(leads, [{ name: a.name, phone: a.phone, city: a.city, rep: who.admin ? "" : who.name, source: "rep" }]);
        l = leads.find((x) => C.digits(x.phone) === C.digits(a.phone));
      }
      if (a.owner) l.ownerName = a.owner;
      const keep = closed(l) && { stage: l.stage, nextDate: l.nextDate, nextAction: l.nextAction };
      if (!old && b.call === true) C.logCall(l, who, { outcome: "Appointment set", notes: `${nice(at)} with ${a.who}${a.notes ? `. ${a.notes}` : ""}` }, now);
      else {
        if (!l.rep && !who.admin) { l.rep = who.name; l.assignedAt = iso; l.assignedWeek = C.weekKey(now); }
        hist(l, who, iso, old ? "Appointment changed" : "Appointment set", `${nice(at)} with ${a.who}${!old && a.notes ? `. ${a.notes}` : ""}`);
      }
      const other = nextFor(list, l.id, a.id, ms);
      if (keep) Object.assign(l, keep); else point(l, other && other.at < a.at ? other : a);
      return { id: l.id, name: l.name, phone: l.phone, city: l.city, owner: l.ownerName };
    });
    if (out.error) return out;
    Object.assign(a, { leadId: out.id, name: out.name, phone: out.phone, city: out.city, owner: a.owner || out.owner || "" });
  }
  const late = await change(store, (all) => { const i = all.findIndex((x) => x.id === a.id); i < 0 ? all.push(a) : (all[i] = a); return overlap(all, a); });
  return { appt: a, ...(late && !b.force ? { also: `${late.name}, ${nice(start(late))}` } : {}) };
}

async function finish(store, a, who, b, now) {
  const iso = now.toISOString(), cancel = b.status === "cancelled", outcome = cancel ? "" : C.clean(b.outcome, 20), note = C.clean(b.note, 1000);
  if (!cancel && !OUTCOMES.includes(outcome)) return { error: "Pick how it went." };
  if (!cancel && start(a) > now.getTime() + 15 * MIN) return { error: "It hasn't started yet. Move or cancel it instead." };
  if (cancel && a.status === "cancelled") return { appt: a };
  const { list } = await read(store);
  if (a.leadId) await C.mutate(store, (leads) => {
    const l = leads.find((x) => x.id === a.leadId);
    if (!l) return { __skip: true };
    const next = nextFor(list, l.id, a.id, now.getTime()), day = (n) => abDay(now.getTime() + n * 864e5);
    if (cancel) follow(l, next, "Call back", day(1), "Appointment cancelled, rebook it");
    else if (outcome === "Went well") follow(l, next, "Appointment", day(2), "Follow up after the appointment");
    else if (outcome === "No-show") follow(l, next, "Call back", day(1), "Missed the appointment, rebook it");
    else if (!closed(l)) { l.stage = outcome === "Sold" ? "Won" : "Lost"; l.nextDate = ""; l.nextAction = ""; }
    hist(l, who, iso, cancel ? "Appointment cancelled" : `Appointment: ${outcome}`, [nice(start(a)), note].filter(Boolean).join(". "));
    return {};
  });
  const appt = await change(store, (all) => { const x = all.find((y) => y.id === a.id); Object.assign(x, { status: cancel ? "cancelled" : "done", outcome, doneNote: note, updated: iso, seq: (x.seq || 0) + 1 }); return x; });
  return { appt };
}

/** A call logged as "Appointment set" with a day and time goes on the calendar too. Logging a new time for the same lead moves the one they have. */
export async function fromLog(store, l, who, b, now = new Date()) {
  const at = albertaMs(b.apptDate, b.apptTime);
  if (b.outcome !== "Appointment set" || !at) return {};
  let was = null;
  const clash = await change(store, (all) => {
    const x = all.find((y) => y.leadId === l.id && y.who === who.name && y.status === "booked" && end(y) > now.getTime());
    was = x ? nice(start(x)) : null;
    const a = x || { id: crypto.randomUUID(), by: who.name, created: now.toISOString(), leadId: l.id, who: who.name, mins: 20, how: "Phone", status: "booked", seq: -1 };
    Object.assign(a, { name: l.name, phone: l.phone, city: l.city, owner: l.ownerName || "", at: new Date(at).toISOString(), notes: C.clean(b.notes, 1000) || a.notes || "", seq: a.seq + 1, updated: now.toISOString() });
    if (!x) all.push(a);
    return overlap(all, a);
  });
  return { booked: nice(at), moved: was && was !== nice(at) ? was : "", also: clash ? `${clash.name}, ${nice(start(clash))}` : "" };
}
/** A lead that says no, or asks not to be contacted, comes off the calendar. */
export async function dropFor(store, leadId, now = new Date()) {
  const { list } = await read(store), hit = (x) => x.leadId === leadId && x.status === "booked" && start(x) > now.getTime();
  if (list.some(hit)) await change(store, (all) => { for (const x of all) if (hit(x)) Object.assign(x, { status: "cancelled", updated: now.toISOString(), seq: (x.seq || 0) + 1 }); });
}

// ----- phone calendar file -----
const icsText = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
const utc = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, "");
function fold(line) { // 75 bytes a line, never splitting a character
  const out = []; let cur = "", n = 0;
  for (const ch of line) { const k = Buffer.byteLength(ch); if (n + k > 74) { out.push(cur); cur = " "; n = 1; } cur += ch; n += k; }
  return [...out, cur].join("\r\n");
}
export function ics(a) {
  const text = [`${abTime(start(a))} Alberta time, ${a.mins} minutes, ${a.how.toLowerCase()}`, a.owner && `Owner: ${a.owner}`, a.phone && `Phone: ${a.phone}`, a.notes].filter(Boolean).join("\n");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Merriton//Home base//EN", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:${a.id}@merriton-previews.netlify.app`, `SEQUENCE:${a.seq || 0}`, `DTSTAMP:${utc(Date.parse(a.updated))}`,
    `DTSTART:${utc(start(a))}`, `DTEND:${utc(end(a))}`, `SUMMARY:${icsText(`${a.name} (Merriton)`)}`, `DESCRIPTION:${icsText(text)}`, `STATUS:${a.status === "cancelled" ? "CANCELLED" : "CONFIRMED"}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:Appointment in 15 minutes", "TRIGGER:-PT15M", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].map(fold).join("\r\n");
}

/** Routes under /hub/api/crm/appts. full: may book and change anyone's. deck: may see everyone's. Returns a Response for the calendar file. */
export async function appts(store, path, who, { deck, full }, body, method, now = new Date()) {
  if (path === "" && method !== "POST") return view(store, who, deck, full, now.getTime());
  if (path === "" ) return save(store, null, who, full, body, now);
  const m = path.match(/^([a-z0-9-]{8,40})(?:\/(finish|ics))?$/), a = m && (await read(store)).list.find((x) => x.id === m[1]);
  if (!a || !sees(a, who, deck)) return { error: "That appointment isn't on your calendar." };
  if (m[2] === "ics") return new Response(ics(a), { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="appointment.ics"', "cache-control": "no-store" } });
  if (method !== "POST") return { error: "Not found." };
  if (!full && a.who !== who.name) return { error: `Only ${a.who} or head office can change this one.` };
  if (!m[2] && a.status !== "booked") return { error: "That one is finished. Book a new one instead." };
  return m[2] ? finish(store, a, who, body, now) : save(store, a, who, full, body, now);
}
