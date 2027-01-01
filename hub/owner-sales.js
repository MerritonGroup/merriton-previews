// Sales and Growth tabs: head office only. Loaded by owner.js, and the edge gate 404s it for reps.
// Data comes from /hub/api/crm/sales (netlify/lib/sales.mjs). The sales department's agents write it there.
(function () {
  let H, D = null, MK = null, C = null, busy = false, at = 0, view = "overview", gview = "company", step = 0, all = {}, who = "";
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], esc = (s) => H.esc(s), money = (n) => H.money(n || 0);
  const n = (v) => (v === null || v === undefined || v === "" ? "–" : Number(v).toLocaleString("en-CA")), pct = (v) => (v === null || v === undefined ? "–" : v + "%");
  const dm = (d) => (d ? new Date(String(d).length > 10 ? d : d + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" }) : "");
  const empty = (t) => `<p class="empty">${t}</p>`, text = (t) => `<div class="mk-text">${esc(t).replace(/(https:\/\/[^\s<]+[^\s<.,)])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')}</div>`;
  const KIND = { on: "g", working: "g", done: "g", active: "g", Collected: "g", "on track": "g", won: "g", "needs ok": "y", waiting: "y", partial: "y", behind: "y", open: "b", approved: "b", off: "r", missing: "r", declined: "r", "Payment failed": "r" };
  const pill = (s) => (s ? `<span class="stg mk-${KIND[s] || "n"}">${esc(s[0].toUpperCase() + s.slice(1))}</span>` : "");
  const kpi = (label, v, sub = "", hl = "") => `<div class="kpi ${hl}"><span>${label}</span><b>${v}</b><small>${sub}</small></div>`;
  const card = (title, sub, body) => `<div class="card"><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ""}${body}</div>`;
  const more = (key, list, cap, fn) => { const show = all[key] ? list : list.slice(0, cap); return show.map(fn).join("") + (show.length < list.length ? `<div class="btnrow" style="margin-top:12px"><button class="btn ghost sm" data-all="${key}" type="button">Show all ${list.length}</button></div>` : ""); };
  const table = (head, rows, none) => (rows.length ? `<div class="wrap"><table class="tbl"><tr>${head.map((h, i) => `<th${i ? ' class="num"' : ""}>${h}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ""}>${c}</td>`).join("")}</tr>`).join("")}</table></div>` : empty(none));
  const byDate = (a, b) => String(b.date || b.created).localeCompare(String(a.date || a.created)) || String(b.created).localeCompare(String(a.created));
  const VIEWS = [["overview", "Overview"], ["approvals", "Approvals"], ["leads", "Priority leads"], ["pipeline", "Pipeline"], ["calls", "AI calls"], ["revenue", "Revenue"], ["agents", "Agents"], ["coach", "Coaching"], ["log", "Activity log"]];
  const GV = [["company", "One company"], ["customer", "Customer lookup"], ["handoffs", "Handoffs"], ["insights", "What buyers say"], ["reports", "Reports"]];

  function shell() {
    $("#tabbar").insertAdjacentHTML("beforeend", '<button data-tab="sales" class="own">Sales</button><button data-tab="growth" class="own">Growth</button>');
    $("#tabbar").style.gridTemplateColumns = `repeat(${$$("#tabbar button").length},auto)`;
    $("#ownerPanels").insertAdjacentHTML("beforeend", `<section class="panel" id="sales-p">
 <style>
 body:has(:is(#sales-p,#growth-p).on) :is(.hero,.stats,#callGate){display:none!important}
 #saViews,#grViews{flex-wrap:wrap;overflow:visible}
 .sa-st{display:grid;grid-template-columns:22px minmax(0,1.3fr) minmax(0,2fr) 44px;gap:10px;align-items:center;width:100%;border:0;border-top:1px solid var(--line);background:none;color:inherit;font:inherit;text-align:left;padding:10px 0;cursor:pointer}.sa-st:first-child{border-top:0}
 .sa-st small{color:var(--mut)}.sa-st i{display:block;height:8px;border-radius:4px;background:#c2c2c2}.sa-st:hover i,.sa-st[aria-pressed=true] i{background:#fff}.sa-st b{text-align:right}
 .sa-t{border-top:1px solid var(--line);padding:12px 0}.sa-t:first-child{border-top:0}.sa-t small{display:block;color:var(--mut);margin-top:3px}
 .sa-set{display:flex;gap:10px;align-items:end;flex-wrap:wrap}.sa-set label{flex:0 0 130px}
 </style>
 <span class="own-badge">Owners only</span><div class="chips" id="saViews"></div><div id="saBody"><p class="load">Loading</p></div></section>
<section class="panel" id="growth-p"><span class="own-badge">Owners only</span><div class="chips" id="grViews"></div><div id="grBody"><p class="load">Loading</p></div></section>`);
    $("#tabbar").addEventListener("click", (e) => { const t = e.target.closest("button")?.dataset.tab; if (t === "sales" || t === "growth") load(); });
    for (const p of ["#sales-p", "#growth-p"]) { $(p).addEventListener("click", click); $(p).addEventListener("submit", submit); }
  }
  async function load(force) {
    if (busy || (!force && D && Date.now() - at < 60000)) return;
    busy = true;
    try { [D, MK] = await Promise.all([H.api("/sales"), H.api("/marketing").catch(() => null)]); at = Date.now(); draw(); }
    catch (e) { if (!D) $("#saBody").innerHTML = $("#grBody").innerHTML = empty(esc(e.message)); H.toast(e.message); } finally { busy = false; }
  }
  async function openCustomer(id) { H.show("growth"); gview = "customer"; who = id; C = null; if (!D) await load(); draw(); try { C = await H.api("/sales/customer/" + encodeURIComponent(id)); } catch (e) { H.toast(e.message); } draw(); }
  async function click(e) {
    const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
    if (d.v) { view = d.v; draw(); } else if (d.g) { gview = d.g; draw(); } else if (d.all) { all[d.all] = true; draw(); }
    else if (d.step) { step = step === Number(d.step) ? 0 : Number(d.step); draw(); } else if (d.lead) H.openLead(d.lead); else if (d.cust) openCustomer(d.cust);
    else if (d.ok) { b.disabled = true; try { await H.api("/sales/decide", { id: d.ok, yes: d.yes === "1", note: b.closest(".mk-i").querySelector("textarea")?.value || "" }); H.toast(d.yes === "1" ? "Approved" : "Turned down"); await load(true); } catch (x) { H.toast(x.message); b.disabled = false; } }
  }
  async function submit(e) {
    e.preventDefault(); const f = e.target;
    if (f.id === "saLimit") { try { await H.api("/sales/authority", { coldEmail: f.cold.value, aiCallbacks: f.ai.checked }); H.toast("Saved"); await load(true); } catch (x) { H.toast(x.message); } }
    if (f.id === "grFind") { const q = f.q.value.trim().toLowerCase(), ph = q.replace(/\D/g, ""), L = H.state().LEADS, l = L.find((x) => x.name.toLowerCase() === q) || L.find((x) => x.name.toLowerCase().includes(q) || (ph.length >= 7 && x.phone.replace(/\D/g, "").includes(ph)) || (x.ownerEmail || "").toLowerCase() === q); l && q ? openCustomer(l.id) : H.toast("No business on record with that"); }
  }

  // ---------- small pieces ----------
  const leadRow = (x) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${esc(x.name)}</h3><div class="meta">${[x.city, x.trade, x.rep && "Rep: " + x.rep, x.visit && "Visit " + dm(x.visit)].filter(Boolean).map(esc).join(" · ")}</div></div><span class="stg">${x.score}/100</span></div>${x.brief ? `<p class="mk-text">${esc(x.brief.why)}</p>` : ""}<p class="meta">${esc(H_STEP(x.step))} · ${esc(x.service)} ${money(x.worth)}${x.monthly ? `, then ${money(x.monthly)} a month` : ""}${x.nextDate ? ` · Next ${dm(x.nextDate)}${x.nextAction ? ", " + esc(x.nextAction) : ""}` : ""}</p><div class="btnrow"><button class="btn ghost sm" data-lead="${esc(x.id)}" type="button">Open lead</button><button class="btn ghost sm" data-cust="${esc(x.id)}" type="button">Whole history</button></div></div>`;
  const H_STEP = (s) => D.numbers.steps[s - 1]?.name || "Out";
  const task = (x) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${esc(x.title)}</h3><div class="meta">${[x.agent, x.who && "For " + x.who, x.due && "Due " + dm(x.due)].filter(Boolean).map(esc).join(" · ")}</div></div>${pill(x.due && x.due < D.today && x.status === "open" ? "behind" : x.status)}</div>${x.notes ? text(x.notes) : ""}${x.leadId ? `<div class="btnrow"><button class="btn ghost sm" data-lead="${esc(x.leadId)}" type="button">Open lead</button></div>` : ""}</div>`;
  const report = (x) => `<div class="mk-i"><h3>${esc(x.title)}</h3><div class="meta">${dm(x.date)}${x.kind ? " · " + esc(x.kind) : ""}</div>${text(x.text || "")}</div>`;
  const note = (x) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${esc(x.title)}</h3><div class="meta">${[x.by, dm(x.date || x.created)].filter(Boolean).map(esc).join(" · ")}</div></div>${pill(x.status)}</div>${x.text ? text(x.text) : ""}${x.url ? `<p class="meta mk-a"><a href="${esc(/^https:/.test(x.url) ? x.url : "#")}" target="_blank" rel="noopener">Source</a></p>` : ""}</div>`;
  const waiting = () => D.approvals.filter((x) => x.needsOk && x.status === "needs ok"), openTasks = () => D.tasks.filter((x) => x.status === "open").sort((a, b) => String(a.due || "9").localeCompare(String(b.due || "9")));
  const grant = (g) => [g?.coldEmail !== undefined && `Approving sets new owner emails to ${Number(g.coldEmail)} a weekday.`, g?.aiCallbacks !== undefined && `Approving turns AI callbacks ${g.aiCallbacks === true ? "on" : "off"}.`].filter(Boolean).join(" ");
  const ask = (x) => `<div class="mk-i"><h3>${esc(x.title)}</h3>${x.why ? text(x.why) : ""}${x.text ? `<details open><summary>Exactly what happens</summary>${text(x.text)}</details>` : ""}${grant(x.grant) ? `<p class="meta"><b>${grant(x.grant)}</b></p>` : ""}<textarea rows="2" placeholder="Changes you want (optional)" aria-label="Changes you want"></textarea><div class="btnrow"><button class="btn call" data-ok="${esc(x.id)}" data-yes="1" type="button">Approve</button><button class="btn ghost" data-ok="${esc(x.id)}" data-yes="0" type="button">Turn down</button></div></div>`;
  function targets(dept) {
    const N = D.numbers, now = { collected: N.collected, customers: N.customers, mrr: N.mrr, month: N.month, contacted: N.contacted, appointments: N.appointments };
    const rows = D.targets.filter((t) => t.status !== "done" && (!dept || t.dept === dept));
    return rows.length ? rows.map((t) => { const v = Number(now[t.measure] ?? t.now ?? 0), p = Math.min(100, Math.round((v / (Number(t.goal) || 1)) * 100)), f = t.money ? money : n; return `<div class="sa-t"><div class="mk-h"><div class="grow"><b>${esc(t.title)}</b></div><span>${f(v)} of ${f(t.goal)}</span></div><div class="prog" style="margin-top:8px"><i style="width:${p}%"></i></div><small>${[t.owner, t.by2 && "by " + dm(t.by2)].filter(Boolean).map(esc).join(", ")}</small></div>`; }).join("") : empty("No targets set yet.");
  }

  // ---------- Sales ----------
  const PAGES = {
    overview() {
      const N = D.numbers, w = waiting(), t = openTasks(), r = [...D.reports].filter((x) => x.dept !== "growth").sort(byDate)[0];
      return `<div class="kpis">${kpi("Collected", money(N.collected), `${money(N.month)} this month`, "hl")}${kpi("Every month", money(N.mrr), `${N.plans.length} monthly plan${N.plans.length === 1 ? "" : "s"}`)}${kpi("Customers", n(N.customers), `${N.customersMonth} this month`)}${kpi("In conversation", n(N.active), `every open lead: about ${money(N.expected)}, our guess`)}</div>
 ${w.length ? card("Needs your OK", "Nothing below happens until you or Cam approve it.", w.map(ask).join("")) : ""}
 ${r ? card(esc(r.title), `From the sales chief, ${dm(r.date)}`, text(r.text)) : ""}
 ${card("Targets", "Goals, not forecasts. Only money that has arrived counts.", targets())}
 ${card("Do next", "", t.length ? more("tasks", t, 6, task) : empty("Nothing waiting."))}
 ${card("How well it converts", "A dash means nothing has happened yet to measure.", `<div class="grid"><div><span>Contacted to customer</span>${pct(N.leadToSale)}</div><div><span>Appointment to sale</span>${pct(N.apptToSale)}</div><div><span>Days from lead to payment</span>${n(N.cycle)}</div><div><span>Average customer</span>${N.average === null ? "–" : money(N.average)}</div><div><span>Cost to win a customer</span>${N.cac === null ? "–" : money(N.cac)}</div><div><span>Spent so far</span>${money(N.spend)}</div></div>`)}`;
    },
    approvals() {
      const a = D.authority, old = D.approvals.filter((x) => x.ok).sort(byDate);
      return (waiting().length ? card("Needs your OK", "Nothing below happens until you or Cam approve it.", waiting().map(ask).join("")) : card("Needs your OK", "", empty("Nothing waiting."))) +
        card("What the department may do alone", "It can already research, plan, answer people who wrote to us and record what happened. These two need your say. Set the first to 0 to stop new emails at once.", `<form id="saLimit"><div class="sa-set"><label>New owners emailed a weekday<input name="cold" type="number" min="0" max="${D.ceiling}" value="${a.coldEmail}"></label><button class="btn call" type="submit">Save</button></div><label class="switch" style="margin-top:12px"><input type="checkbox" name="ai"${a.aiCallbacks ? " checked" : ""}> AI may call back people who agreed to an AI call</label></form><p class="meta" style="margin-top:10px">${n(D.coldToday)} used today. Never more than ${D.ceiling} a day, three contacts per business, or one every three days. Prices other than the listed ones are refused.</p>`) +
        card("Decided", "", old.length ? more("old", old, 10, (x) => `<div class="mk-i"><div class="mk-h"><h3 class="grow">${esc(x.title)}</h3>${pill(x.status)}</div><p class="meta">${esc(x.ok.by)}, ${dm(x.ok.at)}${x.ok.note ? ": " + esc(x.ok.note) : ""}</p></div>`) : empty("Nothing yet."));
    },
    leads: () => card("Priority leads", "The best people to talk to next. The score counts how well they fit, how interested they are and whether a follow-up is due.", D.leads.length ? more("leads", D.leads, 15, leadRow) : empty("No open leads.")),
    pipeline() {
      const N = D.numbers, max = Math.max(1, ...N.steps.map((s) => s.count)), sel = step ? D.leads.filter((x) => x.step === step) : [], cust = step >= 13 ? D.customers.filter((x) => x.step === step) : [];
      return card("From stranger to customer", "Every business sits at the furthest step we can prove. Tap a step to see who is there.", N.steps.map((s) => `<button class="sa-st" type="button" data-step="${s.n}" aria-pressed="${step === s.n}"><small>${s.n}</small><span>${esc(s.name)}</span><span><i style="width:${s.count ? Math.max(1.5, (s.count / max) * 100) : 0}%"></i></span><b>${n(s.count)}</b></button>`).join("") + `<p class="meta" style="margin-top:10px">${n(N.lost)} said no. ${n(N.blocked)} asked us not to contact them.</p>`) +
        (step ? card(esc(N.steps[step - 1].name), N.steps[step - 1].worth ? `Worth ${money(N.steps[step - 1].worth)} at list price if every one bought.` : "", [...sel, ...cust].length ? more("st" + step, [...sel, ...cust], 20, leadRow) + (sel.length < N.steps[step - 1].count && step < 13 ? `<p class="meta">Only the best ${D.leads.length} open leads are listed here. The rest are in All leads.</p>` : "") : empty(N.steps[step - 1].count ? "These are lower down the list. Find them in All leads." : "No one here yet.")) : "") +
        card("Lost, and why", "", D.lost.length ? more("lost", D.lost, 10, (x) => `<div class="mk-i"><h3>${esc(x.name)}</h3><p class="meta">${esc(x.why || "No reason recorded")}</p></div>`) : empty("None."));
    },
    calls() {
      const on = !!D.voice.agentId, done = D.calls.filter((c) => c.outcome !== "Test"), want = done.filter((c) => ["Wants a callback", "Booked", "Interested"].includes(c.outcome)).length;
      return `<div class="kpis">${kpi("Calls taken", n(done.length), "by the AI")}${kpi("Wanted more", n(want), done.length ? pct(Math.round((want / done.length) * 100)) + " of calls" : "")}${kpi("Minutes", n(Math.round(D.calls.reduce((a, c) => a + c.secs, 0) / 60)), "tests included")}${kpi("Agent", on ? "Built" : "Not yet", on ? "see below" : "")}</div>` +
        card("What works today", "", [["AI voice agent", on ? "on" : "missing", on ? "Answers questions, takes callback requests and says it is an AI." : "Not built yet."], ["Calls file themselves here", D.voice.webhook ? "on" : "waiting", D.voice.webhook ? "Each call arrives as soon as it ends." : "Until the ElevenLabs secret is added to Netlify, the daily run reads calls in by hand."], ["Phone number for the AI", "missing", "Needs a paid number. People can only reach it through a web page for now."], ["AI callbacks", D.authority.aiCallbacks ? "on" : "off", "Needs a phone number, your OK, and the person's own yes to an AI call."], ["AI cold calls", "off", "Not allowed in Canada without the person's consent, businesses included. This stays off."], ["Cold calls by reps", D.callsOpen ? "on" : "off", D.callsOpen ? "Open." : "Waiting for Merriton's telemarketer registration."]].map(([t, s, w]) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${t}</h3><p class="meta">${w}</p></div>${pill(s)}</div></div>`).join("")) +
        card("Call history", "Transcripts are deleted after 90 days.", D.calls.length ? more("calls", D.calls, 15, (c) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${esc(c.business || c.name || c.phone || "Unknown caller")}</h3><div class="meta">${H.fmtT(c.at)} · ${Math.max(1, Math.round(c.secs / 60))} min · ${esc(c.channel)}</div></div>${pill(c.outcome)}</div>${c.summary ? text(c.summary) : ""}${c.transcript ? `<details><summary>Read the call</summary>${text(c.transcript)}</details>` : ""}${c.leadId ? `<div class="btnrow"><button class="btn ghost sm" data-lead="${esc(c.leadId)}" type="button">Open lead</button></div>` : ""}</div>`) : empty("No calls yet."));
    },
    revenue() {
      const N = D.numbers, g = (t, rows) => card(t, "", table(["", "Payments", "Collected"], rows.map((x) => [esc(x.k), n(x.n), money(x.amount)]), "Nothing collected yet."));
      return `<div class="kpis">${kpi("Collected", money(N.collected), "all time", "hl")}${kpi("New customers", money(N.newRevenue), `${money(N.newThisMonth)} this month`)}${kpi("Monthly recurring", money(N.mrr), `${money(N.arr)} a year at this rate`)}${kpi("Waiting on", money(N.owing.reduce((a, x) => a + x.amount, 0)), "not counted as revenue")}</div>` +
        card("Waiting on payment", "They said yes, or have an invoice. It counts once Stripe or you confirm the money.", table(["Business", "Where it's at", "Amount"], N.owing.map((x) => [`<button class="btn ghost sm" data-lead="${esc(x.id)}" type="button">${esc(x.name)}</button>`, esc(x.state), money(x.amount)]), "Nothing waiting.")) +
        card("How firm is the money", "", table(["", "Businesses"], ["Prospect", "Qualified", "Interested", "Said yes", "Agreed in writing", "Invoiced", "Payment pending", "Collected"].map((k) => [k, n(N.money.find((x) => x.k === k)?.n || 0)]), "")) +
        card("Customers", "", D.customers.length ? D.customers.map((x) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${esc(x.name)}</h3><p class="meta">${money(x.collected)} collected · ${x.plans.length ? x.plans.map((p) => `${esc(p.plan)} ${money(p.amount)} a month`).join(", ") : "No monthly plan yet"}</p></div>${pill(x.health)}</div><div class="btnrow"><button class="btn ghost sm" data-cust="${esc(x.id)}" type="button">Whole history</button></div></div>`).join("") : empty("The first one is coming.")) +
        g("By service", N.byService) + g("By seller", N.bySeller) + g("By where they came from", N.byChannel) + g("By lead source", N.bySource) + g("By campaign", N.byCampaign) +
        card("Stripe, after the sale", "Monthly payments, failed cards, cancellations and refunds.", D.payments.length ? more("pay", D.payments, 15, (x) => `<div class="mk-i"><h3>${esc(x.what)}</h3><p class="meta">${H.fmtT(x.at)}</p></div>`) : empty("Nothing yet.")) +
        card("What we've spent", "Used for the cost to win a customer. Rep commission is on the Revenue tab.", table(["", "When", "Cost"], D.costs.map((x) => [esc(x.title), dm(x.date), money(x.cad)]), "Nothing recorded."));
    },
    agents: () => card("The department", "They work together in set runs, not around the clock, to keep costs down.", D.agents.map((x) => `<div class="mk-i"><div class="mk-h"><h3 class="grow">${esc(x.name)}</h3>${pill(x.status)}</div>${text(x.job || "")}<div class="grid" style="margin-top:10px"><div><span>Working on</span>${esc(x.doing || "–")}</div><div><span>Last finished</span>${esc(x.last || "–")}${x.lastAt ? ` (${dm(x.lastAt)})` : ""}</div><div><span>Judged on</span>${esc(x.measure || "–")}</div><div><span>So far</span>${esc(x.score || "–")}</div></div></div>`).join("") || empty("Not set up yet.")),
    coach: () => card("From the sales coach", "What is working, what isn't, and what to change.", D.coaching.length ? more("coach", [...D.coaching].sort(byDate), 10, report) : empty("No coaching notes yet.")) + card("Tests", "One change at a time. Too few tries means no verdict.", D.tests.length ? D.tests.map(note).join("") : empty("None running.")),
    log: () => card("Activity log", "Everything the department did, newest first. Rows can't be edited or removed here.", D.activity.length ? `<div class="hist">${more("log", D.activity, 40, (x) => `<div class="hi2">${esc(x.what)}<small>${H.fmtT(x.at)} · ${esc(x.agent)}${x.where ? " · " + esc(x.where) : ""}</small></div>`)}</div>` : empty("Nothing yet.")),
  };

  // ---------- Growth: shared by sales, marketing and the board ----------
  const may = (k, x) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${k}</h3><p class="meta">${x.ok ? "Fine to go ahead." : x.why.map(esc).join(" ")}</p></div>${pill(x.ok ? "on" : "off")}</div></div>`;
  const GROW = {
    company() {
      const N = D.numbers, visits = MK ? MK.hits.reduce((a, x) => a + x.visits, 0) : null, came = MK ? MK.funnel.reduce((a, x) => a + x.leads, 0) : null, r = [...D.reports].filter((x) => x.dept === "growth").sort(byDate)[0], open = D.handoffs.filter((x) => x.status === "open");
      return `<div class="kpis">${kpi("Website visits", n(visits), "marketing, last 30 days")}${kpi("Came to us", n(came), "marketing")}${kpi("In conversation", n(N.active), "sales")}${kpi("Collected", money(N.collected), `${money(N.mrr)} a month recurring`, "hl")}</div>
 ${r ? card(esc(r.title), `From the Growth & Revenue Strategist, ${dm(r.date)}`, text(r.text)) : ""}
 ${card("Shared targets", "Sales, marketing and the board work toward the same numbers.", targets())}
 ${card("Waiting between departments", "", open.length ? open.map(hand).join("") : empty("Nothing waiting."))}`;
    },
    customer() {
      const names = H.state().LEADS.map((l) => `<option value="${esc(l.name)}">`).join(""), f = card("Customer lookup", "One history per business: website, social messages, emails, calls, visits and payments.", `<form id="grFind"><label>Business, phone or email<input name="q" list="grNames" autocomplete="off" required></label><datalist id="grNames">${names}</datalist><button class="btn call" type="submit">Look up</button></form>`);
      if (!C) return f + (who ? card("Looking it up", "", '<p class="load">Loading</p>') : "");
      return f + card(esc(C.name), [C.city, C.trade, H_STEP(C.step), C.money].filter(Boolean).map(esc).join(" · "), `<div class="grid"><div><span>Owner</span>${esc(C.ownerName || "–")}</div><div><span>Phone</span>${esc(C.phone || "–")}</div><div><span>Email</span>${esc(C.ownerEmail || "–")}</div><div><span>Came from</span>${esc(C.mkt ? C.mkt.src : "We found them")}</div><div><span>Best fit</span>${esc(C.service)} ${money(C.worth)}</div><div><span>Collected</span>${money(C.collected)}</div></div><div class="btnrow" style="margin-top:12px"><button class="btn ghost sm" data-lead="${esc(C.id)}" type="button">Open lead</button></div>`) +
        card("May we contact them now?", "Checked for a new message from us. Answering someone who wrote to us is always fine.", may("Email", C.may.email) + may("Call", C.may.call) + may("AI callback", C.may["ai-call"])) +
        card("Everything that happened", "", C.timeline.length ? `<div class="hist">${C.timeline.map((x) => `<div class="hi2"><b>${esc(x.kind)}</b> · ${esc(x.what)}<small>${esc(x.dept)}${x.by ? " · " + esc(x.by) : ""} · ${H.fmtT(x.at)}</small></div>`).join("")}</div>` : empty("Nothing yet."));
    },
    handoffs: () => card("Handoffs", "Work one department passes to another, and what came of it.", D.handoffs.length ? more("hand", [...D.handoffs].sort(byDate), 20, hand) : empty("None yet.")),
    insights: () => card("What buyers say", "Objections, needs and market facts that both sales and marketing use.", D.intel.length ? more("intel", [...D.intel].sort(byDate), 20, note) : empty("Nothing recorded yet.")) + card("Competitors", "Kept by marketing, used by sales.", MK?.competitors?.length ? MK.competitors.map((x) => `<div class="mk-i"><h3>${esc(x.name)}</h3><p class="meta">${esc(x.price || "")}</p>${x.answer ? `<p class="mk-text">Our answer: ${esc(x.answer)}</p>` : ""}</div>`).join("") : empty("None yet.")),
    reports: () => card("Reports", "From both departments.", [...D.reports, ...(MK?.reports || [])].sort(byDate).slice(0, all.rep ? 999 : 15).map(report).join("") || empty("None yet.")),
  };
  const hand = (x) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${esc(x.title)}</h3><div class="meta">${esc(x.from || "")} to ${esc(x.to || "")} · ${dm(x.date || x.created)}</div></div>${pill(x.status)}</div>${x.text ? text(x.text) : ""}${x.result ? `<p class="meta">Result: ${esc(x.result)}</p>` : ""}</div>`;

  function draw() {
    if (!D || !$("#sales-p")) return;
    const c = { approvals: waiting().length }, chips = (V, cur, k) => V.map(([id, t]) => `<button type="button" data-${k}="${id}" class="${id === cur ? "on" : ""}">${t}${c[id] ? `<b>${c[id]}</b>` : ""}</button>`).join("");
    $("#saViews").innerHTML = chips(VIEWS, view, "v"); $("#grViews").innerHTML = chips(GV, gview, "g");
    $("#saBody").innerHTML = PAGES[view](); $("#grBody").innerHTML = GROW[gview]();
  }
  window.SALES = {
    init(h) { H = h; shell(); if ($("#sales-p.on,#growth-p.on")) load(); },
    lead(l) { if (!H) return; $("#dOwner").insertAdjacentHTML("afterbegin", '<div class="card"><span class="own-badge">Owners only</span><h2>Whole customer history</h2><p class="sub">Website, messages, emails, calls, visits and payments in one place, and whether we may contact them now.</p><button class="btn ghost" id="saHist" type="button">Open it</button></div>'); $("#saHist").onclick = () => { $("#sheet .x").click(); openCustomer(l.id); }; },
  };
})();
