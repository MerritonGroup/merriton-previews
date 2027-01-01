// The client CRM's rules, shared by the server (netlify/lib/client-crm.mjs), the app in the browser and the sales sample.
// One client = one document: { v, rev, kind, customers: [], jobs: [], users: [] }. Every change is one "op" passed to apply().
// Two sides: managers (the owner is one) see and run everything. Team members see only the jobs given to them, and the server sends them nothing else (viewFor).
// The six steps are the same for every business, so the data never changes shape. Each kind of business only changes the words, and may skip a step.
// need: what must be filled in before a step. log: what the history says ($ = price, @ = day and time). num: its label on the Today page. text: the message offered at that step.
const service = {
  job: "job", jobs: "jobs", customer: "customer", customers: "customers", price: "Price ($)", titleHint: "What's the job?", noteHint: "Gate code, parts to bring, what they said",
  steps: {
    new: { name: "New", act: "", log: "Moved back to New", text: "Thanks for getting in touch. When's a good time to call you?" },
    quoted: { name: "Quoted", act: "Add a quote", ask: "Talked to them? What's the price?", need: "value", log: "Quoted $", num: "Waiting on a yes", chase: "Quotes to follow up", done: "Quote saved", text: "Just checking in on your quote for {job}, {price}. Would you like me to book it in?" },
    booked: { name: "Booked", act: "Book it in", ask: "Did they say yes? Pick a day.", need: "date", log: "Booked for @", num: "Booked in", skip: "Book it without a quote", done: "Booked in", text: "See you {when} for {job}. Text me if anything changes." },
    done: { name: "To be paid", act: "Mark as done", log: "Job done", num: "To be paid", list: "Waiting to be paid", quick: "Done", done: "Marked as done", text: "{Job} is all done. The total is {price}. Thanks for your business!" },
    paid: { name: "Paid", act: "Mark as paid", log: "Paid $", num: "Paid this month", quick: "Paid", done: "Paid. Nice work.", text: "Thanks again for your business. If you have a minute, a Google review would really help us." },
    lost: { name: "Didn't go ahead", log: "Didn't go ahead", done: "Moved to didn't go ahead", text: "" },
  },
};
const vary = (o, steps = {}) => ({ ...service, ...o, steps: Object.fromEntries(Object.entries(service.steps).map(([k, v]) => [k, steps[k] === null ? null : { ...v, ...steps[k] }])) });
export const KINDS = {
  service, // trades, auto repair, mobile detailing, landscaping, moving, cleaning quotes
  appointments: vary({ job: "booking", jobs: "bookings", customer: "client", customers: "clients", titleHint: "What are they booking?", noteHint: "What they like, what to bring, how to get in" }, { // salons, regular cleaning, photographers, trainers
    quoted: null, booked: { ask: "Talked to them? Pick a day.", skip: "" }, done: { log: "Visit done", text: "All done for today. The total is {price}." } }),
  realestate: vary({ job: "deal", jobs: "deals", customer: "client", customers: "clients", price: "Home price ($)", titleHint: "What are they looking for?", noteHint: "Must-haves, pre-approval, what they said" }, { // realtors. Money shown is the value of the homes, not commission
    new: { name: "New lead", log: "Moved back to New lead", text: "Thanks for reaching out. When's a good time for a quick call?" }, quoted: { name: "Working with", act: "Start working with them", ask: "Talked to them? What price range?", log: "Working with them, around $", num: "Working with", chase: "Check in with these clients", done: "You're working with them", text: "Just checking in on your home search. Anything change since we last talked?" },
    booked: { name: "Viewing booked", act: "Book a viewing", ask: "Ready to see one? Pick a day.", log: "Viewing booked for @", num: "Viewings booked", skip: "Book a viewing now", done: "Viewing booked", text: "See you {when} for the viewing. Text me if anything changes." },
    done: { name: "Offer in", act: "Offer is in", log: "Offer in", num: "Offers in", list: "Offers in", quick: "Offer in", done: "Offer is in", text: "The offer is in. I'll message you as soon as I hear back." }, paid: { name: "Closed", act: "Mark as closed", log: "Closed at $", num: "Closed this month", quick: "Closed", done: "Closed. Congratulations.", text: "Congratulations again! If you have a minute, a Google review would really help me." } }),
  projects: vary({ job: "project", jobs: "projects", customer: "client", customers: "clients", titleHint: "What's the project?", noteHint: "Scope, deadlines, what they said" }, { // bookkeepers, designers, consultants, agencies
    quoted: { name: "Proposal sent", act: "Add a proposal", ask: "Talked to them? What's your price?", log: "Proposal sent, $", num: "Proposals out", chase: "Proposals to follow up", done: "Proposal saved", text: "Just checking in on the proposal for {job}, {price}. Any questions I can answer?" },
    booked: { name: "Under way", act: "Start it", ask: "Did they say yes? Pick a start day.", log: "Starts @", num: "Under way", skip: "Start without a proposal", done: "Start day set", text: "We're set to start {when} on {job}. I'll keep you posted." }, done: { log: "Project finished", text: "{Job} is finished. The total is {price}. Thanks for working with us!" } }),
};
/** Which words to use, from the website's industry. null = we don't offer the CRM to them yet: patient details fall under Alberta's Health Information Act. */
const INDUSTRY = { beauty: "appointments", pets: "appointments", fitness: "appointments", photo: "appointments", cleaning: "appointments", realestate: "realestate", professional: "projects", dental: null, health: null };
export const kindFor = (industry) => (Object.hasOwn(INDUSTRY, industry) ? INDUSTRY[industry] : "service");
export const kindOf = (doc) => KINDS[doc?.kind] || service;
const stepOf = (doc, id) => (Object.hasOwn(service.steps, String(id)) ? kindOf(doc).steps[id] : null);
const ORDER = ["new", "quoted", "booked", "done", "paid", "lost"];
/** This business's steps in order: [{ id, name, act, ... }]. */
export const stagesOf = (doc) => ORDER.filter((id) => kindOf(doc).steps[id]).map((id) => ({ id, ...kindOf(doc).steps[id] }));
export const empty = (kind = "service") => ({ v: 1, rev: 0, kind, customers: [], jobs: [], users: [] });
export const isManager = (u) => !!u && (u.owner === true || u.role === "manager");
export const digits = (p) => String(p || "").replace(/\D/g, "").slice(-10);
export const niceDate = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" });
export const niceTime = (t) => { if (!t) return ""; const [h, m] = t.split(":").map(Number); return `${h % 12 || 12}${m ? ":" + String(m).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`; };
export const money = (n) => "$" + Number(n || 0).toLocaleString("en-CA", { maximumFractionDigits: 2 });
const LIMIT = { customers: 20000, jobs: 20000, users: 10 };
const EMAIL = /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/;
const line = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const para = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]+/g, " ").trim().slice(0, n);
const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || "") && !Number.isNaN(Date.parse(v)) ? v : "");
const clock = (v) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v || "") ? v : "");
const price = (v) => { const n = Number(String(v ?? "").replace(/[$,\s]/g, "")); return Number.isFinite(n) && n >= 0 && n < 1e7 ? Math.round(n * 100) / 100 : 0; };
const fail = (m) => { throw Object.assign(new Error(m), { user: true }); };
const newId = () => globalThis.crypto.randomUUID().replace(/-/g, "").slice(0, 12);

