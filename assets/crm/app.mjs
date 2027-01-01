// The client CRM's screens. start() needs the business details and an api: { load(), op(change), logout?(), download(name, text) }.
// It never talks to the network itself, so the same file runs the live app (live.mjs) and the sales sample (tools/build_crm_sample.mjs).
import { kindOf, stagesOf, niceDate, niceTime, money, numbers, digits, csv, isManager, teamStats } from "./core.mjs";

const P = { today: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10", jobs: "M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v6h-4z", cal: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4", people: "M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 010 7M18 15.5c2.5 .8 4 2.7 4 5.5",
  team: "M8 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM2 20c0-3.500 2.500-5.500 6-5.500s6 2 6 5.500M15 6h6M15 10h6M17 14h4",
  gear: "M4 7h10M18 7h2M4 17h2M10 17h10M14 7a2 2 0 104 0 2 2 0 10-4 0M6 17a2 2 0 104 0 2 2 0 10-4 0", phone: "M5 4h4l2 5-2.500 1.500a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z", text: "M4 5h16v11H9l-5 4z", mail: "M3 6h18v12H3zM3 7l9 7 9-7",
  plus: "M12 5v14M5 12h14", x: "M6 6l12 12M18 6L6 18", find: "M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4", left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7", pin: "M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12.500a2.500 2.500 0 100-5 2.500 2.500 0 000 5z", down: "M12 4v12M7 11l5 5 5-5M5 20h14" };
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ymd = (d = new Date()) => d.toLocaleDateString("en-CA");
const plus = (day, n) => { const d = new Date(day + "T12:00:00"); d.setDate(d.getDate() + n); return ymd(d); };
const initials = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("") || "?";
const ago = (iso) => { const m = Math.max(0, (Date.now() - new Date(iso)) / 6e4); return m < 1 ? "just now" : m < 60 ? `${Math.floor(m)} min ago` : m < 1440 ? `${Math.floor(m / 60)} hr ago` : m < 2880 ? "yesterday" : `${Math.floor(m / 1440)} days ago`; };
const short = (n) => (n >= 1e5 ? "$" + new Intl.NumberFormat("en-CA", { notation: "compact", maximumFractionDigits: 2 }).format(n) : money(n));
const count = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

export function start(root, biz, api) {
  let doc, me, view = "today", lane = "new", week = 0, query = "", sheet = null, lost = false, toastTimer;
  const cust = (j) => doc.customers.find((c) => c.id === j.customer) || { name: "Unknown", phone: "", email: "", address: "" };
  const by = (s) => doc.jobs.filter((j) => j.stage === s), when = (j) => (j.date || "9999") + (j.time || "99");
  const W = () => kindOf(doc), stageOf = (id) => stagesOf(doc).find((s) => s.id === id), cap = (t) => t[0].toUpperCase() + t.slice(1), nextOf = (id) => { const l = stagesOf(doc).filter((s) => s.id !== "lost"); return l[l.findIndex((s) => s.id === id) + 1]; };
  const boss = () => isManager(me), name = (id) => doc.users.find((u) => u.id === id)?.name || "", who = (j) => (boss() ? name(j.who) : "");
  const $ = (s) => root.querySelector(s);
  function toast(t) { root.querySelector(".toast")?.remove(); root.insertAdjacentHTML("beforeend", `<div class="toast" role="status">${esc(t)}</div>`); clearTimeout(toastTimer); toastTimer = setTimeout(() => $(".toast")?.remove(), 3200); }

  // ---------- screens ----------
  const row = (j, right, left) => { const c = cust(j); return `<li class="row">${left ?? `<span class="ava">${esc(initials(c.name))}</span>`}<button class="go" data-job="${j.id}"><b>${esc(c.name)}</b><span>${esc(j.title)}${j.details && j.stage === "new" ? ": " + esc(j.details) : ""}</span></button>${right}</li>`; };
  const callBtns = (c) => c.phone ? `<a class="icb p" href="tel:${esc(digits(c.phone))}" aria-label="Call ${esc(c.name)}">${ic("phone")}</a>` : "";
  const screens = {
    today() {
      const t = ymd(), n = numbers(doc, t), fresh = by("new").sort((a, b) => b.created.localeCompare(a.created)), jobs = doc.jobs.filter((j) => j.date === t && j.stage === "booked").sort((a, b) => when(a).localeCompare(when(b)));
      const late = doc.jobs.filter((j) => j.stage === "booked" && j.date < t), stale = by("quoted").filter((j) => Date.now() - new Date(j.moved) > 2 * 864e5).sort((a, b) => a.moved.localeCompare(b.moved)), owed = by("done"), h = new Date().getHours();
      const bits = [fresh.length && count(fresh.length, "new request"), jobs.length && `${jobs.length} ${jobs.length === 1 ? W().job : W().jobs} today`].filter(Boolean).join(" and ");
      return head(`Good ${h < 12 ? "morning" : h < 17 ? "afternoon" : "evening"}, ${esc(me.name.split(" ")[0])}`, bits ? `You have ${bits}.` : "You're all caught up.")
        + (!boss() ? "" : `<div class="card nums">${[["quotes", "quoted"], ["booked", "booked"], ["owed", "done"], ["paid", "paid"]].filter(([, s]) => W().steps[s]).map(([k, s]) => `<button data-lane="${s}"><b>${money(n[k])}</b><span>${W().steps[s].num}</span></button>`).join("")}</div>`) + `<div class="two"><div class="col"><section class="card"><div class="head"><h2>Call these first</h2><small>${fresh.length ? "Newest at the top" : ""}</small></div>${fresh.length ? `<ul>${fresh.map((j) => row(j, `${boss() && !j.who && doc.users.length > 1 ? `<button class="btn give" data-give="${j.id}">Give to</button>` : ""}<span class="tag ${Date.now() - new Date(j.created) < 36e5 ? "new" : ""}">${ago(j.created)}</span>${callBtns(cust(j))}`)).join("")}</ul>` : `<p class="empty">${boss() ? "No requests waiting. New ones from your website show up here." : "No calls waiting. Requests your manager gives you show up here."}</p>`}</section>
      ${!W().steps.quoted ? "" : `<section class="card"><div class="head"><h2>${W().steps.quoted.chase}</h2></div>${stale.length ? `<ul>${stale.map((j) => row(j, `<span class="amt">${money(j.value)}</span><button class="icb" data-text="${j.id}" aria-label="Write a message to ${esc(cust(j).name)}">${ic("text")}</button>`)).join("")}</ul>` : `<p class="empty">Nothing to chase. They show up here after two quiet days.</p>`}</section>`}</div>
      <div class="col"><section class="card"><div class="head"><h2>Today's ${W().jobs}</h2><small>${niceDate(t)}</small></div>${jobs.length ? `<ul>${jobs.map((j) => row(j, "", `<span class="time">${niceTime(j.time) || "Any time"}${who(j) ? `<small>${esc(who(j).split(" ")[0])}</small>` : ""}</span>`)).join("")}</ul>` : `<p class="empty">Nothing booked today.</p>`}</section>
      ${late.length ? `<section class="card"><div class="head"><h2>How did these go?</h2></div><ul>${late.map((j) => row(j, `<button class="btn" data-quick="done" data-id="${j.id}">${W().steps.done.quick}</button>`)).join("")}</ul></section>` : ""}
      <section class="card"><div class="head"><h2>${W().steps.done.list}</h2></div>${owed.length ? `<ul>${owed.map((j) => row(j, `<span class="amt">${money(j.value)}</span><button class="btn" data-quick="paid" data-id="${j.id}">${W().steps.paid.quick}</button>`)).join("")}</ul>` : `<p class="empty">Nothing waiting.</p>`}</section></div></div>`;
    },
    jobs() {
      const lanes = stagesOf(doc).filter((s) => s.id !== "lost"), sort = (s, l) => l.sort((a, b) => s === "booked" ? when(a).localeCompare(when(b)) : b.moved.localeCompare(a.moved));
      const card = (j) => `<button class="job" draggable="true" data-job="${j.id}"><b>${esc(j.title)}</b><span>${esc(cust(j).name)}</span>${who(j) ? `<span class="own">${esc(who(j))}</span>` : ""}<div class="ft"><strong>${j.value ? money(j.value) : ""}</strong><span>${j.stage === "booked" ? `${niceDate(j.date)}${j.time ? ", " + niceTime(j.time) : ""}` : ago(j.moved)}</span></div></button>`;
      const gone = by("lost"); if (!lanes.some((s) => s.id === lane)) lane = "new";
      return head(boss() ? cap(W().jobs) : `My ${W().jobs}`, `Every ${W().job} moves left to right, from first call to ${W().steps.paid.name.toLowerCase()}.`)
        + `<div class="chips" role="group" aria-label="Show">${lanes.map((s) => `<button data-show="${s.id}" class="${s.id === lane ? "on" : ""}">${s.name} ${by(s.id).length}</button>`).join("")}</div>
      <div class="board" style="--n:${lanes.length}">${lanes.map((s) => { const l = sort(s.id, by(s.id)), v = l.reduce((n, j) => n + j.value, 0); return `<section class="lane ${s.id === lane ? "on" : ""}" data-drop="${s.id}"><h2>${s.name}<small>${v ? short(v) : l.length || ""}</small></h2>${l.slice(0, 100).map(card).join("") || `<p class="empty" style="padding:4px">Nothing here.</p>`}</section>`; }).join("")}</div>
      ${gone.length ? `<button class="more" data-do="lost">${lost ? "Hide" : "Show"} ${gone.length} ${gone.length === 1 ? W().job : W().jobs} that didn't go ahead</button>${lost ? `<ul class="card">${gone.map((j) => row(j, `<span class="amt">${j.value ? money(j.value) : ""}</span>`)).join("")}</ul>` : ""}` : ""}`;
    },
    cal() {
      const t = ymd(), dow = (new Date(t + "T12:00:00").getDay() + 6) % 7, first = plus(t, week * 7 - dow), days = [...Array(7)].map((_, i) => plus(first, i)), f = (d, o) => new Date(d + "T12:00:00").toLocaleDateString("en-CA", o);
      return head(week === 0 ? "This week" : week === 1 ? "Next week" : week === -1 ? "Last week" : `Week of ${f(first, { month: "long", day: "numeric" })}`, `${f(days[0], { month: "long", day: "numeric" })} to ${f(days[6], { month: "long", day: "numeric" })}`, `<div class="wk"><button class="btn" data-week="-1" aria-label="Week before">${ic("left")}</button><button class="btn" data-week="0">Today</button><button class="btn" data-week="1" aria-label="Week after">${ic("right")}</button></div>`)
        + `<div class="card week">${days.map((d, i) => { const l = doc.jobs.filter((j) => j.date === d && ["booked", "done", "paid"].includes(j.stage)).sort((a, b) => when(a).localeCompare(when(b))); return `<section class="day ${d === t ? "now" : ""} ${i > 4 ? "we" : ""}"><h3>${f(d, { weekday: "short" })}<b>${f(d, { day: "numeric" })}</b></h3>${l.map((j) => `<button class="ev ${j.stage !== "booked" ? "old" : ""}" data-job="${j.id}"><small>${niceTime(j.time) || "Any time"}${who(j) ? " · " + esc(who(j).split(" ")[0]) : ""}</small><b>${esc(j.title)}</b><small>${esc(cust(j).name)}</small></button>`).join("") || `<span class="none">Free</span>`}</section>`; }).join("")}</div>`;
    },
    people() { return head(boss() ? cap(W().customers) : `My ${W().customers}`, boss() ? `${doc.customers.length} ${doc.customers.length === 1 ? W().customer : W().customers}, each with their full history.` : `The people you have ${W().jobs} for.`) + `<div class="search">${ic("find")}<input id="q" type="search" placeholder="Name, phone or address" aria-label="Search ${W().customers}" value="${esc(query)}"></div><div class="card" id="list">${people()}</div>`; },
    team() {
      const t = ymd(), loose = doc.jobs.filter((j) => !j.who && ["new", "quoted", "booked"].includes(j.stage)).length, role = (u) => (u.owner ? "Owner" : isManager(u) ? "Manager" : "Team member");
      return head("Team", loose ? `${loose} open ${loose === 1 ? W().job : W().jobs} not given to anyone yet.` : `Every open ${W().job} has someone on it.`, "<span></span>") + `<div class="card"><div class="tm th"><span></span><span>Person</span><span>To call</span><span>Open ${W().jobs}</span><span>Done this month</span><span>${W().steps.paid.num}</span><span></span></div>${teamStats(doc, t).map(({ u, call, open, done, paid }) => `<div class="tm"><span class="ava">${esc(initials(u.name))}</span><span class="nm"><b>${esc(u.name)}</b><small>${role(u)}</small></span><span data-l="To call">${call}</span><span data-l="Open">${open}</span><span data-l="Done">${done}</span><span data-l="${W().steps.paid.name}"><b>${money(paid)}</b></span>${u.owner || !me.owner && isManager(u) ? "<span></span>" : `<button class="btn q" data-person="${u.id}">Change</button>`}</div>`).join("")}</div>
      <div class="two" style="margin-top:20px"><section class="card pad"><h2>Add someone</h2><p>They sign in with a code sent to their own email. There are no passwords.</p><form class="f" data-form="user"><div class="g2"><label>Name<input name="name" required autocomplete="off"></label><label>Email<input name="email" type="email" required autocomplete="off"></label></div><label>What can they do?<select name="role"><option value="team">Team member: only the ${W().jobs} given to them</option>${me.owner ? `<option value="manager">Manager: everything</option>` : ""}</select></label><p class="err"></p><button class="btn p">Add person</button></form></section>
      <section class="card pad"><h2>Who sees what</h2><dl class="sees"><dt>Managers</dt><dd>Every ${W().job} and ${W().customer}, all the money, this page, downloads and deleting.</dd><dt>Team members</dt><dd>Their own calls, ${W().jobs}, calendar and ${W().customers}. They can move ${W().jobs} along and add notes. No totals and no one else's work.</dd></dl></section></div>`;
    },
    gear() {
      return head("Settings", boss() ? "Your data and help." : `Signed in as ${esc(me.name)}.`, "<span></span>") + `<div class="set">${boss() ? `<section class="card pad"><h2>Your data is yours</h2><p>Download everything as spreadsheets any time. A copy is also saved every night and kept for 30 days.</p><div class="btns"><button class="btn" data-do="csvc">${ic("down")}${cap(W().customers)}</button><button class="btn" data-do="csvj">${ic("down")}${cap(W().jobs)}</button></div></section>` : ""}
      <section class="card pad"><h2>Need a hand?</h2><p>${boss() ? "Call or text Merriton at 587-366-0999, or email merritongroup@gmail.com." : "For trouble signing in, call or text Merriton at 587-366-0999."}</p>${api.logout ? `<button class="btn" data-do="out">Sign out</button>` : ""}</section></div>`;
    },
  };
  const spent = (c) => doc.jobs.filter((j) => j.customer === c.id && j.stage === "paid").reduce((n, j) => n + j.value, 0);
  function people() {
    const q = query.trim().toLowerCase(), d = q.replace(/\D/g, ""), l = doc.customers.filter((c) => !q || `${c.name} ${c.address} ${c.email}`.toLowerCase().includes(q) || (d.length > 2 && digits(c.phone).includes(d))).sort((a, b) => a.name.localeCompare(b.name));
    return l.slice(0, 200).map((c) => `<button class="cust" data-customer="${c.id}"><span class="ava">${esc(initials(c.name))}</span><b>${esc(c.name)}</b><span class="h">${esc(c.phone)}</span><span class="h">${esc(c.address)}</span><span class="amt">${spent(c) ? money(spent(c)) : ""}</span></button>`).join("") + (l.length > 200 ? `<p class="empty" style="padding-top:14px">Showing the first 200. Search to find anyone else.</p>` : "") || `<p class="empty" style="padding-top:20px">${q ? "Nobody matches that." : "Nobody here yet. They're added with their first request."}</p>`;
  }
  const head = (t, s, right) => `<div class="top"><div><h1>${t}</h1><p>${s}</p></div>${view === "today" ? `<button class="icb gear" data-view="gear" aria-label="Settings">${ic("gear")}</button>` : ""}${right ?? `<button class="btn p add" data-do="add">${ic("plus")}Add a ${W().job}</button>`}</div>`;

  function draw() {
    const fresh = by("new").length, nav = [["today", boss() ? "Today" : "My day"], ["jobs", boss() ? cap(W().jobs) : `My ${W().jobs}`], ["cal", "Calendar"], ["people", cap(W().customers)], ...(boss() ? [["team", "Team"]] : []), ["gear", "Settings"]];
    if (view === "team" && !boss()) view = "today";
    root.innerHTML = `<div class="crm"><nav class="side" aria-label="Main"><div class="brand">${biz.logo ? `<img src="${esc(biz.logo)}" alt="${esc(biz.name)}">` : `<span class="mark">${esc(biz.letter)}</span>${esc(biz.name)}`}</div>${nav.map(([k, n]) => `<button data-view="${k}" class="${k === view ? "on" : ""} ${k === "gear" ? "foot" : ""}" ${k === view ? 'aria-current="page"' : ""}>${ic(k)}${n}${k === "today" && fresh ? `<span class="count" aria-label="${count(fresh, "new request")}">${fresh}</span>` : ""}</button>`).join("")}</nav>
    <main>${screens[view]()}</main></div>${["gear", "team"].includes(view) ? "" : `<button class="fab" data-do="add" aria-label="Add a ${W().job}">${ic("plus")}</button>`}<div id="sheet"></div>`;
    drawSheet();
  }

  // ---------- side sheet ----------
  const shell = (title, sub, body) => `<div class="shade"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}" tabindex="-1"><div class="sh"><div><h2>${esc(title)}</h2>${sub ? `<p>${sub}</p>` : ""}</div><button class="icb" data-do="close" aria-label="Close">${ic("x")}</button></div>${body}</div></div>`;
  const field = (l, n, v = "", a = "") => `<label>${l}<input name="${n}" value="${esc(v)}" ${a}></label>`;
  const whenFields = (j) => `<div class="g2">${field("Day", "date", j.date, 'type="date"')}${field("Time", "time", j.time, 'type="time"')}</div>${pick(j)}`;
  const pick = (j) => (boss() && doc.users.length > 1 ? `<label>Who's on it<select name="who"><option value="">Nobody yet</option>${doc.users.map((u) => `<option value="${u.id}" ${j.who === u.id ? "selected" : ""}>${esc(u.name)}</option>`).join("")}</select></label>` : "");
  const contact = (c, j) => `<div class="acts">${c.phone ? `<a class="btn" href="tel:${esc(digits(c.phone))}">${ic("phone")}Call</a>` : ""}<button class="btn" data-${j ? `text="${j.id}"` : `textc="${c.id}"`}>${ic("text")}Message</button>${c.address ? `<a class="btn" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(c.address)}">${ic("pin")}Map</a>` : ""}</div>`;
  const sheets = {
    job(id) {
      const j = doc.jobs.find((x) => x.id === id); if (!j) return "";
      const c = cust(j), s = stageOf(j.stage), line = stagesOf(doc).filter((x) => x.id !== "lost"), at = line.indexOf(line.find((x) => x.id === j.stage)), n = s.id !== "lost" && nextOf(s.id), on = j.date ? niceDate(j.date) + (j.time ? " at " + niceTime(j.time) : "") : "";
      const ask = n && (n.ask || (s.id === "booked" ? (on ? `${s.name}: ${on}` : s.name) : `${s.name}${j.value ? ": " + money(j.value) : ""}`));
      const next = n ? `<form class="next f" data-form="next" data-id="${j.id}" data-stage="${n.id}"><h3>${esc(ask)}</h3>${n.need === "value" ? field(W().price, "value", j.value || "", 'inputmode="decimal" required') : n.need === "date" ? whenFields(j) : ""}<p class="err"></p><button class="btn p">${n.act}</button>${n.id === "quoted" && W().steps.booked.skip ? `<button class="link" type="button" data-skip="${j.id}">${W().steps.booked.skip}</button>` : ""}</form>` : "";
      return shell(j.title, `<button class="link" data-customer="${c.id}">${esc(c.name)}</button>${c.phone ? " · " + esc(c.phone) : ""}`, `${contact(c, j)}${boss() && doc.users.length > 1 ? `<p class="onit"><span>${j.who ? `<b>${esc(name(j.who))}</b> is on it` : "Nobody is on this yet"}</span><button class="link" data-give="${j.id}">${j.who ? "Change" : "Give it to someone"}</button></p>` : ""}<div class="steps" style="grid-template-columns:repeat(${line.length},1fr)" role="group" aria-label="Where this ${W().job} is">${line.map((x, i) => `<button data-move="${x.id}" data-id="${j.id}" class="${i <= at ? "hit" : ""} ${i === at ? "at" : ""}" ${i === at ? 'aria-current="step"' : ""}>${x.name}</button>`).join("")}</div>${s.id === "lost" ? `<p class="req">This one didn't go ahead. Tap a step above to bring it back.</p>` : next}
      ${j.details ? `<div class="req">${esc(j.details)}</div>` : ""}
      <form class="sec f" data-form="note" data-id="${j.id}"><h3>Notes and history</h3><label>Add a note<textarea name="text" placeholder="${W().noteHint}"></textarea></label><p class="err"></p><button class="btn">Save note</button></form>
      <ul class="log" style="margin-top:16px">${(j.log || []).map((l) => `<li><span class="${l.kind === "note" ? "n" : ""}">${esc(l.text)}</span><small>${esc(l.by)}${l.by ? " · " : ""}${ago(l.at)}</small></li>`).join("")}</ul>
      <details class="sec" style="display:block"><summary style="cursor:pointer;font-weight:700;padding:6px 0">Edit ${W().job}</summary><form class="f" data-form="job" data-id="${j.id}" style="margin-top:12px">${field(W().titleHint, "title", j.title, "required")}<label>Details<textarea name="details">${esc(j.details)}</textarea></label>${field(W().price, "value", j.value || "", 'inputmode="decimal"')}${whenFields(j)}<p class="err"></p><button class="btn p">Save</button><div class="btns">${s.id !== "lost" && s.id !== "paid" ? `<button class="btn q" type="button" data-move="lost" data-id="${j.id}">Didn't go ahead</button>` : ""}${boss() ? `<button class="btn q bad" type="button" data-del="job" data-id="${j.id}">Delete ${W().job}</button>` : ""}</div></form></details>`);
    },
    customer(id) {
      const c = doc.customers.find((x) => x.id === id); if (!c) return "";
      const jobs = doc.jobs.filter((j) => j.customer === id).sort((a, b) => b.created.localeCompare(a.created));
      return shell(c.name, [c.phone, c.email].filter(Boolean).map(esc).join(" · "), `${contact(c)}${c.notes ? `<div class="req">${esc(c.notes)}</div>` : ""}<div class="sec"><h3>${cap(W().jobs)}${spent(c) ? `, ${money(spent(c))} ${W().steps.paid.name.toLowerCase()} so far` : ""}</h3><ul class="card">${jobs.map((j, i) => `<li class="row" ${i ? "" : 'style="border:0"'}><button class="go" data-job="${j.id}"><b>${esc(j.title)}</b><span>${new Date(j.created).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" })}${j.value ? " · " + money(j.value) : ""}</span></button><span class="tag ${j.stage}">${stageOf(j.stage).name}</span></li>`).join("") || `<li class="empty" style="padding-top:18px">None yet.</li>`}</ul><button class="btn" data-addfor="${c.id}">${ic("plus")}Add a ${W().job} for them</button></div>
      <details class="sec" style="display:block"><summary style="cursor:pointer;font-weight:700;padding:6px 0">Edit ${W().customer}</summary><form class="f" data-form="customer" data-id="${c.id}" style="margin-top:12px">${field("Name", "name", c.name, "required")}<div class="g2">${field("Phone", "phone", c.phone, 'type="tel"')}${field("Email", "email", c.email, 'type="email"')}</div>${field("Address", "address", c.address)}<label>Notes<textarea name="notes">${esc(c.notes)}</textarea></label><p class="err"></p><button class="btn p">Save</button>${boss() ? `<button class="btn q bad" type="button" data-del="customer" data-id="${c.id}">Delete ${W().customer} and their ${W().jobs}</button>` : ""}</form></details>`);
    },
    add(id) {
      const c = doc.customers.find((x) => x.id === id);
      return shell(`Add a ${W().job}`, c ? `For ${esc(c.name)}` : "For a call or a walk-in. Website requests add themselves.", `<form class="f" data-form="add" data-id="${id || ""}" style="margin-top:16px">${c ? "" : `<div class="g2">${field("Name", "name", "", 'required autocomplete="off"')}${field("Phone", "phone", "", 'type="tel" required')}</div>${field("Address", "address")}`}${field(W().titleHint, "title", "", "required")}<label>Details<textarea name="details"></textarea></label>${field(`${W().price}, if you know it`, "value", "", 'inputmode="decimal"')}<div class="g2">${field("Day, if it's booked", "date", "", 'type="date"')}${field("Time", "time", "", 'type="time"')}</div>${pick({})}<p class="err"></p><button class="btn p">Add ${W().job}</button></form>`);
    },
    text(id, customer) {
      const j = doc.jobs.find((x) => x.id === id), c = customer ? doc.customers.find((x) => x.id === customer) : j && cust(j); if (!c) return "";
      const hi = `Hi ${c.name.split(" ")[0]}, it's ${me.name.split(" ")[0]} from ${biz.name}.`, put = { job: j && (/^[A-Z][a-z]/.test(j.title) ? j.title[0].toLowerCase() + j.title.slice(1) : j.title), Job: j?.title, price: j && money(j.value), when: j?.date ? niceDate(j.date) + (j.time ? " around " + niceTime(j.time) : "") : "soon" };
      const msg = (hi + " " + (j ? stageOf(j.stage).text.replace(/\{(\w+)\}/g, (_, k) => put[k]) : "")).trim();
      return shell("Message " + c.name.split(" ")[0], "Written for you. Change anything, then send it from your own phone.", `<div class="f" style="margin-top:16px"><textarea id="msg" aria-label="Message" style="min-height:130px">${esc(msg)}</textarea><div class="btns">${c.phone ? `<button class="btn p" data-send="sms" data-to="${esc(digits(c.phone))}">${ic("text")}Text it</button>` : ""}${c.email ? `<button class="btn" data-send="mail" data-to="${esc(c.email)}">${ic("mail")}Email it</button>` : ""}<button class="btn" data-do="copy">Copy</button></div></div>`);
    },
    give(id) {
      const j = doc.jobs.find((x) => x.id === id); if (!j) return "";
      return shell("Who should take this?", esc(`${j.title} for ${cust(j).name}`), `<ul class="give-l">${doc.users.map((u) => `<li><button class="btn" data-to="${u.id}" data-id="${id}"><span class="ava">${esc(initials(u.name))}</span><span>${esc(u.name)}${u.id === me.id ? " (you)" : ""}<small>${count(doc.jobs.filter((x) => x.who === u.id && ["new", "quoted", "booked"].includes(x.stage)).length, "open " + W().job)}</small></span>${u.id === j.who ? `<span class="tag">On it now</span>` : ""}</button></li>`).join("")}</ul>${j.who ? `<button class="btn q" data-to="" data-id="${id}">Take it back</button>` : ""}<p class="err"></p>`);
    },
    person(id) {
      const u = doc.users.find((x) => x.id === id); if (!u) return "";
      return shell(u.name, esc(u.email), `<div class="sec"><h3>${isManager(u) ? "Manager: sees everything" : `Team member: sees only their own ${W().jobs}`}</h3><p class="err"></p>${me.owner ? `<button class="btn" data-role="${isManager(u) ? "team" : "manager"}" data-id="${id}">Make them a ${isManager(u) ? "team member" : "manager"}</button>` : ""}<button class="btn bad" data-unuser="${id}">Remove from the team</button></div>`);
    },
    sure(o) { return shell(o.title, "", `<p style="margin:14px 0 18px">${esc(o.text)}</p><p class="err"></p><div class="btns"><button class="btn" data-do="back">Keep it</button><button class="btn bad" data-do="sure">${esc(o.yes)}</button></div>`); },
  };
  const drawSheet = () => { $("#sheet").innerHTML = sheet ? sheets[sheet.kind](...sheet.args) : ""; root.ownerDocument.body.style.overflow = sheet ? "hidden" : ""; };
  let opener;
  const open = (kind, ...args) => { if (!sheet) opener = root.ownerDocument.activeElement?.dataset; sheet = { kind, args, prev: sheet }; drawSheet(); $(".sheet")?.focus({ preventScroll: true }); };
  const close = () => { sheet = null; drawSheet(); const d = opener; if (d?.job) $(`main [data-job="${d.job}"]`)?.focus({ preventScroll: true }); };

  // ---------- changes ----------
  async function change(op, done) {
    const r = await api.op(op); doc = r.doc; if (r.me) me = r.me;
    const y = scrollY; draw(); scrollTo(0, y); if (done) toast(done);
    return r.id;
  }
  const tell = async (fn, box) => { try { await fn(); } catch (e) { box ? (box.textContent = e.message) : toast(e.message); } };
  const said = (id) => stageOf(id).done || "Moved back";
  function move(id, stage) {
    const j = doc.jobs.find((x) => x.id === id); if (!j || j.stage === stage) return;
    const need = stageOf(stage)?.need; if ((need === "value" && !j.value) || (need === "date" && !j.date)) return open("need", id, stage);
    return tell(() => change({ type: "job.stage", id, stage }, said(stage)));
  }
  sheets.need = (id, stage) => { const j = doc.jobs.find((x) => x.id === id); return !j ? "" : shell(stageOf(stage).need === "value" ? "What's the price?" : "Which day?", esc(`${j.title} for ${cust(j).name}`), `<form class="f" data-form="next" data-id="${id}" data-stage="${stage}" style="margin-top:16px">${stageOf(stage).need === "value" ? field(W().price, "value", "", 'inputmode="decimal" required') : whenFields(j)}<p class="err"></p><button class="btn p">${stageOf(stage).act}</button></form>`); };
  root.onclick = (ev) => {
    const b = ev.target.closest("button,a"), d = b?.dataset || {};
    if (ev.target.classList.contains("shade")) return close();
    if (!b) return;
    if (d.view) { view = d.view; sheet = null; draw(); scrollTo(0, 0); }
    else if (d.lane) { view = "jobs"; lane = d.lane; draw(); scrollTo(0, 0); }
    else if (d.show) { lane = d.show; draw(); }
    else if (d.week) { week = d.week === "0" ? 0 : week + Number(d.week); draw(); }
    else if (d.quick) move(d.id, d.quick); else if (d.skip) open("need", d.skip, "booked"); else if (d.move) move(d.id, d.move);
    else if (d.job) open("job", d.job); else if (d.customer) open("customer", d.customer); else if (d.text) open("text", d.text); else if (d.textc) open("text", "", d.textc); else if (d.addfor) open("add", d.addfor);
    else if (d.del) open("sure", d.del === "job" ? { title: `Delete this ${W().job}?`, text: "Its notes and history go too. This can't be undone.", yes: "Delete it", op: { type: "job.delete", id: d.id } } : { title: `Delete this ${W().customer}?`, text: `All their ${W().jobs}, notes and history go too. This can't be undone.`, yes: "Delete them", op: { type: "customer.delete", id: d.id } });
    else if (d.unuser) open("sure", { title: `Remove ${name(d.unuser)}?`, text: "They won't be able to sign in any more. Their open jobs stay here for you to give to someone else.", yes: "Remove", op: { type: "user.remove", id: d.unuser } });
    else if (d.give) open("give", d.give); else if (d.person) open("person", d.person);
    else if ("to" in d && !d.send) { const back = sheet.prev; tell(async () => { await change({ type: "job.edit", id: d.id, who: d.to }, d.to ? `Given to ${name(d.to)}` : "Taken back"); sheet = back; drawSheet(); }, $(".sheet .err")); }
    else if (d.role) tell(() => change({ type: "user.role", id: d.id, role: d.role }, "Saved"), $(".sheet .err"));
    else if (d.send) { const t = encodeURIComponent($("#msg").value); location.href = d.send === "sms" ? `sms:+1${d.to}?&body=${t}` : `mailto:${d.to}?subject=${encodeURIComponent(biz.name)}&body=${t}`; }
    else if (d.do === "add") open("add"); else if (d.do === "close") close(); else if (d.do === "back") { sheet = sheet.prev; drawSheet(); } else if (d.do === "lost") { lost = !lost; draw(); }
    else if (d.do === "sure") { const op = sheet.args[0].op; tell(async () => { sheet = null; await change(op, "Done"); }, $(".sheet .err")); }
    else if (d.do === "copy") { const m = $("#msg"), ok = () => toast("Copied"); navigator.clipboard?.writeText(m.value).then(ok, () => m.select()); }
    else if (d.do === "out") api.logout();
    else if (d.do === "csvc") api.download("customers.csv", csv([["Name", "Phone", "Email", "Address", "Notes", "Added", "Paid so far"], ...doc.customers.map((c) => [c.name, c.phone, c.email, c.address, c.notes, c.created.slice(0, 10), spent(c)])]), toast);
    else if (d.do === "csvj") api.download("jobs.csv", csv([["Job", "Customer", "Phone", "Step", "Price", "Day", "Time", "Who", "Details", "Added", "Notes"], ...doc.jobs.map((j) => [j.title, cust(j).name, cust(j).phone, stageOf(j.stage).name, j.value, j.date, j.time, name(j.who), j.details, j.created.slice(0, 10), (j.log || []).filter((l) => l.kind === "note").map((l) => l.text).join(" | ")])]), toast);
  };
  root.onsubmit = (ev) => {
    const f = ev.target, d = f.dataset; if (!d.form) return; ev.preventDefault();
    const v = Object.fromEntries(new FormData(f)), b = f.querySelector(".btn"), box = f.querySelector(".err"); box.textContent = ""; b.disabled = true;
    tell(async () => {
      if (d.form === "next") { if (sheet.kind === "need") { const back = sheet.prev; await change({ type: "job.stage", id: d.id, stage: d.stage, ...v }, said(d.stage)); sheet = back; drawSheet(); } else await change({ type: "job.stage", id: d.id, stage: d.stage, ...v }, said(d.stage)); }
      else if (d.form === "note") await change({ type: "job.note", id: d.id, text: v.text }, "Note saved");
      else if (d.form === "job") await change({ type: "job.edit", id: d.id, ...v }, "Saved");
      else if (d.form === "customer") await change({ type: "customer.edit", id: d.id, ...v }, "Saved");
      else if (d.form === "user") await change({ type: "user.add", ...v }, `${v.name} can sign in now`);
      else if (d.form === "add") { const stage = v.date ? "booked" : W().steps.quoted && Number(v.value.replace(/[$,\s]/g, "")) > 0 ? "quoted" : "new", id = await change({ type: "job.add", customer: d.id || undefined, ...v, stage }, `${cap(W().job)} added`); sheet = null; open("job", id); }
    }, box).finally(() => { b.disabled = false; });
  };
  root.oninput = (ev) => { if (ev.target.id === "q") { query = ev.target.value; $("#list").innerHTML = people(); } };
  root.onkeydown = (ev) => {
    if (!sheet) return;
    if (ev.key === "Escape") return close();
    if (ev.key === "Tab") { const l = [...$(".sheet").querySelectorAll("a,button,input,textarea,select,summary")].filter((x) => !x.disabled && x.offsetParent), a = root.ownerDocument.activeElement; if (ev.shiftKey && (a === l[0] || a === $(".sheet"))) { ev.preventDefault(); l.at(-1).focus(); } else if (!ev.shiftKey && a === l.at(-1)) { ev.preventDefault(); l[0].focus(); } }
  };
  let drag;
  root.ondragstart = (ev) => { drag = ev.target.dataset?.job; ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", "job"); };
  root.ondragover = (ev) => { const l = drag && ev.target.closest("[data-drop]"); root.querySelectorAll(".over").forEach((x) => x !== l && x.classList.remove("over")); if (l) { ev.preventDefault(); l.classList.add("over"); } };
  root.ondrop = (ev) => { const l = ev.target.closest("[data-drop]"); if (l && drag) { ev.preventDefault(); move(drag, l.dataset.drop); } };
  root.ondragend = () => { drag = null; root.querySelectorAll(".over").forEach((x) => x.classList.remove("over")); };

  return {
    /** Show new data. Leaves the screen alone while someone is typing in a sheet or the search box. */
    set(d, m) { const was = doc ? new Set(doc.jobs.map((j) => j.id)) : null; doc = d; me = m || me; if (!sheet && root.ownerDocument.activeElement?.id !== "q") draw(); const n = was && doc.jobs.filter((j) => !was.has(j.id) && j.source === "website").length; if (n) toast(n === 1 ? "New request from your website" : `${n} new requests from your website`); },
    go(v) { view = v; sheet = null; draw(); }, rev: () => doc?.rev,
  };
}
