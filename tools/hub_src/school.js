// Sales school page: lessons with quizzes, objection gym, call simulator, final exam. Words live in school_data.js.
(function () {
  const D = window.SCHOOL_DATA, L = D.sections.flatMap((s, i) => s.lessons.map((l) => ({ ...l, sec: i }))), PASS = 17;
  const RANKS = [["Rookie", 0], ["Tracker", 0.25], ["Hunter", 0.5], ["Closer", 0.75], ["Wolf", 1]];
  let H, P = { done: {}, exam: 0 }, TEAM = null, unsaved = [], view = "home";
  const root = () => document.getElementById("schoolRoot"), q = (s) => root().querySelector(s), qa = (s) => [...root().querySelectorAll(s)];
  const first = () => H.state().ME.name.split(" ")[0];
  const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const inl = (s) => H.esc(s.replaceAll("[your name]", first())).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[([^\]]+)\]\(((?:https:\/\/|\/)[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const nDone = (p) => L.filter((l) => p.done[l.id]).length;
  const wolf = (p) => nDone(p) === L.length && p.exam >= PASS;
  const rank = (p) => { const f = nDone(p) / L.length; return wolf(p) ? "Wolf" : RANKS.slice(0, 4).filter((r) => f >= r[1]).pop()[0]; };

  function render(text) {
    let out = "", list = "";
    const close = () => { if (list) out += `</${list}>`; list = ""; };
    const item = (tag, s) => { if (list !== tag) { close(); out += `<${tag}>`; list = tag; } out += `<li>${inl(s)}</li>`; };
    for (const ln of text.trim().split("\n")) {
      const m = ln.match(/^(#|>|-|!|~|x|v|\d+\.) (.+)$/);
      if (!m) { close(); if (ln.trim()) out += `<p>${inl(ln)}</p>`; continue; }
      const [, k, s] = m;
      if (k === "-") { item("ul", s); continue; }
      if (/\d/.test(k)) { const n = parseInt(k); if (list !== "ol") { close(); out += `<ol start="${n}">`; list = "ol"; } out += `<li>${inl(s)}</li>`; continue; }
      close();
      out += k === "#" ? `<h3>${inl(s)}</h3>` : k === ">" ? `<div class="sc-say"><small>Say this</small>${inl(s)}</div>`
        : k === "x" ? `<div class="sc-vs x"><small>Weak</small>${inl(s)}</div>` : k === "v" ? `<div class="sc-vs v"><small>Strong</small>${inl(s)}</div>`
        : k === "!" ? `<div class="sc-key">${inl(s)}</div>` : `<div class="sc-key do"><small>Practice</small>${inl(s)}</div>`;
    }
    close();
    return out;
  }

  // ----- saving: every finish is kept on the device until head office's copy has it -----
  const LS = () => "mhub_school_" + H.state().ME.name;
  function merge(p) { P = { done: { ...P.done, ...p.done }, exam: Math.max(P.exam || 0, p.exam || 0) }; }
  function keep() { try { localStorage.setItem(LS(), JSON.stringify(unsaved)); } catch {} }
  function save(body) {
    if (body.id) { if (P.done[body.id]) return; P.done[body.id] = new Date().toISOString(); } else P.exam = Math.max(P.exam || 0, body.exam);
    unsaved.push(body); keep(); flush();
  }
  let flushing = false;
  async function flush() {
    if (flushing) return; flushing = true;
    try { while (unsaved.length) { const d = await H.api("/school", unsaved[0]); merge(d.me); unsaved.shift(); keep(); } }
    catch { H.toast("Saved on this device. It will sync when you're back online."); } finally { flushing = false; }
  }

  function go(html, v) { view = v || ""; root().innerHTML = html; scrollTo(0, 0); const b = q("[data-home]"); if (b) b.onclick = home; }
  const back = '<button class="sc-back" type="button" data-home>← All lessons</button>';

  function home() {
    const n = nDone(P), next = L.find((l) => !P.done[l.id]), pct = Math.round((n / L.length) * 100), r = rank(P);
    const cta = next ? `<button class="btn big" type="button" data-l="${next.id}">${n ? "Continue" : "Start"}: ${H.esc(next.t)}</button>`
      : wolf(P) ? '<button class="btn big" type="button" data-g="gym">Stay sharp in the Objection gym</button>' : '<button class="btn big" type="button" data-g="exam">Take the final exam</button>';
    const tag = (id, todo) => P.done[id] ? '<em class="ok">✓ Done</em>' : `<em>${todo}</em>`;
    go(`<div class="sc-hero"><h2>${wolf(P) ? "You're a certified Wolf 🐺" : "Wolf School"}</h2><p class="sub" style="margin-bottom:0">${wolf(P) ? "Every lesson done and the exam passed. Now go and use it." : `Learn to own every sales call, start to finish. ${L.length} short lessons, about ${Math.round(L.reduce((a, l) => a + l.m, 0) / 60 * 2) / 2} hours in total. Go at your own pace.`}</p>
      <div class="prog"><i style="width:${pct}%"></i></div><div class="sc-ranks">${RANKS.map(([k, f]) => `<span class="${k === "Wolf" ? (wolf(P) ? "hit" : "") : n / L.length >= f ? "hit" : ""}">${k}</span>`).join("")}</div>
      <p class="sub">${n} of ${L.length} lessons done. Your rank: <b style="color:var(--amb)">${r}</b></p>${cta}</div>
      <div class="card"><h2>Lessons</h2><p class="sub" style="margin-bottom:6px">Go in order the first time. Come back to any of them whenever you need it.</p>${D.sections.map((s, i) => {
        const d = s.lessons.filter((l) => P.done[l.id]).length, all = d === s.lessons.length;
        return `<details class="sc-sec" ${next && next.sec === i ? "open" : ""}><summary><span class="sc-n ${all ? "done" : ""}">${all ? "✓" : i + 1}</span><div class="grow"><h3>${H.esc(s.t)}</h3><p>${H.esc(s.d)}</p></div><span class="sc-cnt">${d}/${s.lessons.length}</span></summary><div class="sc-list">${s.lessons.map((l) =>
          `<button class="sc-item" type="button" data-l="${l.id}"><span class="sc-ck ${P.done[l.id] ? "done" : ""}">${P.done[l.id] ? "✓" : ""}</span><span>${H.esc(l.t)}</span><small>${l.m} min</small></button>`).join("")}</div></details>`; }).join("")}</div>
      <div class="card"><h2>Practice</h2><p class="sub">Reading makes you smart. Reps make you dangerous.</p><div class="sc-gym">
        <button type="button" data-g="gym"><b>Objection gym</b><span>${D.gym.length} pushbacks. Answer out loud, then check yourself.</span>${tag("gym", "Not cleared yet")}</button>
        ${D.sims.map((s) => `<button type="button" data-g="${s.id}"><b>Call: ${H.esc(s.t)}</b><span>${H.esc(s.d)}</span>${tag(s.id, s.lvl)}</button>`).join("")}
        <button type="button" data-g="exam"><b>Final exam</b><span>20 real situations. ${PASS} right to pass. Finish every lesson too and you're a Wolf.</span>${P.exam >= PASS ? `<em class="ok">✓ Passed, ${P.exam}/20</em>` : `<em>${P.exam ? `Best so far ${P.exam}/20` : "Not taken yet"}</em>`}</button></div></div>${teamCard()}`, "home");
    qa("[data-l]").forEach((b) => b.onclick = () => lesson(b.dataset.l));
    qa("[data-g]").forEach((b) => b.onclick = () => ({ gym, exam }[b.dataset.g] || (() => sim(b.dataset.g)))());
  }

  function teamCard() {
    if (!TEAM) return "";
    const me = H.state().ME.name, rows = TEAM.map((t) => t.name === me ? { ...t, ...P } : t).sort((a, b) => nDone(b) - nDone(a) || a.name.localeCompare(b.name));
    return `<div class="card"><span class="own-badge">Owners only</span><h2>Team progress</h2><p class="sub">Optional for reps. Leads and pay never depend on it.</p><div class="wrap"><table class="tbl"><tr><th>Name</th><th>Rank</th><th class="num">Lessons</th><th class="num">Sim calls</th><th class="num">Exam</th></tr>${rows.map((t) =>
      `<tr><td><b>${H.esc(t.name)}</b></td><td>${rank(t)}</td><td class="num">${nDone(t)}/${L.length}</td><td class="num">${D.sims.filter((s) => t.done[s.id]).length}/${D.sims.length}</td><td class="num">${t.exam ? t.exam + "/20" : "–"}</td></tr>`).join("")}</table></div></div>`;
  }

  function lesson(id) {
    const i = L.findIndex((l) => l.id === id), l = L[i], nx = L[i + 1], s = D.sections[l.sec];
    go(`${back}<div class="card"><div class="sc-body"><p class="sub" style="margin-bottom:6px">Section ${l.sec + 1}: ${H.esc(s.t)} · lesson ${s.lessons.findIndex((x) => x.id === id) + 1} of ${s.lessons.length}</p><h2>${H.esc(l.t)}</h2>${render(l.b)}</div></div>
      <div class="card"><h2>Quick check</h2><p class="sub">Get them all right to finish the lesson. You can try again as often as you like.</p><div id="scQ"></div>
      <div class="sc-foot"><button class="btn ghost" type="button" data-home2>All lessons</button><button class="btn call" type="button" id="scNext" ${P.done[id] ? "" : "disabled style='opacity:.45'"}>${nx ? "Next: " + H.esc(nx.t) : "Go to the final exam"}</button></div></div>`);
    q("[data-home2]").onclick = home;
    q("#scNext").onclick = () => nx ? lesson(nx.id) : exam();
    const right = new Set();
    l.q.forEach((x, k) => { const box = document.createElement("div"); q("#scQ").append(box); ask(box, x, true, (ok) => {
      if (!ok) return; right.add(k);
      if (right.size === l.q.length) { const before = rank(P); save({ id }); const b = q("#scNext"); b.disabled = false; b.style.opacity = ""; const now = rank(P); H.toast(now !== before ? `New rank: ${now} 🐺` : "Lesson done ✓"); }
    }); });
  }

  // One question. With retry on, wrong picks are crossed off until they get it.
  function ask(box, [text, opts, why], retry, cb) {
    box.className = "sc-q"; box.innerHTML = `<b>${inl(text)}</b>` + shuffle(opts.map((o, n) => [o, n])).map(([o, n]) => `<button class="sc-opt" type="button" data-n="${n}">${inl(o)}</button>`).join("") + '<p class="sc-why" role="status"></p>';
    const all = [...box.querySelectorAll(".sc-opt")], w = box.querySelector(".sc-why");
    all.forEach((b) => b.onclick = () => {
      const ok = b.dataset.n === "0";
      b.classList.add(ok ? "good" : "bad"); b.disabled = true;
      if (ok || !retry) { all.forEach((x) => { x.disabled = true; if (x.dataset.n === "0") x.classList.add("good"); }); w.innerHTML = `<b>${ok ? "Right." : "Not quite."}</b> ${inl(why)}`; } else w.textContent = "Not that one. Have another go.";
      cb(ok);
    });
  }

  function gym() {
    let deck = shuffle(D.gym), hit = 0; const total = deck.length;
    (function card() {
      if (!deck.length) { save({ id: "gym" }); go(`${back}<div class="card"><div class="sc-card">Gym cleared. All ${total} objections nailed.</div><div class="sc-foot"><button class="btn ghost" type="button" id="again">Go again</button><button class="btn call" type="button" id="hm">Back to school</button></div></div>`); q("#again").onclick = gym; q("#hm").onclick = home; return; }
      const [o, a] = deck[0];
      go(`${back}<div class="card"><div class="sc-meter"><span>${hit} of ${total} nailed</span><div class="prog"><i style="width:${(hit / total) * 100}%"></i></div></div><p class="sub" style="text-align:center;margin:0">The owner says</p><div class="sc-card">"${H.esc(o)}"</div>
        <div id="ans" hidden><div class="sc-say"><small>A strong answer</small>${inl(a)}</div></div>
        <div class="sc-foot" id="f1"><button class="btn call" type="button" id="rev">I've said mine out loud. Show me</button></div>
        <div class="sc-foot" id="f2" hidden><button class="btn ghost" type="button" id="miss">Need another go</button><button class="btn call" type="button" id="nail">Nailed it</button></div></div>`);
      q("#rev").onclick = () => { q("#ans").hidden = false; q("#f1").hidden = true; q("#f2").hidden = false; };
      q("#nail").onclick = () => { deck.shift(); hit++; card(); };
      q("#miss").onclick = () => { deck.push(deck.shift()); card(); };
    })();
  }

  function sim(id) {
    const S = D.sims.find((x) => x.id === id), MAX = 10; let k = 0, mood = 5, best = 0;
    const meter = () => `<div class="sc-meter"><span>Owner's interest</span><div class="prog"><i style="width:${(mood / MAX) * 100}%"></i></div></div>`;
    (function turn() {
      const [says, reps] = S.s[k];
      go(`${back}<div class="card"><h2>${H.esc(S.t)}</h2><p class="sub">${H.esc(S.d)}</p><div id="mt">${meter()}</div><div class="sc-owner"><small>${H.esc(S.d.split(",")[0])}</small>${H.esc(says)}</div>
        ${shuffle(reps).map((r) => `<button class="sc-opt" type="button" data-r="${reps.indexOf(r)}">${inl(r[0])}</button>`).join("")}<p class="sc-why" role="status"></p><div class="sc-foot" id="f" hidden><button class="btn call" type="button" id="nx"></button></div></div>`);
      const all = qa(".sc-opt");
      all.forEach((b) => b.onclick = () => {
        const r = reps[b.dataset.r], ok = b.dataset.r === "0";
        mood = Math.max(0, Math.min(MAX, mood + r[1])); if (ok) best++;
        all.forEach((x) => { x.disabled = true; if (x.dataset.r === "0") x.classList.add("good"); }); if (!ok) b.classList.add(r[1] <= -2 ? "bad" : "mid");
        q(".sc-why").innerHTML = `<b>${ok ? "Strong." : r[1] <= -2 ? "Ouch." : "Weak."}</b> ${inl(r[2])}`; q("#mt").innerHTML = meter();
        const end = !mood || k === S.s.length - 1; q("#f").hidden = false; q("#nx").textContent = !mood ? "They hung up. See how you did" : end ? "Finish the call" : "Keep going";
        q("#nx").onclick = () => { if (end) done(); else { k++; turn(); } };
      });
    })();
    function done() {
      const win = mood > 0 && best >= Math.ceil(S.s.length * 0.7);
      if (win) save({ id });
      const nx = D.sims[D.sims.indexOf(S) + 1];
      go(`${back}<div class="card"><div class="sc-card">${win ? "You ran that call." : mood ? "They stayed on, but you left it on the table." : "Click. They hung up."}</div><p class="sub" style="text-align:center">${best} of ${S.s.length} strongest replies. ${win ? "That counts as done." : `Get ${Math.ceil(S.s.length * 0.7)} to finish this one.`}</p>
        <div class="sc-foot"><button class="btn ${win ? "ghost" : "call"}" type="button" id="again">Run it again</button>${win ? `<button class="btn call" type="button" id="nx">${nx ? "Next call: " + H.esc(nx.t) : "Back to school"}</button>` : ""}</div></div>`);
      q("#again").onclick = () => sim(id); if (win) q("#nx").onclick = () => nx ? sim(nx.id) : home();
    }
  }

  function exam() {
    const Q = shuffle(D.exam); let k = 0, right = 0;
    (function turn() {
      go(`${back}<div class="card"><div class="sc-meter"><span>Question ${k + 1} of ${Q.length}</span><div class="prog"><i style="width:${(k / Q.length) * 100}%"></i></div></div><div id="scQ"></div><div class="sc-foot" id="f" hidden><button class="btn call" type="button" id="nx">${k === Q.length - 1 ? "See my score" : "Next question"}</button></div></div>`);
      ask(q("#scQ"), Q[k], false, (ok) => { if (ok) right++; q("#f").hidden = false; });
      q("#nx").onclick = () => { k++; if (k < Q.length) turn(); else done(); };
    })();
    function done() {
      save({ exam: right }); const pass = right >= PASS, left = L.length - nDone(P);
      go(`${back}<div class="card"><div class="sc-card">${right} out of ${Q.length}</div><p class="sub" style="text-align:center">${wolf(P) ? "You passed, and every lesson is done. You're a certified Wolf. 🐺" : pass ? `You passed. Finish your last ${left} lesson${left > 1 ? "s" : ""} to earn the Wolf badge.` : `You need ${PASS} to pass. Go back over the ones you missed and take another run at it.`}</p>
        <div class="sc-foot"><button class="btn ghost" type="button" id="again">Take it again</button><button class="btn call" type="button" id="hm">Back to school</button></div></div>`);
      q("#again").onclick = exam; q("#hm").onclick = home;
    }
  }

  window.SCHOOL = {
    async init(h) {
      H = h;
      try { unsaved = JSON.parse(localStorage.getItem(LS()) || "[]"); } catch { unsaved = []; }
      for (const b of unsaved) merge(b.id ? { done: { [b.id]: new Date().toISOString() } } : { exam: b.exam });
      try { const d = await H.api("/school"); merge(d.me); TEAM = d.team || null; } catch (e) { H.toast("Couldn't load your saved progress. The lessons still work."); }
      home(); if (unsaved.length) flush();
    },
    open() { if (view === "home") { home(); if (unsaved.length) flush(); } }, // coming back mid-lesson keeps your place
  };
})();