function customerFields(c, o) {
  if ("name" in o) c.name = line(o.name, 80) || fail("Add their name.");
  if ("phone" in o) c.phone = line(o.phone, 30);
  if ("email" in o) { c.email = line(o.email, 120).toLowerCase(); if (c.email && !EMAIL.test(c.email)) fail("That email address doesn't look right."); }
  if ("address" in o) c.address = line(o.address, 160);
  if ("notes" in o) c.notes = para(o.notes, 3000);
}
function jobFields(j, o, doc, ctx) {
  if ("title" in o) j.title = line(o.title, 100) || fail("Say what it's for.");
  if ("details" in o) j.details = para(o.details, 3000);
  if ("value" in o) j.value = price(o.value);
  if ("date" in o) j.date = day(o.date);
  if ("time" in o) j.time = clock(o.time);
  if ("who" in o && ctx.manager) { const u = o.who && (doc.users.find((x) => x.id === o.who) || fail("That person isn't on the team any more.")), was = j.who; j.who = u ? u.id : ""; if (was !== j.who && j.log) note(j, ctx, u ? `Given to ${u.name}` : "Not given to anyone"); }
}
/** The customer with this phone number (or email), or a new one. A repeat customer never appears twice. */
function findOrAdd(doc, o, now) {
  const p = digits(o.phone), m = line(o.email, 120).toLowerCase();
  const had = doc.customers.find((c) => (p.length === 10 && digits(c.phone) === p) || (m && c.email === m));
  if (had) return had;
  if (doc.customers.length >= LIMIT.customers) fail("The customer list is full. Contact Merriton.");
  const c = { id: newId(), name: "", phone: "", email: "", address: "", notes: "", created: now };
  customerFields(c, { name: o.name, phone: o.phone, email: EMAIL.test(m) ? m : "", address: o.address });
  doc.customers.push(c);
  return c;
}
function addJob(doc, customer, o, ctx) {
  if (doc.jobs.length >= LIMIT.jobs) fail("The job list is full. Contact Merriton.");
  const j = { id: newId(), customer: customer.id, title: "", details: "", value: 0, date: "", time: "", who: "", stage: "new", source: ctx.source || "added", created: ctx.now, moved: ctx.now, log: [] };
  if (!ctx.manager && ctx.user) j.who = ctx.user; // a team member's own find is theirs
  const log = j.log; delete j.log; jobFields(j, o, doc, ctx); j.log = log;
  if (stepOf(doc, o.stage)) j.stage = o.stage;
  note(j, ctx, j.source === "website" ? "Request sent from the website" : "Added here");
  doc.jobs.push(j);
  return j;
}
function note(j, ctx, text, kind = "auto") { j.log = [{ at: ctx.now, by: ctx.by || "", text, kind }, ...(j.log || [])].slice(0, 200); }

