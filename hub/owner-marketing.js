// Marketing and Social tabs: head office only. Loaded by owner.js, and the edge gate 404s it for reps.
// Data comes from /hub/api/crm/marketing (netlify/lib/marketing.mjs). The department's agents write it there.
(function () {
  let H, D = null, busy = false, at = 0, view = "overview", plat = "all", all = {};
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], esc = (s) => H.esc(s);
  const n = (v) => (v === null || v === undefined || v === "" ? "–" : Number(v).toLocaleString("en-CA"));
  const pct = (v) => (v === null || v === undefined ? "–" : (v * 100).toFixed(1).replace(/\.0$/, "") + "%");
  const dm = (d) => (d ? new Date(String(d).slice(0, 10) + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" }) : "");
  const wd = (d) => new Date(d + "T12:00:00").toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  const NAME = { instagram: "Instagram", facebook: "Facebook Page", "facebook-groups": "Facebook groups", linkedin: "LinkedIn", website: "Website", google: "Google", email: "Email" };
  const pn = (p) => NAME[p] || p || "";
  const safe = (u) => (/^(https:\/\/|\/)/.test(u || "") ? esc(u) : "");
  const link = (u, t) => (safe(u) ? `<a href="${safe(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t));
  const text = (t) => `<div class="mk-text">${esc(t).replace(/(https:\/\/[^\s<]+[^\s<.,)])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')}</div>`;
  const empty = (t) => `<p class="empty">${t}</p>`;
  const KIND = { published: "g", scheduled: "g", connected: "g", active: "g", sent: "g", done: "g", "needs ok": "y", partial: "y", ready: "b", draft: "b", approved: "b", planned: "b", missing: "r", declined: "r", failed: "r", missed: "r" };
  const pill = (s) => `<span class="stg mk-${KIND[s] || "n"}">${esc(s ? s[0].toUpperCase() + s.slice(1) : "")}</span>`;
  const VIEWS = [["overview", "Overview"], ["calendar", "Calendar"], ["ideas", "Ideas"], ["campaigns", "Campaigns"], ["inbox", "Inbox"], ["agents", "Agents"], ["platforms", "Connections"], ["rivals", "Competitors"], ["reports", "Reports"], ["log", "Activity log"]];
  const ENGAGE = (p) => (p.likes || 0) + (p.comments || 0) + (p.shares || 0) + (p.saves || 0);

  function shell() {
    $("#tabbar").insertAdjacentHTML("beforeend", '<button data-tab="marketing" class="own">Marketing</button><button data-tab="social" class="own">Social</button>');
    $("#tabbar").style.gridTemplateColumns = `repeat(${$$("#tabbar button").length},auto)`;
    $("#ownerPanels").insertAdjacentHTML("beforeend", `<section class="panel" id="marketing-p">
 <style>
 body:has(:is(#marketing-p,#social-p).on) :is(.hero,.stats,#callGate){display:none!important}
 .mk-text{white-space:pre-line;color:var(--ink2);font-size:14.5px;overflow-wrap:anywhere}.mk-text a,.mk-a a{text-decoration:underline;text-underline-offset:3px}
 .mk-g{color:var(--grn)!important;box-shadow:inset 0 0 0 1px rgba(74,222,128,.4)!important}.mk-y{color:#fcd34d!important;box-shadow:inset 0 0 0 1px rgba(252,211,77,.4)!important}.mk-b{color:var(--blue)!important;box-shadow:inset 0 0 0 1px rgba(147,197,253,.35)!important}.mk-r{color:var(--red)!important;box-shadow:inset 0 0 0 1px rgba(248,113,113,.35)!important}
 .mk-i{border-top:1px solid var(--line);padding:14px 0}.mk-i:first-of-type{border-top:0}.mk-i:last-child{padding-bottom:0}.mk-i h3{font-size:15.5px;line-height:1.35}.mk-h{display:flex;gap:10px;align-items:flex-start}.mk-h .grow{flex:1;min-width:0}.mk-i .meta{margin-top:3px}
 .mk-i details{margin-top:8px}.mk-i summary,.mk-sum{cursor:pointer;font-weight:700;font-size:13.5px;color:var(--ink2)}.mk-i details .mk-text{margin-top:8px;border-left:2px solid var(--line2);padding-left:12px}
 .mk-i .btnrow{margin-top:12px}.mk-i textarea{margin-top:10px}#mkViews{flex-wrap:wrap;overflow:visible}
 .mk-ch{position:relative;display:flex;align-items:flex-end;gap:2px;height:150px;border-bottom:1px solid var(--line2);margin-top:30px}
 .mk-ch .c{flex:1;height:100%;display:flex;align-items:flex-end;justify-content:center;position:relative;outline:0}.mk-ch .c i{display:block;width:100%;max-width:22px;background:#c2c2c2;border-radius:4px 4px 0 0}
 .mk-ch .c:is(:hover,:focus) i{background:#fff}.mk-ch .c em{display:none;position:absolute;bottom:calc(100% + 4px);left:50%;transform:translateX(-50%);background:var(--card2);border:1px solid var(--line2);border-radius:8px;padding:4px 8px;font-style:normal;font-size:12px;white-space:nowrap;z-index:2}
 .mk-ch .c:is(:hover,:focus) em{display:block}.mk-ch .c:nth-child(-n+3) em{left:0;transform:none}.mk-ch .c:nth-last-child(-n+3) em{left:auto;right:0;transform:none}
 .mk-ax{display:flex;justify-content:space-between;color:var(--mut);font-size:12px;margin-top:6px}.tbl td.t{min-width:190px}.mk-price{font-size:14px;text-align:right;max-width:45%}
 </style>
 <span class="own-badge">Owners only</span><div class="chips" id="mkViews"></div><div id="mkBody"><p class="load">Loading</p></div></section>
<section class="panel" id="social-p"><span class="own-badge">Owners only</span><div id="soBody"><p class="load">Loading</p></div></section>`);
    $("#tabbar").addEventListener("click", (e) => { const t = e.target.closest("button")?.dataset.tab; if (t === "marketing" || t === "social") load(); });
    $("#marketing-p").addEventListener("click", click);
    $("#social-p").addEventListener("click", click);
  }

  async function load(force) {
    if (busy || (!force && D && Date.now() - at < 60000)) return;
    busy = true;
    try { D = await H.api("/marketing"); at = Date.now(); draw(); }
    catch (e) { if (!D) $("#mkBody").innerHTML = $("#soBody").innerHTML = empty(esc(e.message)); H.toast(e.message); } finally { busy = false; }
  }
  async function click(e) {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.v) { view = b.dataset.v; draw(); }
    else if (b.dataset.p) { plat = b.dataset.p; draw(); }
    else if (b.dataset.all) { all[b.dataset.all] = true; draw(); }
    else if (b.dataset.lead) H.openLead(b.dataset.lead);
    else if (b.dataset.copy) { const t = b.closest(".mk-i").querySelector("[data-draft]")?.textContent || ""; await navigator.clipboard.writeText(t).then(() => H.toast("Copied"), () => H.toast("Couldn't copy")); }
    else if (b.dataset.ok) {
      const box = b.closest(".mk-i"), [list, id] = b.dataset.ok.split("|"); b.disabled = true;
      try { await H.api("/marketing/decide", { list, id, yes: b.dataset.yes === "1", note: box.querySelector("textarea")?.value || "" }); H.toast(b.dataset.yes === "1" ? "Approved" : "Turned down"); await load(true); }
      catch (x) { H.toast(x.message); b.disabled = false; }
    }
  }

  // ---------- small pieces ----------
  const kpi = (label, v, sub = "", hl = "") => `<div class="kpi ${hl}"><span>${label}</span><b>${v}</b><small>${sub}</small></div>`;
  const card = (title, sub, body) => `<div class="card"><h2>${title}</h2>${sub ? `<p class="sub">${sub}</p>` : ""}${body}</div>`;
  const more = (key, list, cap, fn) => { const show = all[key] ? list : list.slice(0, cap); return show.map(fn).join("") + (show.length < list.length ? `<div class="btnrow" style="margin-top:12px"><button class="btn ghost sm" data-all="${key}" type="button">Show all ${list.length}</button></div>` : ""); };
  const when = (x) => [x.date ? wd(x.date) : "", x.time || ""].filter(Boolean).join(", ");
  const post = (x) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${link(x.url, x.title || "Untitled")}</h3><div class="meta">${[when(x), pn(x.platform), x.format, x.goal && "Goal: " + x.goal].filter(Boolean).map(esc).join(" · ")}</div></div>${pill(x.status)}</div>${x.text ? `<details><summary>Read the post</summary>${text(x.text)}</details>` : ""}${x.notes ? `<p class="meta">${esc(x.notes)}</p>` : ""}</div>`;
  const waiting = () => [["calendar", "Post"], ["campaigns", "Campaign"], ["inbox", "Reply"], ["ideas", "Idea"]].flatMap(([list, kind]) => D[list].filter((x) => x.needsOk && x.status === "needs ok").map((x) => ({ list, kind, x })));
  const ask = ({ list, kind, x }) => `<div class="mk-i"><h3>${esc(kind)}: ${esc(x.title || x.subject || x.name)}</h3><div class="meta">${[when(x), pn(x.platform || x.channel), x.to && "To: " + x.to].filter(Boolean).map(esc).join(" · ")}</div>${x.why ? `<p class="mk-text">${esc(x.why)}</p>` : ""}${x.text || x.draft ? `<details open><summary>What goes out</summary>${text(x.draft || x.text)}</details>` : ""}<textarea rows="2" placeholder="Changes you want (optional)" aria-label="Changes you want"></textarea><div class="btnrow"><button class="btn call" data-ok="${list}|${esc(x.id)}" data-yes="1" type="button">Approve</button><button class="btn ghost" data-ok="${list}|${esc(x.id)}" data-yes="0" type="button">Turn down</button></div></div>`;
  function bars(rows, label) { // rows: [{date, v}], one series
    const max = Math.max(1, ...rows.map((r) => r.v));
    return `<div class="mk-ch" role="img" aria-label="${esc(label)}, ${rows.length} days, highest ${max}">${rows.map((r) => `<div class="c" tabindex="0"><em>${dm(r.date)}: ${n(r.v)}</em><i style="height:${r.v ? Math.max(2, (r.v / max) * 100) : 0}%"></i></div>`).join("")}</div><div class="mk-ax"><span>${dm(rows[0].date)}</span><span>Highest day ${n(max)}</span><span>${dm(rows[rows.length - 1].date)}</span></div>`;
  }
  const last = (p) => D.metrics.filter((m) => m.platform === p).sort((a, b) => a.date.localeCompare(b.date)).pop();
  const before = (p, days) => { const l = last(p); if (!l) return null; const d = new Date(Date.parse(l.date) - days * 864e5).toISOString().slice(0, 10); return D.metrics.filter((m) => m.platform === p && m.date <= d).sort((a, b) => a.date.localeCompare(b.date)).pop() || null; };
  const SOCIAL = () => [...new Set(D.metrics.map((m) => m.platform))];
  const sum = (k) => SOCIAL().reduce((t, p) => t + (last(p)[k] || 0), 0);

  // A private draft, kept small at the bottom of Overview. The server sends it to Austin's login only, and the words live in storage (this repo is public).
  function draft() {
    const x = D.draft; if (!x) return "";
    const fold = (t, body) => `<details><summary>${t}</summary>${body}</details>`;
    const step = (s, i) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${i + 1}. ${esc(s.name)}</h3></div><b class="mk-price">${esc(s.price)}</b></div><p class="meta">${esc(s.when)}</p>${text(s.gets || "")}${s.done ? `<p class="meta">Done when: ${esc(s.done)}</p>` : ""}</div>`;
    return `<div class="card" id="mkDraft"><div class="mk-h"><h2 class="grow">${esc(x.title)}</h2>${pill("Not launched")}</div><p class="sub">${esc(x.intro || "")}</p><div class="mk-i">
 ${fold("The steps and prices", (x.steps || []).map(step).join(""))}${fold("What they get each month", (x.monthly || []).map((s) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${esc(s.name)}</h3></div><b class="mk-price">${esc(s.price)}</b></div>${text(s.gets || "")}</div>`).join(""))}
 ${fold("Before it launches", text(x.before || ""))}${x.blank ? `${fold("Blank plan to fill in", `<div class="mk-text" data-draft>${esc(x.blank)}</div><div class="btnrow"><button class="btn ghost sm" data-copy="1" type="button">Copy blank plan</button></div>`)}` : ""}</div></div>`;
  }

  // ---------- Marketing ----------
  const PAGES = {
    overview() {
      const w = waiting(), f = D.funnel, leads = f.reduce((a, x) => a + x.leads, 0), won = f.reduce((a, x) => a + x.won, 0), rev = f.reduce((a, x) => a + x.revenue, 0), visits = D.hits.reduce((a, x) => a + x.visits, 0);
      const next = D.calendar.filter((x) => x.date >= D.today && !["published", "declined", "idea"].includes(x.status)).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || "")));
      const rep = [...D.reports].sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created))[0];
      const src = {}; for (const d of D.hits) for (const [k, v] of Object.entries(d.src)) src[k] = (src[k] || 0) + v;
      const rows = [...new Set([...f.map((x) => x.src), ...Object.keys(src)])].map((k) => ({ k, v: src[k] || 0, ...(f.find((x) => x.src === k) || { leads: 0, won: 0, revenue: 0 }) })).sort((a, b) => b.revenue - a.revenue || b.leads - a.leads || b.v - a.v);
      return `<div class="kpis">${kpi("Social views", n(sum("views")), "last 30 days")}${kpi("Website visits", n(visits), D.hits.length ? `counted since ${dm(D.hits[0].date)}` : "counting starts now")}${kpi("Leads who came to us", n(leads), leads && visits >= 20 ? `${pct(leads / visits)} of visits` : "forms and messages")}${kpi("Sales from marketing", H.money(rev), `${won} won`, "hl")}</div>
 ${w.length ? card("Needs your OK", "Nothing below goes out until you approve it.", w.map(ask).join("")) : ""}
 ${rep ? card(esc(rep.title), `From the CMO, ${dm(rep.date)}`, text(rep.text)) : ""}
 ${card("Coming up", "", next.length ? more("next", next, 5, post) : empty("Nothing scheduled."))}
 ${card("From post to payment", "Where visitors and leads came from, and what they paid. A lead keeps the source that first brought them in.", rows.length ? `<div class="wrap"><table class="tbl"><tr><th>Source</th><th class="num">Visits</th><th class="num">Leads</th><th class="num">Won</th><th class="num">Collected</th></tr>${rows.map((r) => `<tr><td>${esc(r.k)}</td><td class="num">${n(r.v)}</td><td class="num">${n(r.leads)}</td><td class="num">${n(r.won)}</td><td class="num">${H.money(r.revenue)}</td></tr>`).join("")}</table></div>` : empty("No visits counted yet."))}${draft()}`;
    },
    calendar() {
      const s = [...D.calendar].sort((a, b) => ((a.date || "9") + (a.time || "")).localeCompare((b.date || "9") + (b.time || ""))), up = s.filter((x) => !x.date || x.date >= D.today), old = s.filter((x) => x.date && x.date < D.today).reverse();
      return card("Coming up", "Times are Alberta time.", up.length ? more("up", up, 40, post) : empty("Nothing scheduled.")) + card("Already out", "", old.length ? more("old", old, 15, post) : empty("Nothing yet."));
    },
    ideas: () => card("Idea bank", "Ideas the team has found, best first. They move to the calendar once they're written.", D.ideas.length ? more("ideas", [...D.ideas].sort((a, b) => (b.score || 0) - (a.score || 0)), 30, (x) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${esc(x.title)}</h3><div class="meta">${[pn(x.platform), x.format, x.goal && "Goal: " + x.goal].filter(Boolean).map(esc).join(" · ")}</div></div>${pill(x.status)}</div>${x.hook ? text(x.hook) : ""}${x.basis ? `<p class="meta mk-a">Why: ${esc(x.basis)} ${x.url ? link(x.url, "Source") : ""}</p>` : ""}</div>`) : empty("No ideas yet.")),
    campaigns: () => D.campaigns.length ? D.campaigns.map((x) => { const got = D.funnel.reduce((a, f) => a + (f.campaigns[x.id] || 0), 0);
      return `<div class="card"><div class="mk-h"><h2 class="grow">${esc(x.name)}</h2>${pill(x.status)}</div><p class="sub">${[x.start && dm(x.start) + (x.end ? " to " + dm(x.end) : ""), x.goal && "Goal: " + x.goal].filter(Boolean).map(esc).join(" · ")}</p>${text(x.plan || "")}<div class="grid" style="margin-top:14px"><div><span>For</span>${esc(x.audience || "–")}</div><div><span>Target</span>${esc(x.target || "–")}</div><div><span>Leads so far</span>${n(got)}</div><div><span>Result</span>${esc(x.result || "Too early to say")}</div></div></div>`; }).join("") : card("Campaigns", "", empty("None yet.")),
    inbox() {
      const cats = ["urgent", "lead", "client", "partner", "sales rep", "vendor", "recruitment", "general", "spam"], open = D.inbox.filter((x) => !["done", "sent"].includes(x.status)), done = D.inbox.filter((x) => ["done", "sent"].includes(x.status));
      const item = (x) => `<div class="mk-i"><div class="mk-h"><div class="grow"><h3>${esc(x.business || x.from || "Unknown")}${x.subject ? `: ${esc(x.subject)}` : ""}</h3><div class="meta">${[pn(x.channel), x.at && H.fmtT(x.at), x.contact, x.source?.src && "Came from: " + x.source.src].filter(Boolean).map(esc).join(" · ")}</div></div>${pill(x.status)}</div>${x.text ? text(x.text) : ""}${x.next ? `<p class="meta">Next: ${esc(x.next)}</p>` : ""}${x.draft ? `<details><summary>Reply ready to send</summary><div class="mk-text" data-draft>${esc(x.draft)}</div><div class="btnrow"><button class="btn ghost sm" data-copy="1" type="button">Copy reply</button></div></details>` : ""}${x.leadId ? `<div class="btnrow"><button class="btn ghost sm" data-lead="${esc(x.leadId)}" type="button">Open in CRM</button></div>` : ""}</div>`;
      return card("Messages waiting", "From the website, email, Facebook, Instagram and LinkedIn. Nothing is ever deleted.", open.length ? cats.map((c) => { const l = open.filter((x) => x.category === c).sort((a, b) => String(b.at).localeCompare(String(a.at))); return l.length ? `<div class="sec">${esc(c[0].toUpperCase() + c.slice(1))} (${l.length})</div>${l.map(item).join("")}` : ""; }).join("") : empty("Nothing waiting.")) + card("Dealt with", "", done.length ? more("done", done.sort((a, b) => String(b.at).localeCompare(String(a.at))), 15, item) : empty("Nothing yet."));
    },
    agents: () => card("The department", "Seven roles. They work in one daily run to keep costs down.", D.agents.map((x) => `<div class="mk-i"><h3>${esc(x.name)}</h3>${text(x.job || "")}<div class="grid" style="margin-top:10px"><div><span>Working on</span>${esc(x.doing || "–")}</div><div><span>Last finished</span>${esc(x.last || "–")}${x.lastAt ? ` (${dm(x.lastAt)})` : ""}</div></div></div>`).join("") || empty("Not set up yet.")),
    platforms: () => D.platforms.map((x) => `<div class="card"><div class="mk-h"><h2 class="grow">${esc(x.name)}</h2>${pill(x.status)}</div><p class="sub">${esc(x.how || "")}${x.checked ? ` Checked ${dm(x.checked)}.` : ""}</p><div class="grid"><div><span>Publishing</span>${esc(x.publish || "No")}</div><div><span>Inbox</span>${esc(x.inbox || "No")}</div><div><span>Numbers</span>${esc(x.analytics || "No")}</div><div><span>Permissions</span>${esc(x.perms || "–")}</div>${x.missing ? `<div class="full"><span>Missing</span>${esc(x.missing)}${x.link ? ` <span class="mk-a" style="all:unset">${link(x.link, "Fix it here")}</span>` : ""}</div>` : ""}</div></div>`).join("") || card("Connections", "", empty("Not checked yet.")),
    rivals: () => card("Competitors", "Who else an Alberta business owner finds, and what we do about it.", D.competitors.map((x) => `<div class="mk-i"><h3 class="mk-a">${link(x.url, x.name)}</h3><div class="meta">${esc([x.price, x.checked && "Checked " + dm(x.checked)].filter(Boolean).join(" · "))}</div>${text(x.notes || "")}${x.answer ? `<p class="meta">Our answer: ${esc(x.answer)}</p>` : ""}</div>`).join("") || empty("None yet.")),
    reports: () => card("Reports", "Daily, weekly and monthly.", D.reports.length ? more("reports", [...D.reports].sort((a, b) => b.date.localeCompare(a.date) || b.created.localeCompare(a.created)), 20, (x) => `<div class="mk-i"><h3>${esc(x.title)}</h3><div class="meta">${dm(x.date)} · ${esc(x.kind || "")}</div><details><summary>Read it</summary>${text(x.text)}</details></div>`) : empty("None yet.")),
    log: () => card("Activity log", "Everything the department did on its own, newest first. Rows can't be edited or removed here.", D.activity.length ? `<div class="hist">${more("log", D.activity, 40, (x) => `<div class="hi2 mk-a">${esc(x.what)} ${x.link ? link(x.link, "See it") : ""}<small>${H.fmtT(x.at)} · ${esc(x.agent)}${x.where ? " · " + esc(x.where) : ""}</small></div>`)}</div>` : empty("Nothing yet.")),
  };

  // ---------- Social ----------
  function social() {
    const ps = SOCIAL();
    if (!ps.length) return card("Social media", "", empty("No numbers yet. The next daily run brings them in."));
    const posts = D.posts.filter((p) => plat === "all" || p.platform === plat), ranked = [...posts].sort((a, b) => (b.views || 0) - (a.views || 0)), g = ps.reduce((t, p) => { const o = before(p, 7); return o ? t + (last(p).followers || 0) - (o.followers || 0) : t; }, 0);
    const daily = (p) => { const m = last(p); return (m.daily || []).filter((x) => x && x.date); };
    const charts = ps.filter((p) => (plat === "all" || p === plat) && daily(p).length > 1).map((p) => card(`${esc(pn(p))}: views by day`, "", bars(daily(p), pn(p) + " views by day")));
    const shown = ps.filter((p) => plat === "all" || p === plat), asOf = (p, d) => D.metrics.filter((m) => m.platform === p && m.date <= d).sort((a, b) => a.date.localeCompare(b.date)).pop() || {};
    const hist = [...new Set(D.metrics.filter((m) => shown.includes(m.platform)).map((m) => m.date))].sort().reverse().map((date) => { const t = shown.map((p) => asOf(p, date)), add = (k) => t.reduce((a, m) => a + (m[k] || 0), 0); return { date, f: add("followers"), v: add("views"), i: add("interactions") }; });
    const fmt = {}; for (const p of posts) { const k = p.format || "other", x = fmt[k] ||= { k, c: 0, v: 0, e: 0 }; x.c++; x.v += p.views || 0; x.e += ENGAGE(p); }
    const visits = D.hits.reduce((a, d) => a + Object.entries(d.src).filter(([k]) => /^(instagram|facebook|linkedin|fb|ig|li)/.test(k)).reduce((x, [, v]) => x + v, 0), 0);
    return `<div class="kpis">${kpi("Followers", n(sum("followers")), g ? `${g > 0 ? "+" : ""}${g} in a week` : "all accounts", "hl")}${kpi("Views", n(sum("views")), "last 30 days")}${kpi("Interactions", n(sum("interactions")), "likes, comments, shares, saves")}${kpi("Visits to our site", n(visits), "from social links")}</div>
 ${card("By platform", `Last 30 days. Updated ${dm(hist[0]?.date || D.metrics.map((m) => m.date).sort().pop())}.`, `<div class="wrap"><table class="tbl"><tr><th>Platform</th><th class="num">Followers</th><th class="num">Views</th><th class="num">People</th><th class="num">Interactions</th><th class="num">Rate</th><th class="num">Profile visits</th><th class="num">Messages</th></tr>${ps.map((p) => { const m = last(p); return `<tr><td class="mk-a"><b>${link(m.url, pn(p))}</b></td><td class="num">${n(m.followers)}</td><td class="num">${n(m.views)}</td><td class="num">${n(m.reach)}</td><td class="num">${n(m.interactions)}</td><td class="num">${m.views ? pct((m.interactions || 0) / m.views) : "–"}</td><td class="num">${n(m.profileVisits)}</td><td class="num">${n(m.messages)}</td></tr>`; }).join("")}</table></div><p class="meta" style="margin-top:10px">Rate is interactions divided by views. A dash means the platform doesn't give us that number.</p>`)}
 <div class="chips">${["all", ...ps].map((p) => `<button type="button" data-p="${esc(p)}" class="${p === plat ? "on" : ""}">${p === "all" ? "All platforms" : esc(pn(p))}</button>`).join("")}</div>
 ${charts.join("")}
 ${card("Posts, most viewed first", "", ranked.length ? `<div class="wrap"><table class="tbl"><tr><th>Post</th><th class="num">Views</th><th class="num">Likes</th><th class="num">Comments</th><th class="num">Shares</th><th class="num">Rate</th></tr>${(all.posts ? ranked : ranked.slice(0, 15)).map((p) => `<tr><td class="t mk-a">${link(p.url, p.title)}<div class="meta">${[pn(p.platform), p.format, dm(p.date)].filter(Boolean).map(esc).join(" · ")}</div></td><td class="num">${n(p.views)}</td><td class="num">${n(p.likes)}</td><td class="num">${n(p.comments)}</td><td class="num">${n(p.shares)}</td><td class="num">${p.views ? pct(ENGAGE(p) / p.views) : "–"}</td></tr>`).join("")}</table></div>${!all.posts && ranked.length > 15 ? `<div class="btnrow" style="margin-top:12px"><button class="btn ghost sm" data-all="posts" type="button">Show all ${ranked.length}</button></div>` : ""}` : empty("No posts yet."))}
 ${Object.keys(fmt).length > 1 ? card("What kind of post works", "Average per post.", `<div class="wrap"><table class="tbl"><tr><th>Kind</th><th class="num">Posts</th><th class="num">Views each</th><th class="num">Interactions each</th></tr>${Object.values(fmt).sort((a, b) => b.v / b.c - a.v / a.c).map((x) => `<tr><td>${esc(x.k)}</td><td class="num">${x.c}</td><td class="num">${n(Math.round(x.v / x.c))}</td><td class="num">${(x.e / x.c).toFixed(1)}</td></tr>`).join("")}</table></div>`) : ""}
 ${hist.length > 1 ? card("Growth over time", "", `<div class="wrap"><table class="tbl"><tr><th>Day</th><th class="num">Followers</th><th class="num">Views, 30 days</th><th class="num">Interactions</th></tr>${hist.slice(0, 30).map((h) => `<tr><td>${dm(h.date)}</td><td class="num">${n(h.f)}</td><td class="num">${n(h.v)}</td><td class="num">${n(h.i)}</td></tr>`).join("")}</table></div>`) : ""}`;
  }

  function draw() {
    if (!D || !$("#marketing-p")) return;
    const c = { inbox: D.inbox.filter((x) => !["done", "sent"].includes(x.status)).length, overview: waiting().length };
    $("#mkViews").innerHTML = VIEWS.map(([k, t]) => `<button type="button" data-v="${k}" class="${k === view ? "on" : ""}">${t}${c[k] ? `<b>${c[k]}</b>` : ""}</button>`).join("");
    $("#mkBody").innerHTML = PAGES[view]();
    $("#soBody").innerHTML = social();
  }

  window.MARKETING = { init(h) { H = h; shell(); if ($("#marketing-p.on,#social-p.on")) load(); } };
})();
