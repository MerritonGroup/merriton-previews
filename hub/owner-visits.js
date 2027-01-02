// In-person visits: head office only. Loaded by owner.js, and the edge gate 404s it for reps.
(function () {
  let H, OFFICE = [], who = "", open = "", adding = false;
  const SITE = "https://merriton-previews.netlify.app", OPEN = new Set(["New", "Contacted", "Call back", "Appointment", "Demo sent"]);
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], esc = (s) => H.esc(s);
  const day = (n = 0) => new Date(Date.now() + n * 864e5).toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
  const place = (l) => { const a = l.address || l.name; return a.toLowerCase().includes(l.city.toLowerCase()) ? a : `${a}, ${l.city}`; };
  const maps = (ls) => "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + encodeURIComponent(place(ls[ls.length - 1])) + (ls.length > 1 ? "&waypoints=" + encodeURIComponent(ls.slice(0, -1).map(place).join("|")) : "");
  const OUT = [["Sold", "Sold", "🎉"], ["Showed their site", "Saw their site", "👀"], ["Come back", "Come back", "🔁"], ["Owner not in", "Owner not in", "🚪"], ["Shop closed", "Shop closed", "🔒"],
    ["Not interested", "Not interested", "✋"], ["Already has a website", "Has a site", "🌐"], ["Asked us not to come back", "Don't return", "⛔"]];
  const GOBACK = new Set(["Showed their site", "Come back", "Owner not in", "Shop closed"]);

  function shell() {
    $("[data-tab=today]").insertAdjacentHTML("afterend", '<button data-tab="visits" class="own">Visits</button>');
    $("#tabbar").style.gridTemplateColumns = `repeat(${$$("#tabbar button").length},1fr)`;
    $("#ownerPanels").insertAdjacentHTML("beforeend", `<section class="panel" id="visits-p">
 <style>
 .vs{border-top:1px solid var(--line);padding:16px 0}.vs:first-of-type{border-top:0}.vs-h{display:flex;gap:12px;align-items:flex-start}.vs-h .grow{flex:1;min-width:0;cursor:pointer}
 .vs-h h3{font-size:16px}.vs .meta{margin-top:3px}.vs .btnrow{margin-top:12px}.vs .btnrow .btn{flex:1 1 auto;min-height:44px}.vs form{margin-top:14px;padding-top:14px;border-top:1px dashed var(--line2)}
 .vs .outs{grid-template-columns:repeat(4,1fr)}.vs-n{font-family:var(--mono);font-weight:800;width:30px;height:30px;border-radius:9px;display:grid;place-items:center;flex:none;background:var(--amb-soft);color:var(--amb)}
 .vs-day{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:4px}.vs-say{padding-left:20px;display:grid;gap:10px;color:var(--ink2);margin-top:14px}.vs-sum{cursor:pointer;font-weight:800;font-size:18px}
 @media(max-width:700px){body:has(#visits-p.on) :is(.hero,.stats,#callGate){display:none!important}#vKpis{grid-template-columns:repeat(4,1fr);gap:6px}#vKpis .kpi{padding:10px 8px}#vKpis .kpi span{font-size:9px;letter-spacing:.3px}#vKpis .kpi b{font-size:20px}
 .vs .outs{grid-template-columns:repeat(2,1fr)}.vs .outs span{padding:11px 6px}}
 </style>
 <span class="own-badge">Head office only</span>
 <div class="kpis" id="vKpis"></div>
 <div class="btnrow" style="margin-bottom:14px"><div class="chips" id="vWho" style="margin:0;padding:0;flex:1"></div><button class="btn ghost" id="vAdd" type="button">Add a stop</button></div>
 <div id="vAddBox"></div><div id="vList"></div>
 <details class="card"><summary class="vs-sum">What to say</summary><ol class="vs-say">
  <li>“Hi, I'm <span id="vMe"></span>. I build websites for local businesses. You've got great reviews, but I couldn't find a website for you. Do you have one?” If they do, thank them and leave.</li>
  <li>“Can I show you what yours could look like? It takes a minute.” Tap <b>Make their site</b>, then hand them the phone.</li>
  <li>“What would you change?” Let them talk, and write it in the notes.</li>
  <li>“It's $900 one time, plus GST where it applies. Domain and the first year of hosting are included.<span id="vLaunch"></span> Want me to get it live?”</li>
  <li>Do they quote or book jobs and keep them on paper? Open the <a href="/crm-sample/" target="_blank" rel="noopener">CRM sample</a>. “With a matching CRM it's $900, then $99 a month. Your website requests land in it by themselves, and you can cancel any time.”</li>
  <li>If yes, tap <b>Take payment</b> and they pay by card. If not yet, ask when to drop back in.</li></ol>
  <p class="sub" style="margin:14px 0 0">Never promise more calls or a Google ranking. If a sign says no soliciting, skip that one.</p></details>
 <div class="card"><h2>Already visited</h2><div id="vDone" style="margin-top:8px"></div></div></section>`);
    $("#vMe").textContent = H.state().ME.name.split(" ")[0];
    $("#vAdd").onclick = () => { adding = !adding; drawAdd(); };
  }

  async function act(path, body, msg) {
    try { const d = await H.api("/visits/" + path, body || {}); if (msg) H.toast(msg); await H.refresh(); return d; }
    catch (e) { H.toast(e.message); return null; }
  }

  function render() {
    if (!H || !$("#visits-p")) return;
    const t = day(), all = H.state().LEADS.filter((l) => l.visit);
    const logs = all.flatMap((l) => (l.history || []).filter((h) => h.type === "visit" && h.outcome));
    const today = logs.filter((h) => new Date(h.at).toLocaleDateString("en-CA", { timeZone: "America/Edmonton" }) === t).length;
    const todo = all.filter((l) => !l.visit.done && OPEN.has(l.stage)), mine = todo.filter((l) => !who || !l.visit.by || l.visit.by === who);
    const kpi = (n, v) => `<div class="kpi"><span>${n}</span><b>${v}</b></div>`;
    $("#vKpis").innerHTML = kpi("To visit", todo.length) + kpi("Visited today", today) + kpi("Visits logged", logs.length) + kpi("Sold", all.filter((l) => l.stage === "Won").length);
    $("#vWho").innerHTML = ["", ...OFFICE].map((n) => `<button type="button" class="${n === who ? "on" : ""}" data-w="${esc(n)}">${n ? esc(n.split(" ")[0]) : "Everyone"}</button>`).join("");
    $$("#vWho button").forEach((b) => b.onclick = () => { who = b.dataset.w; render(); });
    const by = (a, b) => (a.visit.date || "9").localeCompare(b.visit.date || "9") || a.visit.order - b.visit.order;
    const groups = new Map();
    for (const l of mine.sort(by)) { const d = l.visit.date, k = !d ? "No date yet" : d < t ? "Missed, pick a new day" : d === t ? "Today" : d === day(1) ? "Tomorrow" : new Date(d + "T12:00:00").toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" }); groups.has(k) ? groups.get(k).push(l) : groups.set(k, [l]); }
    // Google Maps takes 10 stops in one route
    $("#vList").innerHTML = [...groups].map(([k, ls]) => `<div class="card"><div class="vs-day"><h2>${k} (${ls.length})</h2>${ls[0].visit.date && ls[0].visit.date >= t ? `<a class="btn call" target="_blank" rel="noopener" href="${esc(maps(ls.slice(0, 10)))}">${ls.length > 10 ? "Route, first 10" : "Open route"}</a>` : ""}</div>${ls.map(stop).join("")}</div>`).join("") ||
      '<div class="card"><p class="empty">No visits planned. Tap Add a stop to pick a lead or add a business you spotted.</p></div>';
    const done = all.filter((l) => !todo.includes(l)).sort((a, b) => (b.visit.last || "").localeCompare(a.visit.last || ""));
    $("#vDone").innerHTML = done.length ? done.slice(0, 40).map((l) => `<div class="row" data-id="${esc(l.id)}"><div class="grow"><h3>${esc(l.name)}</h3><div class="meta">${esc(l.visit.outcome || "")}${l.visit.last ? " · " + H.fmtT(l.visit.last) : ""}</div></div><span class="stg" data-s="${esc(l.stage)}">${esc(l.stage)}</span></div>`).join("") : '<p class="empty">Finished visits show up here.</p>';
    $$("#vDone .row").forEach((r) => r.onclick = () => H.openLead(r.dataset.id));
    bind();
  }

  function stop(l, i) {
    const v = l.visit, url = `${SITE}/${encodeURIComponent(l.demo)}/`, note = v.n ? (l.history || []).find((h) => h.type === "visit" && h.outcome) : null;
    return `<div class="vs" data-id="${esc(l.id)}"><div class="vs-h"><span class="vs-n">${i + 1}</span><div class="grow" data-a="open"><h3>${esc(l.name)}</h3>
      <div class="meta">${esc(l.address || l.city)}</div><div class="meta">${l.rating ? `${l.rating}★ (${l.reviews || 0})` : ""}${v.hours ? `<span>${esc(v.hours)}</span>` : ""}${v.by ? `<span>${esc(v.by.split(" ")[0])}</span>` : ""}</div>
      ${note ? `<div class="meta">Last time: ${esc(note.outcome)}${note.note ? ". " + esc(note.note) : ""}</div>` : ""}</div>${i ? '<button class="btn ghost sm" type="button" data-a="up" aria-label="Move up">↑</button>' : ""}</div>
      <div class="btnrow"><a class="btn ghost" target="_blank" rel="noopener" href="${esc(maps([l]))}">Directions</a>${l.demo ? `<a class="btn ghost" target="_blank" rel="noopener" href="${esc(url)}">Show their site</a><button class="btn ghost" type="button" data-a="copy" data-u="${esc(url)}">Copy link</button><a class="btn ghost" target="_blank" rel="noopener" href="${SITE}/buy/?site=${encodeURIComponent(l.demo)}">Take payment</a>` : '<button class="btn ghost" type="button" data-a="make">Make their site</button>'}
      <button class="btn call" type="button" data-a="log">${open === l.id ? "Close" : "Log visit"}</button></div>${open === l.id ? form(l) : ""}</div>`;
  }
  function form(l) {
    return `<form data-f="log"><div class="outs">${OUT.map(([v, n, i]) => `<label><input type="radio" name="outcome" value="${esc(v)}" required><span><i>${i}</i>${esc(n)}</span></label>`).join("")}</div>
      <div class="more" data-m="back"><label>Go back on <small>optional</small><input type="date" name="backDate" min="${day()}"></label></div>
      <div class="more" data-m="sold"><label>Package<select name="package"><option>Standard $900</option><option>Website + CRM $900, then $99/month</option><option>Everything $1,200, then $99/month</option><option>Premium $1,200</option></select></label></div>
      <div class="two"><label>Owner's name<input name="ownerName" autocomplete="off" value="${esc(l.ownerName)}"></label><label>Owner's email <small>only if they said yes</small><input name="ownerEmail" type="email" autocomplete="off" value="${esc(l.ownerEmail)}"></label></div>
      <label>Notes<textarea name="notes" rows="2" placeholder="Changes they want, best time to come back"></textarea></label><button class="btn big" type="submit">Save visit</button></form>
      <form data-f="plan"><div class="two"><label>Move to another day<input type="date" name="date" value="${esc(l.visit.date)}"></label><label>Who's going<select name="by"><option value="">Either of us</option>${OFFICE.map((n) => `<option${n === l.visit.by ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label></div>
      <div class="btnrow"><button class="btn ghost" type="submit">Save plan</button><button class="btn ghost" type="button" data-a="remove">Take off visits</button></div></form>`;
  }
  function bind() {
    $$("#vList .vs").forEach((el) => {
      const id = el.dataset.id, l = H.state().LEADS.find((x) => x.id === id), on = (a, f) => el.querySelectorAll(`[data-a=${a}]`).forEach((b) => b.onclick = () => f(b));
      on("open", () => H.openLead(id));
      on("up", () => act(id + "/up"));
      on("log", () => { open = open === id ? "" : id; render(); });
      on("copy", (b) => navigator.clipboard?.writeText(b.dataset.u).then(() => H.toast("Link copied"), () => prompt("Copy this link", b.dataset.u)));
      on("make", async (b) => { b.disabled = true; b.textContent = "Making it…";
        try { await H.api("/demo", { business: l.name, phone: l.phone, town: l.city, trade: l.trade }); H.toast("Their site is ready. Tap Show their site."); await H.refresh(); }
        catch (e) { H.toast(e.message); b.disabled = false; b.textContent = "Make their site"; } });
      let sure = false;
      on("remove", (b) => { if (!sure) { sure = true; b.textContent = l.stage === "New" ? "Sure? Reps can get it" : "Sure?"; return; } open = ""; act(id + "/remove", {}, "Taken off visits"); });
      const lf = el.querySelector("[data-f=log]"), pf = el.querySelector("[data-f=plan]");
      if (!lf) return;
      const send = async (f, path, msg) => { const b = f.querySelector("[type=submit]"); b.disabled = true; const keep = open; open = ""; if (!(await act(path, Object.fromEntries(new FormData(f)), msg))) { open = keep; b.disabled = false; } };
      lf.onchange = () => { const o = lf.outcome.value; lf.querySelector("[data-m=back]").classList.toggle("on", GOBACK.has(o)); lf.querySelector("[data-m=sold]").classList.toggle("on", o === "Sold"); };
      lf.onsubmit = (e) => { e.preventDefault(); send(lf, id + "/log", lf.outcome.value === "Sold" ? "Sold! Nice work. 🎉" : "Visit saved"); };
      pf.onsubmit = (e) => { e.preventDefault(); send(pf, id + "/plan", "Plan saved"); };
    });
  }

  function drawAdd() {
    const box = $("#vAddBox"); $("#vAdd").textContent = adding ? "Cancel" : "Add a stop";
    if (!adding) { box.innerHTML = ""; return; }
    const pick = H.state().LEADS.filter((l) => !l.rep && (!l.paused || l.region === "AB") && OPEN.has(l.stage) && (!l.visit || l.visit.done)), label = (l) => `${l.name}, ${l.city}`;
    box.innerHTML = `<div class="card"><h2>Add a stop</h2><p class="sub">Pick an unassigned lead, or type a business you spotted. Reps won't get it while it's on your visits.</p><form id="vNew">
      <label>Shop<input name="name" list="vNames" required autocomplete="off" placeholder="Start typing a name or town"></label><datalist id="vNames">${pick.map((l) => `<option value="${esc(label(l))}">`).join("")}</datalist>
      <div class="more" id="vMore"><div class="two"><label>Phone<input name="phone" type="tel" placeholder="403-555-0123"></label><label>Town<input name="city" placeholder="Calgary"></label></div>
      <label>Street address<input name="address"></label><label>Industry<select name="trade"><option>Plumbing &amp; heating</option><option>HVAC</option><option>Electrical</option><option>Roofing &amp; exteriors</option><option>Landscaping &amp; snow</option><option>Auto repair</option><option>Mobile detailing</option><option>Cleaning</option><option>Painting</option><option>Moving &amp; junk removal</option><option>Hair &amp; beauty</option><option>Pet grooming</option><option>Fitness &amp; training</option><option>Photography</option><option>Real estate</option><option>Dental office</option><option>Health &amp; wellness</option><option>Professional services</option><option>Other</option></select></label></div>
      <div class="two"><label>Day <small>optional</small><input type="date" name="date" min="${day()}" value="${day()}"></label><label>Who's going<select name="by"><option value="">Either of us</option>${OFFICE.map((n) => `<option>${esc(n)}</option>`).join("")}</select></label></div>
      <button class="btn big" type="submit">Add stop</button></form></div>`;
    const f = $("#vNew"), found = () => pick.find((l) => label(l).toLowerCase() === f.elements.name.value.trim().toLowerCase());
    f.oninput = () => $("#vMore").classList.toggle("on", f.elements.name.value.trim().length > 1 && !found());
    f.onsubmit = async (e) => { e.preventDefault(); const b = f.querySelector("[type=submit]"), hit = found(), d = Object.fromEntries(new FormData(f)); b.disabled = true;
      if (await act("add", hit ? { id: hit.id, date: d.date, by: d.by } : d, "Stop added")) { adding = false; drawAdd(); } else b.disabled = false; };
  }

  window.VISITS = {
    init(h) { H = h; shell(); render(); H.api("/visits").then((d) => { OFFICE = d.office || []; if (d.launchLeft > 0) $("#vLaunch").textContent = " We're new, so our first three customers also get six months of small edits free, up to two a month, if we can show your site as an example."; render(); }).catch((e) => H.toast(e.message)); },
    render,
  };
})();