/** Make one change. ctx: { by, user, manager, owner, now } from the signed-in person, or just { now } for the website. Changes doc in place and returns the id it touched. Throws an error with .user = true for anything to show the person. */
export function apply(doc, op, ctx) {
  const o = op || {}, mine = (j) => ctx.manager || j.who === ctx.user, boss = () => ctx.manager || fail("Only a manager can do that.");
  const job = () => doc.jobs.find((x) => x.id === o.id && mine(x)) || fail("That isn't there any more.");
  const customer = (id) => doc.customers.find((x) => x.id === id && (ctx.manager || doc.jobs.some((j) => j.customer === id && mine(j)))) || fail("They aren't there any more.");
  if (!ctx.user && o.type !== "request.add") fail("Please sign in.");
  let id;
  switch (o.type) {
    case "request.add": { const c = findOrAdd(doc, o, ctx.now), typed = line(o.name, 80), other = typed.toLowerCase() !== c.name.toLowerCase();
      id = addJob(doc, c, { title: o.service || "Website request", details: (other ? `Name on the form: ${typed}\n` : "") + (o.details || "") }, { ...ctx, by: c.name, source: "website" }).id; break; }
    case "job.add": { const c = o.customer ? customer(o.customer) : findOrAdd(doc, o, ctx.now); id = addJob(doc, c, o, ctx).id; break; }
    case "job.edit": { const j = job(), was = j.date + j.time; jobFields(j, o, doc, ctx); if (j.date && j.date + j.time !== was) note(j, ctx, `Set for ${niceDate(j.date)}${j.time ? " at " + niceTime(j.time) : ""}`); id = j.id; break; }
    case "job.stage": {
      const j = job(), s = stepOf(doc, o.stage) || fail("Unknown step.");
      jobFields(j, o, doc, ctx);
      if (s.need === "value" && !j.value) fail("Add a price first.");
      if (s.need === "date" && !j.date) fail("Pick a day first.");
      if (j.stage !== o.stage) { j.stage = o.stage; j.moved = ctx.now; note(j, ctx, s.log.replace("$", () => money(j.value)).replace("@", () => (j.date ? niceDate(j.date) : "") + (j.time ? " at " + niceTime(j.time) : ""))); }
      id = j.id; break;
    }
    case "job.note": { const j = job(), t = para(o.text, 2000) || fail("Write a note first."); note(j, ctx, t, "note"); id = j.id; break; }
    case "job.delete": { boss(); const j = job(); doc.jobs = doc.jobs.filter((x) => x !== j); break; }
    case "customer.edit": { const c = customer(o.id), next = { ...c }; customerFields(next, o); Object.assign(c, next); id = c.id; break; }
    case "customer.delete": { boss(); const c = customer(o.id); doc.customers = doc.customers.filter((x) => x !== c); doc.jobs = doc.jobs.filter((x) => x.customer !== c.id); break; }
    case "user.add": {
      boss();
      const email = line(o.email, 120).toLowerCase(), name = line(o.name, 40) || fail("Add their name."), role = o.role === "manager" ? "manager" : "team";
      if (role === "manager" && !ctx.owner) fail("Only the owner can add a manager.");
      if (!EMAIL.test(email)) fail("That email address doesn't look right.");
      if (doc.users.some((u) => u.email === email)) fail("They already have a login.");
      if (doc.users.length >= LIMIT.users) fail("You can have up to 10 people. Contact Merriton if you need more.");
      doc.users.push({ id: newId(), email, name, role }); break;
    }
    case "user.role": {
      if (!ctx.owner) fail("Only the owner can change this.");
      const u = doc.users.find((x) => x.id === o.id && !x.owner) || fail("They don't have a login."); u.role = o.role === "manager" ? "manager" : "team"; break;
    }
    case "user.remove": {
      boss();
      const u = doc.users.find((x) => x.id === o.id) || fail("They don't have a login.");
      if (u.owner) fail("The owner's login can't be removed here. Contact Merriton.");
      if (isManager(u) && !ctx.owner) fail("Only the owner can remove a manager.");
      doc.users = doc.users.filter((x) => x !== u);
      for (const j of doc.jobs) if (j.who === u.id && !["paid", "lost"].includes(j.stage)) { j.who = ""; note(j, ctx, `${u.name} left, so this needs someone`); }
      break;
    }
    default: fail("Unknown change.");
  }
  doc.rev = (doc.rev || 0) + 1;
  return id;
}

