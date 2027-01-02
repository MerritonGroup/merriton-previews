// Owner deck: served only to head office (see netlify/edge-functions/hub-gate.js).
(function () {
  let H, R = null, busy = false, showAll = false;
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const NET_PER_SALE = 900 * 0.75 - (900 * 0.029 + 0.3); // Standard sale after 25% commission and Stripe fees
  const mon = (m) => new Date(m + "-15").toLocaleDateString([], { month: "short" });
  const monLong = (m) => new Date(m + "-15").toLocaleDateString([], { month: "long", year: "numeric" });

  function shell() {
    $("#ownerPanels").innerHTML = `
<section class="panel" id="team-p">
 <span class="own-badge">Owners only</span>
 <div class="kpis" id="tKpis"></div>
 <div class="card" id="launchCard"></div>
 <div class="card"><h2>Rep leaderboard</h2><p class="sub">Ranked by revenue collected, then wins, appointments and calls. Close rate is wins out of leads they've reached.</p>
  <div class="wrap"><table class="tbl" id="lbTbl"></table></div></div>
 <div class="card"><h2>Bonus program</h2><p class="sub">Monthly spiffs for paid closes: each tier pays once a month, on top of the 25% commission. Only sales marked as paid count. Reps see their progress only when it's switched on.</p>
  <label class="switch" style="margin-bottom:14px"><input type="checkbox" id="spOn"> Show the bonus tracker to reps</label>
  <div class="tiers" id="spTiers"></div>
  <div class="btnrow" style="margin-top:10px"><button class="btn ghost sm" id="spAdd" type="button">Add tier</button><button class="btn call" id="spSave" type="button">Save bonus program</button></div>
  <div id="spCost" style="margin-top:14px"></div></div>
 <div class="card"><h2>Lead distribution</h2><p class="sub">Leads go out best value first, evenly by count and value. Each active rep is topped up to 100 a week, every Monday at 6 a.m. and whenever new leads come in.</p>
  <div class="wrap"><table class="tbl" id="teamTbl"></table></div>
  <div class="btnrow" style="margin-top:14px"><button class="btn ghost" id="assignBtn" type="button">Share out unassigned leads now</button></div>
  <p class="sub" id="poolTxt" style="margin-top:10px"></p></div>
</section>
<section class="panel" id="revenue-p">
 <span class="own-badge">Owners only</span>
 <div class="kpis" id="rKpis"></div>
 <div class="card"><h2>Collected by month</h2><p class="sub">Payments marked as received, monthly plans included. Net is after rep commission, Stripe fees and bonuses.</p><div class="bars" id="rBars"></div>
  <div class="wrap" style="margin-top:16px"><table class="tbl" id="rMonths"></table></div></div>
 <div class="card"><h2>Waiting on payment</h2><p class="sub">Closed, but no payment marked yet. Open one to mark it paid once it shows in Stripe.</p><div id="rWait"></div></div>
 <div class="card"><h2>Payments received</h2><div class="wrap"><table class="tbl" id="rPaid"></table></div></div>
</section>`;
    $("#assignBtn").onclick = async () => {
      try { const d = await H.api("/assign", {}); const n = Object.values(d.assigned || {}).reduce((a, b) => a + b, 0);
        H.toast(n ? `${n} leads shared out` : "Everyone is at quota, paused, or no leads are waiting"); await H.refresh(); } catch (e) { H.toast(e.message); }
    };
    $("#spAdd").onclick = () => { const t = readTiers(); const last = t[t.length - 1] || { closes: 0, bonus: 200 }; t.push({ closes: last.closes + 10, bonus: last.bonus + 100 }); drawTiers(t); };
    $("#spSave").onclick = saveSpiffs;
  }

  async function load() {
    if (busy) return; busy = true;
    try { R = await H.api("/owner"); } catch (e) { H.toast(e.message); } finally { busy = false; }
    render();
  }

  function render() {
    if (!$("#team-p")) return;
    const { TEAM, LEADS, REQS } = H.state(), money = H.money, esc = H.esc;
    // distribution
    if (TEAM) {
      $("#teamTbl").innerHTML = "<tr><th>Rep</th><th></th><th class='num'>This week</th><th class='num'>Not called</th><th class='num'>Open</th><th class='num'>Avg value</th></tr>" +
        TEAM.map((r) => `<tr><td><b>${esc(r.rep)}</b>${r.paused ? ' <span class="stg off">Paused</span>' : ""}</td><td><button class="btn ghost sm" data-pause="${esc(r.rep)}" data-p="${r.paused ? 0 : 1}">${r.paused ? "Start leads" : "Pause leads"}</button></td><td class="num">${r.thisWeek} / ${r.quota}</td><td class="num">${r.uncalled}</td><td class="num">${r.open}</td><td class="num">${r.value}</td></tr>`).join("");
      $$("[data-pause]").forEach((b) => b.onclick = async () => { const p = b.dataset.p === "1";
        try { const d = await H.api("/rep-pause", { name: b.dataset.pause, paused: p }); H.toast(p ? `${d.name} paused, ${d.freed} leads back in the pool` : `${d.name} switched on, ${d.given} leads handed out`); await H.refresh(); } catch (e) { H.toast(e.message); } });
      const pool = LEADS.filter((l) => !l.rep && l.stage === "New" && !l.paused && !l.visit).length, us = LEADS.filter((l) => l.paused).length;
      const asks = (REQS || []).map((r) => `${r.rep} (${H.fmtT(r.at)})`).join(", ");
      $("#poolTxt").innerHTML = `${pool} unassigned leads waiting${us ? `, ${us} US leads paused` : ""}. ${LEADS.length} leads in total.` + (asks ? `<br><b>Asked for more leads:</b> ${esc(asks)}` : "");
    }
    if (!R) { $("#tKpis").innerHTML = $("#rKpis").innerHTML = '<p class="load">Loading…</p>'; return; }
    const cur = R.monthly[R.monthly.length - 1];
    const callsWk = R.reps.reduce((a, r) => a + r.callsWeek, 0), appts = R.reps.reduce((a, r) => a + r.appointments, 0);
    const la = R.launch;
    $("#launchCard").innerHTML = `<h2>Launch offer: ${la.used} of ${la.spots} taken</h2><p class="sub">The first three Standard buyers get six months of free small edits, up to two a month, and we may show their site. Spots are given out automatically when a Standard payment is marked.</p>` +
      (la.clients.length ? la.clients.map((c) => `<div class="payrow"><div><b>${c.n}. ${esc2(c.name)}</b><span>${c.ended ? `Ended ${c.endsAt}` : c.liveAt ? `${c.leftThisMonth} of 2 edits left this month. Runs to ${c.endsAt}` : "Site not live yet, so the six months haven't started"}</span></div><button class="btn ghost" type="button" data-launch="${esc2(c.id)}">Open</button></div>`).join("") : '<p class="empty">No launch customers yet.</p>');
    $$("[data-launch]").forEach((b) => (b.onclick = () => H.openLead(b.dataset.launch)));
    $("#tKpis").innerHTML = kpi("Paid closes", cur.sales, monLong(cur.month), 1) + kpi("Collected", money(cur.gross), "this month") + kpi("Calls", callsWk, "last 7 days") + kpi("Appointments", appts, "all time");
    // leaderboard
    $("#lbTbl").innerHTML = "<tr><th>#</th><th>Rep</th><th class='num'>Calls 7d</th><th class='num'>Appts</th><th class='num'>Won</th><th class='num'>Close rate</th><th class='num'>Paid</th><th class='num'>Revenue</th><th>Bonus this month</th></tr>" +
      (R.reps.length ? R.reps.map((r, i) => {
        const t = R.spiffs.tiers, nx = r.nextSpiff, goal = nx ? nx.closes : (t[t.length - 1] || {}).closes || 1;
        const pct = Math.min(100, Math.round((r.paidThisMonth / goal) * 100));
        return `<tr><td><span class="rank ${i === 0 && r.revenue > 0 ? "r1" : ""}">${i + 1}</span></td><td><b>${esc(r.rep)}</b><br><small style="color:var(--mut)">${r.leads} leads · ${r.uncalled} not called</small></td>
        <td class="num">${r.callsWeek}</td><td class="num">${r.appointments}</td><td class="num">${r.won}</td><td class="num">${r.reached ? r.closeRate + "%" : "–"}</td><td class="num">${r.paidCloses}</td><td class="num">${money(r.revenue)}</td>
        <td><small>${r.paidThisMonth} paid${r.spiffThisMonth ? ` · <b style="color:var(--amb)">${money(r.spiffThisMonth)} earned</b>` : ""}${nx ? ` · ${nx.toGo} to +${money(nx.bonus)}` : ""}</small><div class="prog"><i style="width:${pct}%"></i></div></td></tr>`;
      }).join("") : `<tr><td colspan="9" class="empty">No active reps yet.</td></tr>`);
    // bonus program
    if (!$("#spTiers").dataset.drawn) { $("#spOn").checked = !!R.spiffs.enabled; drawTiers(R.spiffs.tiers); $("#spTiers").dataset.drawn = 1; }
    // revenue
    $("#rKpis").innerHTML = kpi("Collected all time", money(R.all.gross), `${R.all.sales} paid sales`, 1) + kpi("This month", money(cur.gross), `${cur.sales} sales`) +
      kpi("Net to Merriton", money(cur.net), "this month, after costs") + kpi("Owed to reps", money(cur.commission + cur.spiffs), "commission + bonuses this month");
    const max = Math.max(1, ...R.monthly.map((m) => m.gross));
    $("#rBars").innerHTML = R.monthly.map((m) => `<div class="barrow"><span>${mon(m.month)}</span><div class="track"><div class="fill" style="width:${(m.gross / max) * 100}%"></div></div><span class="v">${money(m.gross)}</span></div>`).join("");
    $("#rMonths").innerHTML = "<tr><th>Month</th><th class='num'>Sales</th><th class='num'>Collected</th><th class='num'>Monthly plans</th><th class='num'>Commission</th><th class='num'>Stripe fees</th><th class='num'>Bonuses</th><th class='num'>Net</th></tr>" +
      [...R.monthly].reverse().map((m) => `<tr><td>${monLong(m.month)}</td><td class="num">${m.sales}</td><td class="num">${money(m.gross)}</td><td class="num">${money(m.care)}</td><td class="num">${money(m.commission)}</td><td class="num">${money(m.fees)}</td><td class="num">${money(m.spiffs)}</td><td class="num"><b>${money(m.net)}</b></td></tr>`).join("");
    $("#rWait").innerHTML = R.awaiting.length ? R.awaiting.map((a) => `<div class="row" data-id="${esc(a.id)}"><div class="grow"><h3>${esc(a.name)}</h3><div class="meta">${esc(a.rep || "No rep")}</div></div><span class="stg" data-s="Won">Won</span><button class="btn ghost sm" type="button">Mark paid</button></div>`).join("") : '<p class="empty">Nothing waiting.</p>';
    $$("#rWait .row").forEach((r) => r.onclick = () => H.openLead(r.dataset.id));
    $("#rPaid").innerHTML = R.paid.length ? "<tr><th>Date</th><th>Client</th><th>Rep</th><th>Package</th><th class='num'>Amount</th></tr>" +
      R.paid.slice(0, showAll ? 1e9 : 15).map((p) => `<tr><td>${new Date(p.at).toLocaleDateString([], { month: "short", day: "numeric", year: "2-digit" })}</td><td>${esc(p.name)}</td><td>${esc(p.rep)}</td><td>${esc(p.package || "")}</td><td class="num">${money(p.amount)}</td></tr>`).join("") +
      (R.paid.length > 15 && !showAll ? `<tr><td colspan="5"><button class="btn ghost sm" type="button" id="rAll">Show all ${R.paid.length} payments</button></td></tr>` : "") : '<tr><td class="empty">No payments marked yet. First one is the hardest.</td></tr>';
    const all = $("#rAll"); if (all) all.onclick = () => { showAll = true; render(); };
  }
  const kpi = (label, val, small, hl) => `<div class="kpi ${hl ? "hl" : ""}"><span>${label}</span><b>${val}</b><small>${small}</small></div>`;

  // ----- bonus tiers -----
  function drawTiers(t) {
    $("#spTiers").innerHTML = t.map((x, i) => `<div class="tierrow"><label>Paid closes in a month<input type="number" min="1" data-k="closes" value="${x.closes}"></label><label>Bonus ($)<input type="number" min="0" step="50" data-k="bonus" value="${x.bonus}"></label><div style="font-size:12px;color:var(--mut);padding-bottom:12px" class="tcost"></div><button class="btn ghost sm" data-del="${i}" type="button" style="margin-bottom:6px">Remove</button></div>`).join("");
    $$("#spTiers input").forEach((inp) => inp.oninput = cost);
    $$("[data-del]").forEach((b) => b.onclick = () => { const t2 = readTiers(); t2.splice(Number(b.dataset.del), 1); drawTiers(t2); });
    cost();
  }
  function readTiers() { return $$("#spTiers .tierrow").map((r) => ({ closes: Number(r.querySelector("[data-k=closes]").value) || 0, bonus: Number(r.querySelector("[data-k=bonus]").value) || 0 })); }
  function cost() {
    const t = readTiers().filter((x) => x.closes > 0).sort((a, b) => a.closes - b.closes);
    let total = 0;
    const rows = t.map((x) => { total += x.bonus; const net = x.closes * NET_PER_SALE, pct = (total / net) * 100;
      return `<tr><td>${x.closes} paid closes</td><td class="num">${H.money(x.closes * 900)}</td><td class="num">${H.money(net)}</td><td class="num">${H.money(total)}</td><td class="num" style="color:${pct > 6 ? "var(--red)" : pct > 4.5 ? "var(--amb)" : "var(--grn)"}">${pct.toFixed(1)}%</td></tr>`; });
    $("#spCost").innerHTML = t.length ? `<p class="sub" style="margin:0 0 6px">What it costs (Standard $900 sales, net after 25% commission and Stripe fees, about ${H.money(NET_PER_SALE)} a sale):</p>
      <div class="wrap"><table class="tbl"><tr><th>Rep reaches</th><th class="num">Sales</th><th class="num">Net to us</th><th class="num">Bonus paid</th><th class="num">Share of net</th></tr>${rows.join("")}</table></div>
      <p class="sub" style="margin:8px 0 0;font-size:12px">Green is under 4.5% of net, amber up to 6%, red above. Premium sales make it cheaper.</p>` : "";
  }
  async function saveSpiffs() {
    try { const d = await H.api("/spiffs", { enabled: $("#spOn").checked, tiers: readTiers() }); H.toast(d.enabled ? "Bonus program saved and shown to reps" : "Bonus program saved (hidden from reps)"); R && (R.spiffs = d); drawTiers(d.tiers); load(); }
    catch (e) { H.toast(e.message); }
  }

  // ----- lead page: payment received -----
  function lead(l) {
    const box = $("#dOwner"), money = H.money;
    const day = (d) => new Date(d).toLocaleDateString([], { month: "long", day: "numeric" });
    const got = (p, name, id) => `<div class="card" style="border-color:rgba(74,222,128,.35)"><span class="own-badge">Owners only</span><h2>${name} payment received</h2>
        <p class="sub" style="margin:6px 0 12px"><b style="color:var(--grn);font-family:var(--mono);font-size:20px">${money(p.amount)}</b> · ${day(p.at)} · credited to ${esc2(p.rep || "House")}</p>
        <button class="btn ghost sm" id="${id}" type="button">Remove payment mark</button></div>`;
    const packs = [!l.paid && ["Standard", 900], !l.paid && ["Website + CRM", 900], !l.paid && ["Everything", 1200], !l.paid && ["Premium", 1200], !l.setup && ["Google Setup", 450]].filter(Boolean);
    box.innerHTML = (l.paid ? got(l.paid, esc2(l.paid.package), "unpay") : "") + (l.setup ? got(l.setup, "Google Setup", "unsetup") : "") +
      (packs.length ? `<div class="card"><span class="own-badge">Owners only</span><h2>Mark ${l.paid || l.setup ? "another" : "a"} payment received</h2><p class="sub">Do this once the payment shows in Stripe. It counts toward revenue and commission. Websites also count toward the rep's bonus. Sold with a CRM? Enter the one-time part here, then record each $99 under Monthly plan payments.</p>
      <form id="payF"><div class="two"><label>Package<select name="package">${packs.map(([n, p]) => `<option value="${n}">${n} ${money(p)}</option>`).join("")}</select></label><label>Amount received<input name="amount" type="number" step="0.01" value="${packs[0][1]}"></label></div>
      <label>Date paid<input name="date" type="date" value="${today()}"></label><button class="btn call" type="submit">Mark paid</button></form></div>` : "") + (l.launch ? launchCard(l) : "") + (l.paid || l.setup ? careCard(l) : "");
    const lf = $("#launchF");
    if (lf) lf.onsubmit = (e) => { e.preventDefault(); pay(l.id, lf.liveAt ? { liveAt: lf.liveAt.value } : { note: lf.note.value }, "launch", "Saved"); };
    if ($("#launchUndo")) $("#launchUndo").onclick = () => pay(l.id, { undo: true }, "launch", "Last edit removed");
    if ($("#unpay")) $("#unpay").onclick = () => pay(l.id, { undo: true });
    if ($("#unsetup")) $("#unsetup").onclick = () => pay(l.id, { undo: true }, "setup");
    const f = $("#payF");
    if (f) {
      f.package.onchange = () => { f.amount.value = packs.find((x) => x[0] === f.package.value)[1]; };
      f.onsubmit = (e) => { e.preventDefault(); pay(l.id, { amount: f.amount.value, package: f.package.value, date: f.date.value }, f.package.value === "Google Setup" ? "setup" : "paid"); };
    }
    const c = $("#careF");
    if (c) {
      c.plan.onchange = () => { c.amount.value = c.plan.value; };
      c.onsubmit = (e) => { e.preventDefault(); care(l.id, { amount: c.amount.value, date: c.date.value, plan: c.plan.selectedOptions[0].textContent }); };
    }
    if ($("#careUndo")) $("#careUndo").onclick = () => care(l.id, { undo: true });
  }
  const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
  function launchCard(l) {
    const x = l.launch, month = today().slice(0, 7), n = x.edits.filter((e) => new Date(e.at).toLocaleDateString("en-CA", { timeZone: "America/Edmonton" }).slice(0, 7) === month).length;
    return `<div class="card"><span class="own-badge">Owners only</span><h2>Launch customer ${x.n} of 3</h2><p class="sub">Six months of free small edits, up to two a month, from the day their site goes live. ${x.liveAt ? `Live since ${x.liveAt}. ${n} of 2 used this month, ${x.edits.length} in total.` : ""}</p>
      <form id="launchF">${x.liveAt ? '<label>Free edit you did<input name="note" required placeholder="e.g. New hours for the holidays"></label><button class="btn call" type="submit">Log free edit</button>' : `<label>Day their site went live<input name="liveAt" type="date" required value="${today()}"></label><button class="btn call" type="submit">Start the six months</button>`}</form>${x.edits.length ? '<button class="btn ghost sm" id="launchUndo" type="button" style="margin-top:10px">Remove last edit</button>' : ""}</div>`;
  }
  function careCard(l) {
    const ps = l.care ? l.care.payments : [], n = ps.length, PLAN = [["Care Plus", 79], ["CRM plan", 99], ["Local SEO", 299]], of = (p) => p.plan || "Care Plus";
    const last = n ? of(ps[n - 1]) : !l.paid ? "Local SEO" : /CRM|Everything/.test(l.paid.package) ? "CRM plan" : "Care Plus", got = PLAN.map(([t]) => [ps.filter((p) => of(p) === t).length, t]).filter((x) => x[0]).map(([k, t]) => `${k} ${t} received, ${Math.max(0, 12 - k)} more earn commission.`).join(" ");
    return `<div class="card"><span class="own-badge">Owners only</span><h2>Monthly plan payments</h2>
      <p class="sub">${n ? got : "None yet. Record each monthly payment once it shows in Stripe. The first 12 earn the rep 25%."}</p>
      <form id="careF"><label>Plan<select name="plan">${PLAN.map(([t, p]) => `<option value="${p}"${last === t ? " selected" : ""}>${t}</option>`).join("")}</select></label><div class="two"><label>Amount before GST<input name="amount" type="number" step="0.01" value="${PLAN.find((x) => x[0] === last)[1]}"></label><label>Date paid<input name="date" type="date" value="${today()}"></label></div>
      <button class="btn call" type="submit">Record payment</button></form>${n ? '<button class="btn ghost sm" id="careUndo" type="button" style="margin-top:10px">Remove last payment</button>' : ""}</div>`;
  }
  async function care(id, body) {
    try { await H.api(`/lead/${id}/care`, body); H.toast(body.undo ? "Payment removed" : "Payment recorded"); await H.refresh(); load(); }
    catch (e) { H.toast(e.message); }
  }
  const esc2 = (s) => H.esc(s || "");
  async function pay(id, body, kind = "paid", msg = "") {
    try { await H.api(`/lead/${id}/${kind}`, body); H.toast(msg || (body.undo ? "Payment mark removed" : "Payment recorded 💰")); await H.refresh(); load(); }
    catch (e) { H.toast(e.message); }
  }

  window.OWNER = {
    init(h) { H = h; shell(); render(); load(); const s = document.createElement("script"); s.src = "/hub/owner-visits.js"; s.onload = () => window.VISITS.init(H); document.body.appendChild(s); const m = document.createElement("script"); m.src = "/hub/owner-marketing.js"; m.onload = () => window.MARKETING.init(H); document.body.appendChild(m); const x = document.createElement("script"); x.src = "/hub/owner-sales.js"; x.onload = () => window.SALES.init(H); document.body.appendChild(x);
      if (/^austin\b/i.test(H.state().ME.name)) { const f = document.createElement("script"); f.src = "/hub/owner-founder.js"; f.onload = () => window.FOUNDER.init(H); document.body.appendChild(f); } }, // Hot Work, Austin's own tab
    render() { if (H) render(); window.VISITS?.render(); window.FOUNDER?.render(); },
    lead(l) { if (H) { lead(l); window.SALES?.lead(l); } },
  };
  // the deck may already be built when this loads
})();
