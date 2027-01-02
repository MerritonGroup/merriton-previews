// Calendar tab: booked appointments, plus the follow-ups that already have a date in the CRM. Loaded by app.js right after login,
// because Hot Work, the lead sheet and Today book from it too. Rules and storage: netlify/lib/appts.mjs.
(function () {
  // Alberta is on UTC-6 all year. Worked out by hand because some devices still have old time zone data and run an hour behind.
  const OFF = -6 * 36e5, DAY = 864e5, HR = 60; // HR: pixels per hour in the day and week grids
  const OPEN = new Set(["New", "Contacted", "Call back", "Appointment", "Demo sent"]), OUT = [["Went well", "👍"], ["Sold", "🎉"], ["Not interested", "✋"], ["No-show", "👻"]];
  const $ = (s) => document.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const pad = (n) => String(n).padStart(2, "0"), esc = (s) => H.esc(s), tel = (p) => "+1" + String(p).replace(/\D/g, "").slice(-10), digits = (p) => String(p || "").replace(/\D/g, "").slice(-10);
  const dayOf = (ms) => new Date(ms + OFF).toISOString().slice(0, 10), minOf = (ms) => { const d = new Date(ms + OFF); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
  const today = () => dayOf(Date.now()), add = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * DAY).toISOString().slice(0, 10), toMs = (d, m) => Date.parse(d + "T00:00:00Z") - OFF + m * 6e4;
  const clock = (m) => `${Math.floor(m / 60) % 12 || 12}:${pad(m % 60)} ${m % 1440 < 720 ? "AM" : "PM"}`, hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`, mins = (t) => { const [h, m] = t.split(":"); return h * 60 + +m; };
  const dl = (d, o) => new Date(d + "T12:00:00Z").toLocaleDateString("en-US", { timeZone: "UTC", ...o });
  const dayName = (d) => (d === today() ? "Today" : d === add(today(), 1) ? "Tomorrow" : d === add(today(), -1) ? "Yesterday" : ""), long = (d) => [dayName(d), dl(d, { weekday: "long", month: "long", day: "numeric" })].filter(Boolean).join(", ");
  const st = (a) => Date.parse(a.at), en = (a) => st(a) + a.mins * 6e4, when = (a) => `${dl(dayOf(st(a)), { weekday: "short", month: "short", day: "numeric" })} at ${clock(minOf(st(a)))}`;
  const first = (n) => String(n || "").split(" ")[0], phone = matchMedia("(max-width:700px)");
  let H, view = "", at = "", person = "", openId = "", B = null;

  const S = () => H.state(), deck = () => S().ME.admin || !!S().ME.founder, full = () => S().ME.admin || S().ME.founder === "all";
  const may = (a) => full() || a.who === S().ME.name, seen = (x) => !person || x === person;
  const list = () => S().APPTS.filter((a) => seen(a.who)).sort((a, b) => a.at.localeCompare(b.at));
  const live = (a) => a.status !== "cancelled", waiting = () => list().filter((a) => a.status === "booked" && en(a) < Date.now());
  // Follow-ups and visits with a date, leaving out a lead whose appointment is already shown that day
  function follows(d) {
    const has = new Set(S().APPTS.filter((a) => live(a) && a.leadId).map((a) => a.leadId + dayOf(st(a))));
    return S().LEADS.filter((l) => OPEN.has(l.stage) && seen(l.rep || "") && dateOf(l) === d && !has.has(l.id + d)).sort((a, b) => b.value - a.value);
  }
  const dateOf = (l) => l.nextDate || (l.visit && !l.visit.done && l.visit.date) || "";

  function shell() {
    $("#cal-p").innerHTML = `<div id="apWait"></div><div class="card"><div class="ap-top"><h2>Calendar</h2><button class="btn call" type="button" id="apNew">Book</button></div>
      <div class="ap-bar"><div class="ap-seg" role="group" aria-label="View">${[["list", "Upcoming"], ["day", "Day"], ["week", "Week"]].map(([k, n]) => `<button type="button" data-v="${k}">${n}</button>`).join("")}</div>
      <div class="ap-nav"><button class="btn ghost" type="button" data-go="-1" aria-label="Back">‹</button><button class="btn ghost" type="button" data-go="0">Today</button><button class="btn ghost" type="button" data-go="1" aria-label="Forward">›</button></div></div>
      <div class="chips" id="apWho"></div><h3 class="ap-label" id="apLabel"></h3><div id="apBody"></div><p class="ap-tz">All times are Alberta time.</p></div>`;
    document.body.insertAdjacentHTML("beforeend", '<div class="sheet" id="apSheet"><div class="bg" data-x></div><div class="pnl" role="dialog" aria-modal="true" aria-labelledby="apTitle"><div class="hd"><div><h2 id="apTitle"></h2><p id="apSub"></p></div><button class="x" type="button" data-x>Close</button></div><div class="body" id="apIn"></div></div></div>');
    $("#apNew").onclick = () => book(view === "list" ? {} : { date: at > today() ? at : "" });
    $$("[data-v]", $("#cal-p")).forEach((b) => b.onclick = () => { view = b.dataset.v; try { localStorage.setItem("mhub_cal", view); } catch {} render(); });
    $$("[data-go]", $("#cal-p")).forEach((b) => b.onclick = () => { const n = +b.dataset.go; at = n ? add(at, n * (view === "week" ? 7 : 1)) : today(); render(); });
    $$("[data-x]", $("#apSheet")).forEach((b) => b.onclick = close);
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && $("#apSheet.on")) { e.stopImmediatePropagation(); close(); } }, true);
    $("#tabbar").addEventListener("click", (e) => { if (e.target.closest("button")?.dataset.tab === "cal") reload(); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { $("#cal-p.on") ? reload() : render(); } });
    phone.addEventListener("change", render);
    setInterval(() => { if (!document.hidden) render(); }, 6e4);
  }
  const reload = () => H.api("/appts").then((d) => H.setAppts(d.appts, d.bookFor)).catch((e) => H.toast(e.message));

  // ----- the tab -----
  function render() {
    if (!H) return;
    const t = today(), todays = S().APPTS.filter((a) => live(a) && dayOf(st(a)) === t && (S().ME.admin || a.who === S().ME.name)).sort((a, b) => a.at.localeCompare(b.at));
    $("#todayAppts").innerHTML = todays.length ? `<div class="card"><h2>Today's appointments</h2><div style="margin-top:8px">${todays.map(item).join("")}</div></div>` : "";
    const names = [...new Set([...S().BOOKFOR, ...S().APPTS.map((a) => a.who)])];
    $("#apWho").hidden = !deck() || names.length < 2;
    $("#apWho").innerHTML = ["", ...names].map((n) => `<button type="button" class="${n === person ? "on" : ""}" data-n="${esc(n)}">${n ? esc(first(n)) : "Everyone"}</button>`).join("");
    $$("#apWho button").forEach((b) => b.onclick = () => { person = b.dataset.n; render(); });
    const w = waiting();
    $("#apWait").innerHTML = w.length ? `<div class="card ap-wait"><h2>How did ${w.length > 1 ? "these" : "it"} go?</h2>${w.slice(-10).map(item).join("")}</div>` : "";
    $$("[data-v]", $("#cal-p")).forEach((b) => { b.classList.toggle("on", b.dataset.v === view); b.setAttribute("aria-pressed", b.dataset.v === view); });
    $(".ap-nav").hidden = view === "list";
    $("#apLabel").hidden = view === "list";
    if (view === "list") $("#apBody").innerHTML = agenda();
    else if (view === "day") { $("#apLabel").textContent = long(at); $("#apBody").innerHTML = grid([at]) + followBox(at, true); }
    else { const m = add(at, -((new Date(at + "T12:00:00Z").getUTCDay() + 6) % 7)), days = Array.from({ length: 7 }, (_, i) => add(m, i));
      $("#apLabel").textContent = `${dl(days[0], { month: "short", day: "numeric" })} to ${dl(days[6], { month: "short", day: "numeric" })}`;
      $("#apBody").innerHTML = phone.matches ? days.map((d) => dayBlock(d, d >= t)).join("") : `<div class="ap-wk">${grid(days)}</div>`; }
    bind($("#cal-p")); bind($("#todayAppts"));
  }
  function bind(root) {
    $$("[data-ap]", root).forEach((b) => b.onclick = (e) => { e.stopPropagation(); detail(b.dataset.ap); });
    $$("[data-lead]", root).forEach((b) => b.onclick = () => H.openLead(b.dataset.lead));
    $$("[data-day]", root).forEach((b) => b.onclick = (e) => { e.stopPropagation(); at = b.dataset.day; view = "day"; render(); });
    $$(".ap-col", root).forEach((c) => c.onclick = (e) => { const m = Math.floor((e.clientY - c.getBoundingClientRect().top) / HR * 2) * 30 + +c.dataset.from, d = c.dataset.d; if (toMs(d, m + 30) > Date.now()) book({ date: d, time: hhmm(Math.min(m, 1410)) }); });
  }
  const tag = (a) => a.status === "cancelled" ? '<span class="stg off">Cancelled</span>' : a.status === "done" ? `<span class="stg" ${a.outcome === "Sold" ? 'data-s="Won"' : a.outcome === "Went well" ? "" : 'data-s="Lost"'}>${esc(a.outcome)}</span>` : en(a) < Date.now() ? '<span class="stg" data-s="Call back">Update it</span>' : st(a) <= Date.now() ? '<span class="stg" data-s="Won">Now</span>' : "";
  const item = (a) => `<button type="button" class="ap-item ${a.status}" data-ap="${a.id}"><time>${clock(minOf(st(a)))}<small>${a.mins} min</small></time><span class="grow"><b>${esc(a.name)}</b><small>${[dayOf(st(a)) < today() && dl(dayOf(st(a)), { month: "short", day: "numeric" }), a.how, a.owner, a.city, deck() && first(a.who)].filter(Boolean).map(esc).join(" · ")}</small></span>${tag(a)}</button>`;
  function followBox(d, open) {
    const f = follows(d); if (!f.length) return "";
    return `<details class="ap-fol"${open && f.length < 9 ? " open" : ""}><summary>${f.length} follow-up${f.length > 1 ? "s" : ""}</summary>${f.slice(0, 60).map((l) => `<button type="button" class="ap-item" data-lead="${esc(l.id)}"><span class="grow"><b>${esc(l.name)}</b><small>${[l.nextAction || (l.nextDate ? "Follow up" : "In-person visit"), l.city, deck() && l.rep && first(l.rep)].filter(Boolean).map(esc).join(" · ")}</small></span></button>`).join("")}${f.length > 60 ? `<p class="sub">And ${f.length - 60} more in My leads, sorted by follow-up date.</p>` : ""}</details>`;
  }
  function dayBlock(d, always) {
    const a = list().filter((x) => live(x) && dayOf(st(x)) === d), f = followBox(d);
    if (!a.length && !f && !always) return "";
    return `<section class="ap-d${d === today() ? " now" : ""}"><h3>${long(d)}</h3>${a.map(item).join("") || (f && d !== today() ? "" : `<p class="ap-none">${d === today() ? "No appointments today." : "Nothing booked."}</p>`)}${f}</section>`;
  }
  function agenda() {
    const t = today(), ds = new Set([t]);
    list().forEach((a) => { if (live(a) && dayOf(st(a)) > t) ds.add(dayOf(st(a))); });
    S().LEADS.forEach((l) => { const d = dateOf(l); if (OPEN.has(l.stage) && seen(l.rep || "") && d > t && d <= add(t, 30)) ds.add(d); });
    const late = S().LEADS.filter((l) => OPEN.has(l.stage) && seen(l.rep || "") && l.nextDate && l.nextDate < t).length;
    return [...ds].sort().map((d) => dayBlock(d)).join("") + (late ? `<p class="sub" style="margin:16px 0 0">${late} overdue follow-up${late > 1 ? "s are" : " is"} on the Today tab.</p>` : "");
  }
  function grid(days) {
    const per = days.map((d) => list().filter((a) => live(a) && dayOf(st(a)) === d)), all = per.flat();
    const from = Math.min(8, ...all.map((a) => Math.floor(minOf(st(a)) / 60))), to = Math.min(24, Math.max(18, ...all.map((a) => Math.ceil((minOf(st(a)) + a.mins) / 60)))), now = Date.now(), px = (m) => (m / 60 - from) * HR;
    const hours = Array.from({ length: to - from }, (_, i) => from + i);
    const heads = days.length > 1 ? `<div class="ap-heads"><i></i>${days.map((d) => `<button type="button" data-day="${d}" class="${d === today() ? "now" : ""}">${dl(d, { weekday: "short" })}<b>${+d.slice(8)}</b><small>${follows(d).length ? `${follows(d).length} follow-up${follows(d).length > 1 ? "s" : ""}` : ""}</small></button>`).join("")}</div>` : "";
    return `${heads}<div class="ap-grid" style="--n:${days.length};height:${hours.length * HR}px"><div class="ap-hrs">${hours.map((h) => `<span style="top:${(h - from) * HR}px">${h % 12 || 12} ${h < 12 ? "AM" : "PM"}</span>`).join("")}</div>${days.map((d, i) => {
      const placed = lanes(per[i]);
      return `<div class="ap-col${d === today() ? " now" : ""}" data-d="${d}" data-from="${from * 60}" title="Click a time to book it">${placed.map(({ a, lane, of }) => `<button type="button" class="ap-ev ${a.status}" data-ap="${a.id}" title="${esc(`${clock(minOf(st(a)))} ${a.name}, ${a.who}`)}" style="top:${px(minOf(st(a)))}px;height:${Math.max(24, a.mins / 60 * HR - 2)}px;left:${lane / of * 100}%;width:calc(${100 / of}% - 3px)"><b>${esc(a.name)}</b> ${clock(minOf(st(a))).replace(":00", "")}${deck() ? ` ${esc(first(a.who))}` : ""}</button>`).join("")}${d === today() && minOf(now) >= from * 60 && minOf(now) < to * 60 ? `<i class="ap-line" style="top:${px(minOf(now))}px"></i>` : ""}</div>`; }).join("")}</div>`;
  }
  // Side by side when they overlap on screen. A short one is drawn 24 minutes tall at least.
  function lanes(a) {
    const out = []; let group = [], until = 0;
    const flush = () => { const of = Math.max(0, ...group.map((g) => g.lane)) + 1; group.forEach((g) => out.push({ ...g, of })); group = []; };
    for (const x of a) { const s = st(x), e = s + Math.max(x.mins, 25) * 6e4; if (s >= until) flush(); let lane = 0; while (group.some((g) => g.lane === lane && g.e > s)) lane++; group.push({ a: x, lane, e }); until = Math.max(until, e); }
    flush(); return out;
  }

  // ----- sheet -----
  function sheet(title, sub, html) { $("#apTitle").textContent = title; $("#apSub").textContent = sub; $("#apIn").innerHTML = html; $("#apSheet").classList.add("on"); $("#apSheet .pnl").scrollTop = 0; document.body.style.overflow = "hidden"; }
  function close() { $("#apSheet").classList.remove("on"); openId = ""; B = null; if (!$("#sheet.on")) document.body.style.overflow = ""; }
  const gcal = (a) => "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(`${a.name} (Merriton)`) + "&dates=" + [st(a), en(a)].map((x) => new Date(x).toISOString().replace(/[-:]|\.\d{3}/g, "")).join("/") +
    "&details=" + encodeURIComponent([`${clock(minOf(st(a)))} Alberta time, ${a.mins} minutes, ${a.how.toLowerCase()}`, a.owner && `Owner: ${a.owner}`, a.phone && `Phone: ${a.phone}`, a.notes].filter(Boolean).join("\n"));

  // The text a person sends the owner themselves, from their own phone. Nothing here sends anything.
  function confirmText(a) {
    const me = first(S().ME.name), own = a.who === S().ME.name, them = own ? "I'll" : `${first(a.who)} will`, day = dl(dayOf(st(a)), { weekday: "long", month: "long", day: "numeric" });
    const then = { Phone: `${them} give you a call then`, Video: `${them} send you the video link before then`, "In person": `${them} come by then` }[a.how] || `${them} talk to you then`;
    return `Hey${a.owner ? ` ${first(a.owner)}` : ""}, it's ${me} with Merriton. Just confirming we're set for ${day} at ${clock(minOf(st(a)))} Alberta time. ${then}, and it should only take about ${a.mins} minutes. If something comes up, text me back.`;
  }
  function detail(id, fresh) {
    const a = S().APPTS.find((x) => x.id === id); if (!a) return; openId = id; B = null;
    const l = a.leadId && S().LEADS.find((x) => x.id === a.leadId), mine = may(a), on = a.status === "booked", begun = st(a) <= Date.now() + 9e5, g = (k, v) => v ? `<div class="${v.length > 40 ? "full" : ""}"><span>${k}</span>${esc(v)}</div>` : "";
    sheet(a.name, when(a), `${fresh ? '<p class="ap-ok">Booked. It\'s on the calendar.</p>' : ""}
      <div class="bar3">${a.phone && H.canCall() && on ? `<a class="btn call" href="tel:${tel(a.phone)}">Call</a>` : ""}${l ? '<button class="btn ghost" type="button" id="apLead">Open lead</button>' : ""}${mine && on ? '<button class="btn ghost" type="button" id="apMove">Move or edit</button><button class="btn ghost" type="button" id="apCancel">Cancel it</button>' : ""}${mine && !on ? '<button class="btn ghost" type="button" id="apAgain">Book again</button>' : ""}</div>
      ${mine && a.status !== "cancelled" && begun ? `<div class="card"><h2>How did it go?</h2><div class="ap-outs">${OUT.map(([n, i]) => `<button type="button" class="${a.outcome === n ? "on" : ""}" data-o="${n}"><i>${i}</i>${n}</button>`).join("")}</div><label style="margin-top:12px">Note <small>optional, add it before you tap</small><textarea id="apNote" rows="2">${esc(a.doneNote)}</textarea></label></div>` : ""}
      <div class="card"><div class="grid">${g("When", `${when(a)}`)}${g("Length", `${a.mins} minutes`)}${g("How", a.how)}${g("With", a.who)}${g("Owner", a.owner)}${g("Phone", a.phone)}${g("Town", a.city)}${g("Status", a.status === "cancelled" ? "Cancelled" : a.outcome)}${g("Notes", a.notes)}</div></div>
      ${mine && on && !begun && digits(a.phone).length === 10 && l?.stage !== "Do not contact" ? `<div class="card"><h2>Text them to confirm</h2><p class="sub" id="apMsg">${esc(confirmText(a))}</p><div class="btnrow"><a class="btn call" href="sms:${tel(a.phone)}?&body=${encodeURIComponent(confirmText(a))}">Open the text</a><button class="btn ghost" type="button" id="apCopy">Copy it</button></div><p class="ap-tz">It opens in your phone's messages. You press send.</p></div>` : ""}
      ${on && !begun ? `<div class="card"><h2>Add to your phone's calendar</h2><p class="sub">It comes with a reminder on iPhone and Outlook. If you move it here, add it again.</p><div class="btnrow"><a class="btn ghost" href="/hub/api/crm/appts/${a.id}/ics">iPhone or Outlook</a><a class="btn ghost" href="${esc(gcal(a))}" target="_blank" rel="noopener">Google Calendar</a></div></div>` : ""}<p class="err" id="apErr" role="alert"></p>`);
    const on_ = (s, f) => { const b = $(s); if (b) b.onclick = () => f(b); };
    on_("#apCopy", () => navigator.clipboard?.writeText(confirmText(a)).then(() => H.toast("Text copied"), () => prompt("Copy this text", confirmText(a))));
    on_("#apLead", () => { close(); H.openLead(a.leadId); });
    on_("#apMove", () => book({ edit: a })); on_("#apAgain", () => book({ lead: a.leadId, again: a }));
    let sure = false; on_("#apCancel", (b) => { if (!sure) { sure = true; b.textContent = "Tap again to cancel"; return; } end(a, { status: "cancelled" }, "Appointment cancelled"); });
    $$("[data-o]", $("#apIn")).forEach((b) => b.onclick = () => end(a, { outcome: b.dataset.o, note: $("#apNote").value }, "Saved"));
  }
  async function end(a, body, msg) {
    const bs = $$("#apIn button"); bs.forEach((b) => b.disabled = true);
    try {
      const d = await H.api(`/appts/${a.id}/finish`, body), sold = body.outcome === "Sold"; H.setAppt(d.appt); H.toast(sold ? "Sold! Nice work. 🎉" : msg); close();
      await H.refresh().catch(() => {});
      if (sold && a.leadId && !S().ME.admin) H.tellOffice(a.name, { outcome: "Sold", notes: body.note, ownerName: a.owner });
      if (sold && a.leadId) H.openLead(a.leadId); // the checkout links are there
    } catch (e) { bs.forEach((b) => b.disabled = false); $("#apErr").textContent = e.message; }
  }

  // ----- booking: business, day, time, done -----
  function book(o = {}) {
    const e = o.edit, src = e || o.again, me = S().ME.name, late = minOf(Date.now()) >= 17 * 60, lead = (e?.leadId || o.lead) && S().LEADS.find((x) => x.id === (e?.leadId || o.lead));
    B = { edit: e, lead, name: src && !src.leadId ? src.name : "", date: e ? dayOf(st(e)) : o.date && o.date >= today() ? o.date : add(today(), late ? 1 : 0), time: e ? hhmm(minOf(st(e))) : o.time || "", mins: src?.mins || 20, force: false };
    openId = "";
    const who = S().BOOKFOR, sel = (v, c) => (v === c ? " selected" : "");
    sheet(e ? "Move or edit" : "Book an appointment", e ? e.name : "Pick the business, a day and a time.", `<form id="apF" novalidate>
      <div id="apBiz"></div>
      <div><span class="ap-l">Day</span><div class="ap-days" id="apDays"></div></div>
      <div><span class="ap-l">Time</span><div class="ap-times" id="apTimes"></div></div>
      <div class="two ap-two"><label>Another day<input type="date" id="apDate" min="${today()}"></label><label>Another time<input type="time" id="apTime" step="300"></label></div>
      <p class="ap-clash" id="apClash" role="status" hidden></p>
      <div class="two ap-two"><label>Length<select name="mins">${[15, 20, 30, 45, 60, 90].map((n) => `<option value="${n}"${sel(n, B.mins)}>${n} minutes</option>`).join("")}</select></label><label>How<select name="how">${["Phone", "Video", "In person"].map((n) => `<option${sel(n, src?.how)}>${n}</option>`).join("")}</select></label></div>
      <div class="two"><label>Owner's name<input name="owner" autocomplete="off" value="${esc(src?.owner || lead?.ownerName || "")}"></label>${who.length > 1 ? `<label>Whose calendar<select name="who">${who.map((n) => `<option${sel(n, src?.who || me)}>${esc(n)}</option>`).join("")}</select></label>` : ""}</div>
      <label>Notes<textarea name="notes" rows="2" placeholder="What to show them, video link or address">${esc(src?.notes || "")}</textarea></label>
      ${e ? "" : `<label class="switch"><input type="checkbox" name="call"${H.canCall() && !o.again ? " checked" : ""}> Log this as a call too</label>`}
      <div class="ap-go"><p class="err" id="apErr" role="alert"></p><button class="btn big" type="submit" id="apGo"></button></div></form>`);
    const f = $("#apF");
    f.onsubmit = save; f.elements.mins.onchange = () => { B.mins = +f.elements.mins.value; B.force = false; slots(); }; if (f.elements.who) f.elements.who.onchange = () => { B.force = false; slots(); };
    $("#apDate").onchange = (ev) => { if (ev.target.value) { B.date = ev.target.value; B.force = false; slots(); } }; $("#apTime").onchange = (ev) => { if (ev.target.value) { B.time = ev.target.value; B.force = false; slots(); } };
    biz(!e && !lead); slots();
  }
  const canBook = (l) => l.stage !== "Do not contact" && (full() || l.rep === S().ME.name || (!l.rep && !l.visit));
  function biz(focus) {
    const box = $("#apBiz"), l = B.lead;
    if (B.edit?.leadId || l) {
      const n = l || B.edit, had = l && !B.edit && S().APPTS.find((a) => a.leadId === l.id && a.status === "booked" && en(a) > Date.now());
      box.innerHTML = `<div class="ap-pick"><div class="grow"><b>${esc(n.name)}</b><small>${[n.city, n.phone].filter(Boolean).map(esc).join(" · ")}</small></div>${B.edit ? "" : '<button class="btn ghost sm" type="button" id="apSwap">Change</button>'}</div>${had ? `<p class="ap-clash">Already booked ${esc(when(had))}${deck() ? ` with ${esc(first(had.who))}` : ""}. ${may(had) ? '<button type="button" id="apHad">Move that one instead</button>' : ""}</p>` : ""}`;
      if ($("#apSwap")) $("#apSwap").onclick = () => { B.lead = null; biz(true); slots(); }; if ($("#apHad")) $("#apHad").onclick = () => book({ edit: had });
      return;
    }
    box.innerHTML = `<label>Business <small>name or phone number</small><input id="apQ" autocomplete="off" value="${esc(B.name)}" placeholder="Start typing"></label><div id="apHits"></div><div class="more two" id="apNewB"><label>Their phone <small>saves them in the CRM</small><input id="apPh" type="tel" autocomplete="off" value="${esc(B.edit?.phone || "")}" placeholder="403-555-0123"></label><label>Town <small>optional</small><input id="apTown" autocomplete="off" value="${esc(B.edit?.city || "")}"></label></div>`;
    const q = $("#apQ"), look = () => {
      B.name = q.value.trim(); const t = B.name.toLowerCase(), num = t.replace(/\D/g, "");
      const hits = B.edit || t.length < 2 ? [] : S().LEADS.filter((x) => canBook(x) && ((x.name + " " + x.city).toLowerCase().includes(t) || (num.length > 3 && digits(x.phone).includes(num.slice(-10))))).sort((a, b) => b.name.toLowerCase().startsWith(t) - a.name.toLowerCase().startsWith(t) || (b.updated || "").localeCompare(a.updated || "")).slice(0, 5);
      $("#apHits").innerHTML = hits.map((x) => `<button type="button" class="ap-item" data-p="${esc(x.id)}"><span class="grow"><b>${esc(x.name)}</b><small>${[x.city, x.phone, deck() && x.rep && first(x.rep)].filter(Boolean).map(esc).join(" · ")}</small></span></button>`).join("");
      $$("[data-p]", $("#apHits")).forEach((b) => b.onclick = () => { B.lead = S().LEADS.find((x) => x.id === b.dataset.p); const o = $("#apF").elements.owner; if (!o.value) o.value = B.lead.ownerName || ""; biz(); slots(); });
      $("#apNewB").classList.toggle("on", t.length > 1);
    };
    q.oninput = look; look(); if (focus) q.focus();
  }
  function hitAt(m, len) { const s = toMs(B.date, m), e = s + len * 6e4, w = $("#apF").elements.who?.value || (B.edit?.who ?? S().ME.name); return S().APPTS.find((a) => a.status === "booked" && a.who === w && a.id !== B.edit?.id && st(a) < e && s < en(a)); }
  function slots() {
    const t = today(), ds = Array.from({ length: 7 }, (_, i) => add(t, i)); if (!ds.includes(B.date)) ds.push(B.date);
    $("#apDays").innerHTML = ds.map((d) => `<button type="button" class="${d === B.date ? "on" : ""}" aria-pressed="${d === B.date}" data-d="${d}">${d === t ? "Today" : dl(d, { weekday: "short" })}<b>${dl(d, { month: "short", day: "numeric" })}</b></button>`).join("");
    const ms = Array.from({ length: 20 }, (_, i) => 480 + i * 30), cur = B.time ? mins(B.time) : -1;
    $("#apTimes").innerHTML = ms.map((m) => { const busy = hitAt(m, B.mins); return `<button type="button" data-m="${m}" class="${m === cur ? "on" : ""}${busy ? " busy" : ""}" aria-pressed="${m === cur}"${toMs(B.date, m) < Date.now() ? " disabled" : ""}${busy ? ` aria-label="${clock(m)}, busy"` : ""}>${clock(m).replace(":00", "")}</button>`; }).join("");
    $$("[data-d]", $("#apDays")).forEach((b) => b.onclick = () => { B.date = b.dataset.d; B.force = false; slots(); });
    $$("[data-m]", $("#apTimes")).forEach((b) => b.onclick = () => { B.time = hhmm(+b.dataset.m); B.force = false; slots(); });
    $("#apDate").value = B.date; $("#apTime").value = B.time;
    const c = B.time && hitAt(cur, B.mins), x = $("#apClash"); x.hidden = !c; if (c) x.textContent = `That overlaps ${c.name}, ${when(c)} for ${c.mins} minutes.`; if (c) B.force = true;
    $("#apGo").textContent = B.time ? `${c ? "Book anyway: " : B.edit ? "Save: " : "Book "}${dl(B.date, { weekday: "short", month: "short", day: "numeric" })} at ${clock(cur)}` : "Pick a time";
  }
  async function save(ev) {
    ev.preventDefault(); const f = ev.target, err = $("#apErr"), go = $("#apGo"), v = (n) => f.elements[n]?.value || "", e = B.edit, l = B.lead; err.textContent = "";
    if (!l && !e?.leadId && !B.name) { err.textContent = "Add the business name."; $("#apQ").focus(); return; }
    if (!B.time) { err.textContent = "Pick a time."; return; }
    const body = { leadId: l?.id || e?.leadId || "", name: l ? l.name : B.name, phone: l ? l.phone : $("#apPh")?.value || "", city: l ? l.city : $("#apTown")?.value || "", date: B.date, time: B.time, mins: B.mins, how: v("how"), owner: v("owner"), who: v("who"), notes: v("notes"), call: !!f.elements.call?.checked, force: B.force };
    go.disabled = true;
    try {
      const d = await H.api(e ? `/appts/${e.id}` : "/appts", body);
      if (d.clash) { await reload(); B.force = true; const x = $("#apClash"); x.hidden = false; x.textContent = `That overlaps ${d.clash.name}, ${d.clash.when} for ${d.clash.mins} minutes.`; go.textContent = "Book anyway"; go.disabled = false; return; }
      H.setAppt(d.appt); detail(d.appt.id, !e); H.toast(d.also ? `Saved, but it overlaps ${d.also}` : e ? "Saved" : "Appointment booked 📅");
      if (!e && !S().ME.admin) H.tellOffice(d.appt.name, { outcome: "Appointment set", notes: body.notes, apptDate: body.date, apptTime: body.time, ownerName: body.owner });
      H.refresh().catch(() => {});
    } catch (x) { err.textContent = x.message; go.disabled = false; }
  }

  window.CAL = { init(h) { H = h; try { view = localStorage.getItem("mhub_cal") || ""; } catch {} if (!["list", "day", "week"].includes(view)) view = phone.matches ? "list" : "week"; at = today(); shell(); render(); }, render, book, reload, detail,
    next: (id) => S().APPTS.filter((a) => a.leadId === id && a.status === "booked").sort((a, b) => a.at.localeCompare(b.at)).map((a) => ({ id: a.id, text: when(a) }))[0] };
})();