/** What one person may see. Team members get their own jobs and those jobs' customers, and nobody else's details. */
export function viewFor(doc, u) {
  if (isManager(u)) return doc;
  const jobs = doc.jobs.filter((j) => j.who === u.id), ids = new Set(jobs.map((j) => j.customer));
  return { v: doc.v, rev: doc.rev, kind: doc.kind, jobs, customers: doc.customers.filter((c) => ids.has(c.id)), users: [{ id: u.id, name: u.name }] };
}
/** How each person is doing this month, for the Team page. */
export function teamStats(doc, today) {
  const month = (iso) => new Date(iso).toLocaleDateString("en-CA").slice(0, 7) === today.slice(0, 7);
  return doc.users.map((u) => { const l = doc.jobs.filter((j) => j.who === u.id), paid = l.filter((j) => j.stage === "paid" && month(j.moved)); return { u, call: l.filter((j) => j.stage === "new").length, open: l.filter((j) => ["quoted", "booked"].includes(j.stage)).length, done: l.filter((j) => ["done", "paid"].includes(j.stage) && month(j.moved)).length, paid: paid.reduce((n, j) => n + j.value, 0) }; });
}
/** The numbers on the Today page. today = "YYYY-MM-DD" where the business is. */
export function numbers(doc, today) {
  const sum = (f) => doc.jobs.filter(f).reduce((n, j) => n + (j.value || 0), 0), local = (iso) => new Date(iso).toLocaleDateString("en-CA");
  return { quotes: sum((j) => j.stage === "quoted"), booked: sum((j) => j.stage === "booked"), owed: sum((j) => j.stage === "done"), paid: sum((j) => j.stage === "paid" && local(j.moved).slice(0, 7) === today.slice(0, 7)) };
}
/** A spreadsheet file. Cells that a spreadsheet would run as a formula get a leading apostrophe. */
export function csv(rows) { return "\ufeff" + rows.map((r) => r.map((v) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; }).join(",")).join("\r\n"); }
