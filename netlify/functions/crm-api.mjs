// Rep CRM API for the private home base. Every route needs a rep login cookie,
// except import/export, which also accept the x-admin-key header (CRM_ADMIN_KEY) for head office tools.
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import { makeDemo } from "../lib/demos.mjs";
import { fixScores, previews } from "../lib/site.mjs";
import { runFollowups } from "../lib/followups.mjs";
import { saveSchool } from "../lib/school.mjs";
import { CALLS_OPEN } from "../lib/calls.mjs";
import { repRef } from "../lib/links.mjs";
import { sendOne } from "../lib/outbox.mjs";
import { visits } from "../lib/visits.mjs";
import { marketing } from "../lib/marketing.mjs";
import { sales } from "../lib/sales.mjs";
import { charts } from "../lib/charts.mjs";
import { nugen } from "../lib/nugen.mjs";
import * as A from "../lib/appts.mjs";

const json = (d, s = 200) => Response.json(d, { status: s, headers: { "cache-control": "no-store" } });
const store = () => getStore({ name: "crm", consistency: "strong" });

export default async (req, context) => {
  const url = new URL(req.url);
  const route = url.pathname.replace(/^\/hub\/api\/crm\/?/, "").replace(/\/$/, "");
  await C.loadReps(getStore({ name: "hub-reps", consistency: "strong" }));
  await fixScores();
  const keyOK = C.hasAdminKey(req);
  const who = C.currentUser(req) || (keyOK ? { name: "Head office", admin: true, rep: false } : null);
  if (!who) return json({ error: "Please log in again." }, 401);
  const deck = who.admin || !!who.founder, full = who.admin || who.founder === "all"; // deck: sees the head office tabs. full: may press every button there
  const office = deck ? { ...who, admin: true } : who; // for reading only, and for founders allowed every button
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const st = store();
  await C.loadPaused(st);

  try {
    // Load my leads. Tops up everyone's weekly allocation first, so new reps and new leads flow straight away.
    if (route === "" || route === "me") {
      const { leads, out } = await C.mutate(st, (leads) => {
        const g = C.assign(leads, C.activeReps());
        return Object.values(g).some((n) => n > 0) ? g : { ...g, __skip: true };
      });
      const requests = deck ? (await st.get("requests", { type: "json", consistency: "strong" })) || [] : undefined;
      const spiffs = (await st.get("spiffs", { type: "json", consistency: "strong" })) || C.DEFAULT_SPIFFS;
      let mySpiff;
      if (!who.admin && spiffs.enabled) {
        const n = C.paidCloses(leads)[who.name] || 0;
        mySpiff = { month: C.monthKey(), paidCloses: n, tiers: spiffs.tiers, ...C.spiffFor(n, spiffs.tiers) };
      }
      const allReps = Object.entries(C.reps()).filter(([n, r]) => !C.isAdmin(n, r) && r.active !== false).map(([n]) => ({ name: n, quota: C.WEEKLY_QUOTA }));
      return json({ me: who, callsOpen: CALLS_OPEN, launchLeft: C.launchStatus(leads).left, payRef: who.admin ? "" : repRef(who.name), leads: C.view(leads, office), team: deck ? C.teamStats(leads, allReps).map((t) => ({ ...t, paused: C.isPaused(t.rep) })) : undefined, requests, spiff: mySpiff,
        reps: deck ? C.activeReps().map((r) => r.name) : undefined, assignedNow: out, week: C.weekKey(), ...(await A.view(st, who, deck, full)) });
    }
    // Log a call or edit a lead.
    let m;
    if ((m = route.match(/^lead\/([a-z0-9-]+)\/(log|edit)$/))) {
      const { out } = await C.mutate(st, (leads) => {
        const l = leads.find((x) => x.id === m[1]);
        if (!l) return { error: "Lead not found." };
        if (!full && l.visit && l.rep !== who.name) return { error: "Lead not found." };
        if (!full && l.rep && l.rep !== who.name) return { error: "This lead belongs to another rep." };
        m[2] === "log" ? C.logCall(l, full && l.visit ? office : who, body) : C.editLead(l, full ? office : who, body);
        const v = { ...l, history: l.history.slice(0, 30) };
        return { lead: deck ? v : C.forRep(v) };
      });
      if (!out.error && m[2] === "log" && !keyOK) out.appt = await A.fromLog(st, out.lead, who, body);
      if (!out.error && ["Lost", "Do not contact"].includes(out.lead.stage)) await A.dropFor(st, m[1]);
      return json(out, out.error ? 400 : 200);
    }
    // A rep (not head office) adds a lead they found themselves, for the call log's "new lead" case.
    if (route === "lead/new") {
      const { out } = await C.mutate(st, (leads) => {
        const r = C.upsert(leads, [{ ...body, rep: who.admin ? body.rep : who.name, source: "rep" }]);
        const l = leads.find((x) => C.digits(x.phone) === C.digits(body.phone)) || leads.find((x) => x.id === C.slugify(`${body.name} ${body.city}`));
        if (l?.visit && !full && l.rep !== who.name) return { error: "Head office is already talking to this business.", __skip: true };
        return { ...r, lead: l && (deck ? l : C.forRep(l)) };
      });
      return json(out);
    }
    // "I'm running low": hand over another batch if the rep has fewer than LOW_WATER uncalled leads.
    if (route === "more") {
      const { out } = await C.mutate(st, (leads) => {
        const uncalled = leads.filter((l) => l.rep === who.name && l.stage === "New").length;
        if (uncalled >= C.LOW_WATER) return { given: 0, __skip: true, message: `You still have ${uncalled} leads you haven't called. Call those first.` };
        const g = C.assign(leads, [{ name: who.name, quota: 0 }], { extra: { [who.name]: C.MORE_BATCH } });
        return { given: g[who.name] || 0 };
      });
      if (!out.given && !out.message) {
        // nothing spare: leave a note for head office (shown on the Team tab)
        const reqs = (await st.get("requests", { type: "json", consistency: "strong" })) || [];
        if (!reqs.some((r) => r.rep === who.name)) { reqs.push({ rep: who.name, at: new Date().toISOString() }); await st.setJSON("requests", reqs); }
        out.message = "No spare leads right now. Head office can see you've asked for more, and new ones go to you as soon as they're added.";
      }
      return json(out);
    }
    // Sales school progress, one record per person. Head office also sees everyone's.
    if (route === "school") {
      if (keyOK && !C.currentUser(req)) return json({ error: "Log in to use the school." }, 400);
      const ss = getStore({ name: "school", consistency: "strong" }), key = encodeURIComponent(who.name);
      const get = async (k) => (await ss.get(k, { type: "json" })) || { done: {}, exam: 0 };
      if (req.method === "POST") return json({ me: await saveSchool(ss, key, body) });
      const names = deck ? Object.entries(C.reps()).filter(([, r]) => r.active !== false).map(([n]) => n) : [];
      const team = await Promise.all(names.map(async (n) => ({ name: n, ...(await get(encodeURIComponent(n))) })));
      return json({ me: await get(key), team: deck ? team : undefined });
    }
    // Nu/Gen tab: reps send owners who want ads, and see their own. Head office also sees leads coming from Nu/Gen.
    if (route === "nugen" || route.startsWith("nugen/")) { const d = await nugen(st, route.slice(6), req.method === "GET" || (full && route !== "nugen/send") ? office : who, body, req.method, context?.deploy?.context === "production"); return json(d, d.error ? 400 : 200); }
    // Calendar. Everyone has one: reps see their own appointments, head office and founders see everyone's.
    if (route === "appts" || route.startsWith("appts/")) { const d = await A.appts(st, route.slice(6), who, { deck, full }, body, req.method); return d instanceof Response ? d : json(d, d.error ? 400 : 200); }
    if (!deck) return json({ error: "Head office only." }, 403);
    if (!who.admin && !C.founderMay(who.founder, route, req.method)) return json({ error: "Only Austin can do this." }, 403);
    // In-person visits (head office only)
    if (route === "visits" || route.startsWith("visits/")) { const d = await visits(st, route.slice(7), who, body, req.method); return json(d, d.error ? 400 : 200); }
    // Marketing department: the Marketing and Social tabs, and the agents that fill them
    if (route === "marketing" || route.startsWith("marketing/")) { const d = await marketing(st, route.slice(10), who, body, req.method, !C.currentUser(req)); return json(d, d.error ? 400 : 200); }
    // Sales & Revenue department: the Sales and Growth tabs, and the agents that fill them
    if (route === "sales" || route.startsWith("sales/")) { const d = await sales(st, route.slice(6), who, body, req.method, !C.currentUser(req), url.searchParams); return json(d, d.error ? 400 : 200); }
    // The charts on the Marketing and Revenue tabs
    if (route === "charts") return json(charts((await C.load(st)).leads));
    // ----- owner deck -----
    if (route === "owner") {
      const { leads } = await C.load(st);
      const spiffs = (await st.get("spiffs", { type: "json", consistency: "strong" })) || C.DEFAULT_SPIFFS;
      const names = Object.entries(C.reps()).filter(([n, r]) => !C.isAdmin(n, r) && r.active !== false).map(([n]) => n);
      return json(C.ownerReport(leads, names, spiffs));
    }
    if ((m = route.match(/^lead\/([a-z0-9-]+)\/(paid|care|setup|launch)$/))) {
      const { out } = await C.mutate(st, (leads) => {
        const l = leads.find((x) => x.id === m[1]);
        if (!l) return { error: "Lead not found." };
        try { ({ care: C.markCare, setup: C.markSetup, launch: C.editLaunch, paid: C.markPaid })[m[2]](l, who, body, new Date(), leads); } catch (e) { return { error: e.message }; }
        return { lead: { ...l, history: l.history.slice(0, 30) } };
      });
      return json(out, out.error ? 400 : 200);
    }
    // How many of the three launch customers are taken, and the free edits each is owed.
    if (route === "launch") return json(C.launchStatus((await C.load(st)).leads));
    if (route === "spiffs") {
      const tiers = (Array.isArray(body.tiers) ? body.tiers : []).map((t) => ({ closes: Math.round(Number(t.closes)), bonus: Math.round(Number(t.bonus)) }))
        .filter((t) => t.closes > 0 && t.closes <= 500 && t.bonus >= 0 && t.bonus <= 10000).sort((a, b) => a.closes - b.closes).slice(0, 6);
      if (!tiers.length) return json({ error: "Add at least one tier." }, 400);
      const saved = { enabled: body.enabled === true, period: "month", tiers, updatedBy: who.name, updatedAt: new Date().toISOString() };
      await st.setJSON("spiffs", saved);
      return json(saved);
    }
    // Pause a rep (keeps their login, hands their untouched leads back, gives them none) or switch them back on.
    if (route === "rep-pause") {
      const name = Object.keys(C.reps()).find((k) => k.toLowerCase() === C.clean(body.name, 80).toLowerCase());
      if (!name) return json({ error: "No rep by that name." }, 404);
      const list = ((await st.get("paused-reps", { type: "json", consistency: "strong" })) || []).filter((n) => n.toLowerCase() !== name.toLowerCase());
      if (body.paused !== false) list.push(name);
      await st.setJSON("paused-reps", list);
      await C.loadPaused(st);
      let freed = 0, given = 0;
      if (body.paused !== false) {
        await C.mutate(st, (leads) => { for (const l of leads) if (l.rep === name && (l.stage === "New" || body.all)) {
          l.rep = ""; l.assignedAt = ""; l.assignedWeek = ""; l.updated = new Date().toISOString();
          l.history.unshift({ at: l.updated, by: who.name, type: "edit", note: `Unassigned from ${name} (rep paused)` }); freed++; } });
      } else {
        const { out } = await C.mutate(st, (leads) => C.assign(leads, C.activeReps()));
        given = out[name] || 0;
      }
      return json({ name, paused: body.paused !== false, freed, given, pausedReps: list });
    }
    if (route === "assign") {
      const { out } = await C.mutate(st, (leads) => C.assign(leads, C.activeReps()));
      if (Object.values(out).some((n) => n > 0)) await st.setJSON("requests", []);
      return json({ assigned: out });
    }
    // Turn a signed-up rep (Blobs "hub-reps") on or off. Off = can't log in and gets no leads.
    if (route === "rep-active") {
      const name = C.clean(body.name, 80), rs = getStore({ name: "hub-reps", consistency: "strong" });
      const rec = name && (await rs.get(name, { type: "json" }));
      if (!rec) return json({ error: "No signed-up rep by that name." }, 404);
      rec.active = body.active === true; rec.updated_at = new Date().toISOString();
      await rs.setJSON(name, rec);
      let freed = 0;
      if (!rec.active && body.releaseLeads !== false) {
        // hand their untouched leads back to the pool
        await C.mutate(st, (leads) => { for (const l of leads) if (l.rep === name && l.stage === "New") { l.rep = ""; l.assignedAt = ""; l.assignedWeek = ""; freed++; } });
      }
      return json({ name, active: rec.active, freed });
    }
    // Erase a login that is already off. Leads, notes and history stay. A hash of the email stops a new signature from making another login.
    if (route === "rep-delete") {
      const name = C.clean(body.name, 80), rs = getStore({ name: "hub-reps", consistency: "strong" });
      const rec = name && (await rs.get(name, { type: "json" }));
      if (!rec) return json({ error: "No signed-up rep by that name." }, 404);
      if (rec.active !== false) return json({ error: "Turn this login off first." }, 400);
      if (rec.email) await getStore({ name: "hub-removed", consistency: "strong" }).set(C.emailHash(rec.email), new Date().toISOString());
      await rs.delete(name);
      return json({ deleted: name, gone: (await rs.get(name)) === null, inHubAdmins: C.isAdmin(name, { email: rec.email }) });
    }
    if (route === "import") {
      const list = Array.isArray(body.leads) ? body.leads.slice(0, 2000) : [];
      const { out } = await C.mutate(st, (leads) => {
        const r = C.upsert(leads, list);
        const a = body.assign === false ? {} : C.assign(leads, C.activeReps());
        return { ...r, assigned: a, total: leads.length };
      });
      if (Object.values(out.assigned).some((n) => n > 0)) await st.setJSON("requests", []);
      return json(out);
    }
    // Test the preview follow-ups: runs the real daily pass "days" ahead, only for a preview requested with our own inbox.
    if (route === "followup-test") {
      const pv = previews(), out = [];
      for (const { key } of (await pv.list({ prefix: `${C.clean(body.slug, 60)}/` })).blobs) {
        if ((await pv.get(key, { type: "json" }))?.email !== process.env.GMAIL_USER) continue;
        out.push({ key, ...(await runFollowups({ only: key, now: Date.now() + (Number(body.days) || 0) * 864e5 })) });
      }
      return json(out);
    }
    // Head office: make a demo for an owner who asked for one, e.g. by replying to an email. Nothing is sent to anyone.
    if (route === "demo") { const d = await makeDemo(who.admin ? body : { ...body, claim: false }); return json(d, d.error ? 400 : 200); }
    // Send one plain-text email from our own mailer. The Gmail connector rewrites links into google.com/url addresses; this doesn't.
    if (route === "email") {
      if (!keyOK) return json({ error: "Head office tools only." }, 403);
      const { leads } = await C.load(st);
      const d = await sendOne(body, leads);
      return json(d, d.error ? 400 : 200);
    }
    if (route === "export") {
      const { leads } = await C.load(st);
      return json({ week: C.weekKey(), leads, team: C.teamStats(leads, C.activeReps()) });
    }
    return json({ error: "Not found." }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: e.message || "Something went wrong." }, 500);
  }
};

export const config = { path: ["/hub/api/crm", "/hub/api/crm/*"] };
