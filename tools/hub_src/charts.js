// Charts on the Marketing and Revenue tabs: head office only. Loaded by owner.js, and the edge gate 404s it for reps.
// Counts come from /hub/api/crm/charts (netlify/lib/charts.mjs), the rest from what each tab already loaded.
// Real numbers only. With no data a chart shows its real zero and says so, never a sample.
(function () {
  const GOAL = 1e6, STOPS = [1e3, 5e3, 1e4, 25e3, 5e4, 1e5, 25e4, 5e5, GOAL]; // same stops as Hot Work (founder.js)
  const BLUE = "#338ced", ORANGE = "#e76624", AQUA = "#00a888", WHITE = "#e5e5e5"; // checked for colour blindness on #111
  let H, C = null, at = 0, busy = null, mk = null, rev = null, tip;
  const $ = (s) => document.querySelector(s), esc = (s) => H.esc(s), sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
  const n = (v) => Number(v || 0).toLocaleString("en-CA"), money = (v) => H.money(v);
  const short = (v) => { const f = (x, u) => "$" + +x.toFixed(x < 10 ? 1 : 0) + u; return v >= 1e6 ? f(v / 1e6, "M") : v >= 1e4 ? f(v / 1e3, "K") : "$" + n(Math.round(v)); };
  const dm = (d) => new Date(d + "T12:00:00").toLocaleDateString([], { month: "short", day: "numeric" }), mon = (m) => new Date(m + "-15T12:00:00").toLocaleDateString([], { month: "short" }), monL = (m) => new Date(m + "-15T12:00:00").toLocaleDateString([], { month: "long", year: "numeric" });
  const top = (v, low) => { let p = low; for (;;) for (const k of [1, 2, 4, 5, 10]) { if (p * k >= v) return p * k; if (k === 10) p *= 10; } };
  const s_ = (k, one, many = one + "s") => `${n(k)} ${k === 1 ? one : many}`;

  const CSS = `.ch-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-bottom:14px}.ch-grid .card{margin:0}.ch-wide{grid-column:1/-1}
.ch .sub{margin-bottom:18px}.ch-none{color:var(--ink2);font-size:13.5px;margin-top:14px;padding-left:12px;border-left:2px solid var(--line2)}
.ch details{margin-top:14px}.ch summary{cursor:pointer;color:var(--mut);font-size:13px;font-weight:600;width:max-content}.ch summary:hover{color:var(--ink)}.ch details .wrap{margin-top:8px;max-height:280px;overflow:auto}
.ch-key{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12.5px;color:var(--ink2);margin-bottom:14px}.ch-key i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;background:var(--c)}
.ch-plot{position:relative;height:190px;margin-left:48px}.ch-y{position:absolute;left:0;right:0;border-top:1px solid var(--line)}.ch-y:first-child{border-color:var(--line2)}.ch-y span{position:absolute;right:calc(100% + 8px);top:-8px;font-size:11.5px;line-height:16px;color:var(--mut);white-space:nowrap}
.ch-ax{display:flex;justify-content:space-between;color:var(--mut);font-size:12px;margin-top:7px}.ch-ax.in{margin-left:48px}.ch-ax.each span{flex:1;text-align:center}
.ch-plot svg,.ch-sp svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.ch-goal{position:absolute;left:0;right:0;border-top:1.5px dashed var(--ink2)}.ch-goal span{position:absolute;right:0;bottom:4px;font-size:12px;color:var(--ink2)}
.ch-dot{position:absolute;width:10px;height:10px;margin:-5px;border-radius:50%;background:#fff;box-shadow:0 0 0 2px var(--card),0 0 18px 4px rgba(255,255,255,.45)}
.ch-cols{position:absolute;inset:0;display:flex;gap:2px}.ch-cols>div{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center}
.ch-cols b{font-size:12px;font-weight:600;color:var(--ink);margin-bottom:3px}.ch-cols i{display:block;width:100%;max-width:24px;flex:none;background:var(--c)}.ch-cols i:first-of-type{border-radius:4px 4px 0 0}.ch-cols i:not(:last-child){min-height:4px;border-bottom:2px solid var(--card)}
.ch-w{--c:linear-gradient(180deg,#fff,#8f8f8f)}
.ch-hits{position:absolute;inset:0;display:flex;outline:0;z-index:1}.ch-hits>div{flex:1;min-width:0;border-radius:4px}.ch-hits>div:hover,.ch-hits>div.at{background:rgba(255,255,255,.07)}.ch-hits:focus-visible{outline:2px solid var(--amb);outline-offset:4px;border-radius:6px}
.ch-big{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px;margin:10px 0 16px;color:var(--mut);font-size:15px}.ch-big b{font-size:52px;line-height:1;letter-spacing:-2px;color:#fff;font-weight:700}
.ch-stops{display:grid;grid-template-columns:repeat(9,1fr);gap:4px;margin-bottom:6px}.ch-stops i{display:block;height:12px;border-radius:4px;background:#2a2a2a;overflow:hidden}.ch-stops i:after{content:"";display:block;height:100%;width:var(--w);background:linear-gradient(90deg,#9a9a9a,#fff)}.ch-stops span{display:block;text-align:right;font-size:11.5px;color:var(--mut);margin-top:5px}.ch-stops .next i{box-shadow:0 0 0 1px var(--ink2),0 0 20px rgba(255,255,255,.18)}.ch-stops .next span{color:#fff;font-weight:700}
.ch-row{display:grid;grid-template-columns:minmax(92px,132px) minmax(0,1fr) auto;gap:12px;align-items:center;padding:8px 0;font-size:14px;outline-offset:2px;border-radius:6px}.ch-row u{display:block;height:20px;border-radius:0 4px 4px 0;text-decoration:none;background:linear-gradient(90deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border-left:1px solid var(--line2)}.ch-row u i{display:block;height:100%;border-radius:0 4px 4px 0;background:linear-gradient(90deg,#8f8f8f,#fff)}.ch-row:hover u i{filter:brightness(1.15)}
.ch-row>span{color:var(--ink2);overflow-wrap:anywhere}.ch-row>b{min-width:max(44px,var(--n,0));text-align:right;font-variant-numeric:tabular-nums}
.ch-lanes{position:relative;--lab:148px}.ch-lane{display:grid;grid-template-columns:var(--lab) minmax(0,1fr);align-items:end;padding:10px 0 0}.ch-lab{padding-right:14px;font-size:13px;color:var(--mut);line-height:1.3}.ch-lab b{display:block;color:var(--ink);font-size:22px;letter-spacing:-.5px}
.ch-sp{position:relative;height:56px;border-bottom:1px solid var(--line2)}.ch-sp i{max-width:14px}.ch-lanes>.ch-hits{left:var(--lab);bottom:26px}.ch-lanes>.ch-ax{margin-left:var(--lab);height:19px}
.ch-pf{display:grid;grid-template-columns:150px repeat(2,minmax(0,1fr));gap:22px;padding:16px 0;border-top:1px solid var(--line);align-items:end}.ch-pf:first-of-type{border-top:0;padding-top:0}.ch-pf h3{font-size:15.5px;align-self:center}.ch-pf p{font-size:13px;color:var(--mut);margin-bottom:6px}.ch-pf p b{color:var(--ink);font-size:20px;letter-spacing:-.4px;margin-right:5px}.ch-no{height:56px;display:flex;align-items:center;font-size:13px;color:var(--mut);border-bottom:1px solid var(--line)}
#chTip{position:fixed;z-index:60;pointer-events:none;background:var(--card2);border:1px solid var(--line2);border-radius:10px;padding:9px 12px;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.6);max-width:250px}#chTip p{color:var(--mut);font-size:12px;margin-bottom:3px}#chTip div{display:flex;align-items:center;gap:7px;color:var(--ink2)}#chTip div i{width:12px;height:3px;border-radius:2px;flex:none}#chTip b{color:#fff}
@media(max-width:700px){.ch-grid{grid-template-columns:minmax(0,1fr)}.ch-plot{height:170px}.ch-lanes{--lab:0px}.ch-lane{grid-template-columns:minmax(0,1fr)}.ch-lab{display:flex;align-items:baseline;gap:7px;padding-bottom:4px}.ch-sp,.ch-no{height:46px}.ch-pf{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 16px}.ch-pf h3{grid-column:1/-1}.ch-big b{font-size:44px}.ch-stops{gap:3px}.ch-stops span{font-size:10.5px;letter-spacing:-.2px}.ch-row{grid-template-columns:92px minmax(0,1fr) auto;gap:10px}}
@media(prefers-reduced-motion:no-preference){.panel.on .ch-cols>div{transform-origin:bottom;animation:chUp .5s cubic-bezier(.2,.8,.2,1)}.panel.on :is(.ch-row u i,.ch-stops i:after){transform-origin:left;animation:chOut .6s cubic-bezier(.2,.8,.2,1)}@keyframes chUp{from{transform:scaleY(0)}}@keyframes chOut{from{transform:scaleX(0)}}}`;

  // ---------- pieces ----------
  // A tooltip is a title and rows of [value, label, colour], carried on the element and drawn with textContent.
  const tipA = (title, rows) => `data-tip="${esc(JSON.stringify([title, ...rows]))}"`;
  const hits = (label, list) => `<div class="ch-hits" tabindex="0" role="group" aria-label="${esc(label)}. Use the arrow keys to read each one.">${list.map(([t, r]) => `<div ${tipA(t, r)}></div>`).join("")}</div>`;
  const table = (head, rows) => `<details><summary>See the numbers</summary><div class="wrap"><table class="tbl"><tr>${head.map((h, i) => `<th${i ? ' class="num"' : ""}>${h}</th>`).join("")}</tr>${rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? ' class="num"' : ""}>${esc(c)}</td>`).join("")}</tr>`).join("")}</table></div></details>`;
  const card = (title, sub, body, wide) => `<div class="card ch${wide ? " ch-wide" : ""}"><h2>${title}</h2><p class="sub">${sub}</p>${body}</div>`;
  const none = (t) => `<p class="ch-none">${t}</p>`;
  const key = (list) => `<div class="ch-key">${list.map(([t, c]) => `<span><i style="--c:${c}"></i>${t}</span>`).join("")}</div>`;
  const grid = (max, f) => [0, max / 2, max].map((v) => `<div class="ch-y" style="bottom:${(v / max) * 100}%"><span>${f(v)}</span></div>`).join("");
  const bar = (v, max, c) => (v > 0 ? `<i style="height:${Math.max(2, (v / max) * 100)}%${c ? `;--c:${c}` : ""}"></i>` : "");
  const cols = (vals, c) => { const max = Math.max(1, ...vals.map((v) => v || 0)); return `<div class="ch-cols">${vals.map((v) => `<div>${bar(v, max, c)}</div>`).join("")}</div>`; };
  const row = (name, v, max, f, tipRows) => `<div class="ch-row" style="--n:${f(max).length}ch" ${tipA(name, tipRows)}><span>${esc(name)}</span><u><i style="width:${v > 0 ? Math.max(1, (v / max) * 100) : 0}%"></i></u><b>${f(v)}</b></div>`;
  let gid = 0;
  function area(pts, color = "#fff") { // pts: [x, y] in percent, y up
    const id = "chG" + ++gid, p = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${(100 - y).toFixed(2)}`).join("");
    return `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${p}L${pts[pts.length - 1][0]} 100L${pts[0][0]} 100Z" fill="url(#${id})"/><path d="${p}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`;
  }

  // ---------- Revenue ----------
  function road(R) {
    const made = R.all.gross, i = STOPS.findIndex((x) => x > made), next = i < 0 ? GOAL : STOPS[i], first = C.cash[0]?.date, DAY = 864e5, t = (d) => Date.parse(d + "T12:00:00Z");
    const len = Math.max(30, first ? Math.round((t(C.today) - t(first)) / DAY) + 2 : 30), by = Object.fromEntries(C.cash.map((c) => [c.date, c.amount])); let run = 0;
    const days = Array.from({ length: len }, (_, k) => { const date = new Date(t(C.today) - (len - 1 - k) * DAY).toISOString().slice(0, 10), got = by[date] || 0; run += got; return { date, got, run }; });
    const max = next * 1.12, end = days[len - 1], x = (k) => ((k + 0.5) / len) * 100, pts = [];
    days.forEach((d, k) => { if (k && d.got) pts.push([x(k), (days[k - 1].run / max) * 100]); pts.push([x(k), (d.run / max) * 100]); });
    const stops = STOPS.map((s, k) => { const from = k ? STOPS[k - 1] : 0, w = Math.max(0, Math.min(1, (made - from) / (s - from))) * 100; return `<div class="${k === i ? "next" : ""}"><i style="--w:${w.toFixed(1)}%"></i><span>${s === GOAL ? "$1M" : "$" + s / 1e3 + "K"}</span></div>`; }).join("");
    const step = Math.max(1, Math.ceil(len / 60)), hit = days.filter((_, k) => (len - 1 - k) % step === 0);
    return card("The road to $1,000,000", "Every payment received so far, before commission and fees.", `<div class="ch-big"><b>${money(made)}</b><span>${i < 0 ? "You did it. One million." : `collected, ${money(next - made)} to the next stop`}</span></div>
 <div class="ch-stops" role="img" aria-label="${money(made)} of $1,000,000. Next stop ${money(next)}.">${stops}</div><p class="meta" style="margin-bottom:22px">Each block is one stop. They aren't drawn to scale.</p>
 <div class="ch-plot">${[0, next / 2].map((v) => `<div class="ch-y" style="bottom:${(v / max) * 100}%"><span>${short(v)}</span></div>`).join("")}<div class="ch-goal" style="bottom:${(next / max) * 100}%"><span>Next stop ${money(next)}</span></div>${area(pts)}<div class="ch-dot" style="left:${x(len - 1)}%;bottom:${(end.run / max) * 100}%"></div>${hits("Total collected by day", hit.map((d) => [dm(d.date), [[money(d.run), "collected in total", "#fff"], ...(d.got && step === 1 ? [[money(d.got), "that day", ""]] : [])]]))}</div>
 <div class="ch-ax in"><span>${dm(days[0].date)}</span><span>Today</span></div>${made ? table(["Day", "Received", "Total"], days.filter((d) => d.got).reverse().map((d) => [dm(d.date), money(d.got), money(d.run)])) : none("No payments yet, so the line sits at $0. It climbs with the first one.")}`, 1);
  }
  function split(R) {
    const M = R.monthly, max = top(Math.max(...M.map((m) => m.gross)), 1e3), parts = [["Merriton keeps", AQUA, (m) => Math.max(0, m.net)], ["Reps", ORANGE, (m) => m.commission + m.spiffs], ["Stripe fees", BLUE, (m) => m.fees]], any = M.some((m) => m.gross);
    return card("Where each dollar goes", "Collected each month, and who it goes to. Reps means commission and bonuses.", key(parts.map(([t, c]) => [t, c])) + `<div class="ch-plot">${grid(max, short)}<div class="ch-cols">${M.map((m) => `<div>${m.gross ? `<b>${short(m.gross)}</b>` : ""}${[...parts].reverse().map(([, c, f]) => (f(m) ? `<i style="height:${(f(m) / max) * 100}%;--c:${c}"></i>` : "")).join("")}</div>`).join("")}</div>${hits("Collected by month", M.map((m) => [monL(m.month), [[money(m.gross), "collected", ""], ...parts.map(([t, c, f]) => [money(f(m)), t, c])]]))}</div><div class="ch-ax in each">${M.map((m) => `<span>${mon(m.month)}</span>`).join("")}</div>${any ? "" : none("Nothing collected yet.")}`);
  }
  function monthly() {
    const M = C.mrr, now = M[M.length - 1], max = top(Math.max(...M.map((m) => m.amount)), 100);
    return card("Monthly income", `From plans people pay every month. Right now: ${money(now.amount)} from ${s_(now.plans, "plan")}.`, `<div class="ch-plot">${grid(max, short)}<div class="ch-cols ch-w">${M.map((m) => `<div>${m.amount ? `<b>${short(m.amount)}</b>` : ""}${bar(m.amount, max)}</div>`).join("")}</div>${hits("Monthly income by month", M.map((m) => [monL(m.month), [[money(m.amount), "a month", "#fff"], [n(m.plans), m.plans === 1 ? "plan" : "plans", ""]]]))}</div><div class="ch-ax in each">${M.map((m) => `<span>${mon(m.month)}</span>`).join("")}</div>${M.some((m) => m.amount) ? table(["Month", "Plans", "A month"], [...M].reverse().map((m) => [monL(m.month), n(m.plans), money(m.amount)])) : none("No monthly plans yet.")}`);
  }
  function commission(R) {
    const L = [...R.reps].sort((a, b) => b.commission - a.commission), max = Math.max(1, ...L.map((r) => r.commission)), cur = R.monthly[R.monthly.length - 1];
    return card("Commission earned", `All time, by rep. This month: ${money(cur.commission)}${cur.spiffs ? ` and ${money(cur.spiffs)} in bonuses` : ""}. Payouts aren't recorded here, so this isn't what is still owed.`, (L.length ? L.slice(0, 8).map((r) => row(r.rep, r.commission, max, money, [[money(r.commission), "commission", "#fff"], [money(r.revenue), "collected from their customers", ""]])).join("") + (L.length > 8 ? table(["Rep", "Collected", "Commission"], L.map((r) => [r.rep, money(r.revenue), money(r.commission)])) : "") : "") + (L.some((r) => r.commission) ? "" : none(L.length ? "No commission earned yet." : "No active reps yet.")));
  }
  function play() {
    const P = C.play, max = Math.max(1, ...P.map((p) => p.worth)), all = sum(P, (p) => p.worth);
    return card("Deals in play", all ? `${money(all)} at list price if every one bought. None of it is collected yet.` : "Open deals at list price. None of it is collected yet.", P.map((p) => row(p.name, p.worth, max, money, [[money(p.worth), "at list price", "#fff"], [n(p.n), p.n === 1 ? "business" : "businesses", ""]])).join("") + (all ? table(["Step", "Businesses", "At list price"], P.map((p) => [p.name, n(p.n), money(p.worth)])) : none("No one has answered us yet.")));
  }

  // ---------- Marketing ----------
  function path() {
    const P = C.path, max = Math.max(1, P[0].n), at2 = P.findIndex((p, i) => i > 0 && p.n === 0);
    return card("From stranger to customer", "How many businesses got at least this far. In touch counts emails, calls and visits, and people who came to us.", P.map((p, i) => row(p.name, p.n, max, n, [[n(p.n), p.n === 1 ? "business" : "businesses", "#fff"], ...(i && P[i - 1].n ? [[+((p.n / P[i - 1].n) * 100).toFixed(1) + "%", `of ${P[i - 1].name.toLowerCase()}`, ""]] : [])])).join("") +
      (P[0].n ? table(["Step", "Businesses", "From the step before"], P.map((p, i) => [p.name, n(p.n), i && P[i - 1].n ? +((p.n / P[i - 1].n) * 100).toFixed(1) + "%" : "–"])) : "") + (at2 > 0 ? none(`No one has reached “${P[at2].name}” yet.`) : ""));
  }
  function pages(D) {
    const by = {}; for (const d of D.hits) for (const [k, v] of Object.entries(d.pages || {})) by[k] = (by[k] || 0) + v;
    const L = Object.entries(by).sort((a, b) => b[1] - a[1]), max = Math.max(1, ...L.map((x) => x[1])), name = (p) => (p === "/" ? "Home page" : p[1].toUpperCase() + p.slice(2).replace(/\/$/, "").replace(/-/g, " ")).replace(/^Hvac/, "HVAC");
    return card("Most opened pages", "Page views in the last 30 days.", L.slice(0, 6).map(([p, v]) => row(name(p), v, max, n, [[n(v), v === 1 ? "view" : "views", "#fff"]])).join("") + (L.length > 6 ? table(["Page", "Views"], L.slice(0, 40).map(([p, v]) => [name(p), n(v)])) : "") + (L.length ? "" : none("No views counted yet.")));
  }
  function pulse(D) {
    const d = C.daily, vis = Object.fromEntries(D.hits.map((h) => [h.date, h.visits])), since = D.hits[0]?.date, V = d.map((x) => (since && x.date >= since ? vis[x.date] || 0 : null));
    const L = [["Emails to owners", d.map((x) => x.emails), n, BLUE], ["Website visits", V, n, ORANGE], ["Came to us", d.map((x) => x.came), n, AQUA], ["Collected", d.map((x) => x.cash), money, WHITE]];
    return card("The last 30 days", `What went out, and what came back. Each row has its own scale.${since && since > d[0].date ? ` Visits are counted since ${dm(since)}.` : ""}`, `<div class="ch-lanes">${L.map(([t, v, f, c]) => `<div class="ch-lane"><div class="ch-lab"><b>${f(sum(v, (x) => x || 0))}</b>${t}</div><div class="ch-sp">${cols(v, c)}</div></div>`).join("")}<div class="ch-ax"><span>${dm(d[0].date)}</span><span>Today</span></div>${hits("The last 30 days", d.map((x, i) => [dm(x.date), L.map(([t, v, f, c]) => [v[i] === null ? "–" : f(v[i]), t.toLowerCase(), c])]))}</div>${table(["Day", ...L.map((x) => x[0])], d.map((x, i) => [dm(x.date), ...L.map(([, v, f]) => (v[i] === null ? "–" : f(v[i])))]).reverse())}`, 1);
  }
  const PF = { instagram: ["Instagram", /^(instagram|ig)(-|$)/], facebook: ["Facebook Page", /^(facebook|fb)(-(?!groups?$)|$)/], "facebook-groups": ["Facebook groups", /^(facebook|fb)-groups?$/], linkedin: ["LinkedIn", /^(linkedin|li)(-|$)/], tiktok: ["TikTok", /^tiktok(-|$)/] };
  function platforms(D) {
    const last = {}; for (const m of [...D.metrics].sort((a, b) => a.date.localeCompare(b.date))) last[m.platform] = m;
    const clicks = (p, d) => sum(Object.entries(d.src || {}), ([k, v]) => ((PF[p]?.[1] || { test: (x) => x === p }).test(k) ? v : 0)), since = D.hits[0]?.date;
    const ids = [...new Set([...Object.keys(last), ...Object.keys(PF).filter((p) => sum(D.hits, (d) => clicks(p, d)))])];
    const days = C.daily.map((x) => x.date), hit = Object.fromEntries(D.hits.map((h) => [h.date, h]));
    const body = ids.map((p) => {
      const m = last[p], dv = Object.fromEntries((m?.daily || []).filter((x) => x && x.date).map((x) => [x.date, x.v || 0])), v = days.map((d) => dv[d] ?? null), c = days.map((d) => (since && d >= since ? (hit[d] ? clicks(p, hit[d]) : 0) : null)), got = v.filter((x) => x !== null).length, t = PF[p]?.[0] || p;
      const hs = (label, a, one, color) => hits(`${t} ${label} by day`, days.map((d, i) => [dm(d), [[a[i] === null ? "–" : n(a[i]), one, color]]]));
      return `<div class="ch-pf"><h3>${esc(t)}</h3><div><p><b>${m?.views == null ? "–" : n(m.views)}</b>views</p>${got > 1 ? `<div class="ch-sp">${cols(v, WHITE)}${hs("views", v, "views", WHITE)}</div>` : '<div class="ch-no">No daily numbers yet</div>'}</div><div><p><b>${n(sum(c, (x) => x || 0))}</b>${sum(c, (x) => x || 0) === 1 ? "click" : "clicks"} to our site</p><div class="ch-sp">${cols(c, ORANGE)}${hs("clicks", c, "clicks", ORANGE)}</div></div></div>`;
    }).join("");
    return card("Seen and clicked, by platform", `Last 30 days, ${dm(days[0])} to today. Each chart has its own scale.`, body || none("No social numbers yet. The next daily run brings them in."), 1);
  }

  // ---------- filling the tabs ----------
  async function need() {
    if (C && Date.now() - at < 60000) return true;
    try { busy ||= H.api("/charts"); C = await busy; at = Date.now(); return true; } catch { return !!C; } finally { busy = null; }
  }
  async function fill(sel, get, draw) {
    if (!get() || !$(sel)) return;
    if (C) draw(); // what we have now, then again with fresh numbers
    const was = at, ok = await need();
    if (!$(sel)) return;
    if (!ok) $(sel).innerHTML = '<p class="empty">The charts didn’t load. Open this tab again to retry.</p>';
    else if (at !== was || !$(sel).firstChild) draw();
  }
  const put = (sel, html) => { const el = $(sel); if (el) { const open = [...el.querySelectorAll("details")].map((d) => d.open); el.innerHTML = html; el.querySelectorAll("details").forEach((d, i) => (d.open = !!open[i])); } };
  const grid2 = (...c) => `<div class="ch-grid">${c.join("")}</div>`;
  const drawM = () => put("#mkCharts", grid2(path(), pages(mk), pulse(mk), platforms(mk))), drawR = () => put("#rCharts", grid2(road(rev), split(rev), monthly(), play(), commission(rev)));

  // ---------- tooltip: mouse, touch and arrow keys ----------
  function show(el) {
    const [title, ...rows] = JSON.parse(el.dataset.tip); tip.textContent = "";
    tip.appendChild(document.createElement("p")).textContent = title;
    for (const [v, label, c] of rows) { const d = tip.appendChild(document.createElement("div")); if (c) d.appendChild(document.createElement("i")).style.background = c; d.appendChild(document.createElement("b")).textContent = v; d.append(label); }
    tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, x = r.left + Math.min(r.width, 320) / 2 - w / 2, y = r.top - h - 8;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + "px"; tip.style.top = Math.max(8, y) + "px";
  }
  const hide = () => { tip.hidden = true; document.querySelectorAll(".ch-hits .at").forEach((x) => x.classList.remove("at")); };
  function init(h) {
    H = h;
    document.head.insertAdjacentHTML("beforeend", `<style>${CSS}</style>`);
    tip = document.body.appendChild(document.createElement("div")); tip.id = "chTip"; tip.hidden = true;
    const over = (e) => { const el = e.target.closest?.(".ch [data-tip]"); el ? show(el) : hide(); };
    document.addEventListener("pointerover", over); document.addEventListener("pointerdown", over); addEventListener("scroll", hide, { passive: true });
    document.addEventListener("focusout", (e) => e.target.matches?.(".ch-hits") && hide());
    document.addEventListener("keydown", (e) => {
      const box = e.target.closest?.(".ch-hits"); if (!box || !["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault(); const k = [...box.children], i = k.findIndex((x) => x.classList.contains("at")), j = i < 0 ? k.length - 1 : Math.max(0, Math.min(k.length - 1, i + (e.key === "ArrowRight" ? 1 : -1)));
      hide(); k[j].classList.add("at"); show(k[j]);
      box.setAttribute("aria-label", tip.innerText.replace(/\n+/g, ", "));
    });
    window.OWNER?.render(); const d = window.MARKETING?.data?.(); if (d) window.CHARTS.marketing(d);
  }
  window.CHARTS = {
    init,
    marketing(d) { if (H) { mk = d; fill("#mkCharts", () => mk, drawM); } },
    revenue(r) { if (H) { rev = r; fill("#rCharts", () => rev, drawR); } },
  };
})();
