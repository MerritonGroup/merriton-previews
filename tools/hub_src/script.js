// Script tab: the whole call down the page, with a side bar of pushbacks that follows the part you're on. Words live in script_data.js.
(function () {
  const D = window.SCRIPT_DATA, EARLY = new Set(["open", "hook", "send"]);
  let H, lead = null, part = "open", hold = false, find = "", openQ = "";
  const root = document.getElementById("scriptRoot"), q = (s) => root.querySelector(s), qa = (s) => [...root.querySelectorAll(s)];
  const label = (l) => `${l.name}, ${l.city}`;
  const industry = (t) => t && D.industries.find((x) => new RegExp(x.re, "i").test(t));
  const trade = (t) => t && t !== "Other" ? /\btree/i.test(t) ? "tree services" : industry(t)?.many || t.toLowerCase() : "";

  // Blanks fill in from the picked lead. Anything we don't know stays in brackets, so nobody reads out a guess.
  function fill(s) {
    const first = (H.state().ME.name || "").split(" ")[0];
    const v = { Business: lead?.name, town: lead?.city, trade: trade(lead?.trade), number: lead?.reviews, "your name": first, name: (lead?.ownerName || "").split(" ")[0] };
    return H.esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[([^\]]+)\]/g, (m, k) => `<span class="cs-fill">${v[k] ? H.esc(v[k]) : m}</span>`);
  }
  const say = (s) => `<p class="cs-say">“${fill(s)}”</p>`, note = (s) => `<p class="cs-do">${fill(s)}</p>`, cond = (s) => `<p class="cs-if">${fill(s)}</p>`;
  const SPECIAL = {
    hook: () => (!lead || lead.reviews ? say("I was looking up [trade] in [town] and saw you've got [number] Google reviews but no website.") : "") +
      (!lead ? note("No review count on the lead? Say \"you've got a solid Google listing but no website.\" Never guess the number.") : lead.reviews ? "" : say("I was looking up [trade] in [town] and saw you've got a solid Google listing but no website.")),
    industry: () => {
      const one = (x) => say(x.say) + note(x.do) + (x.rules ? note("Licensed profession: never say \"best\", \"number one\" or promise results, on the call or on the site. They check the wording against their own rules before it goes live.") : "");
      const x = industry(lead?.trade);
      return x ? cond(`If they ask why they'd need one (${x.t.toLowerCase()})`) + one(x)
        : D.industries.map((i) => `<details class="cs-ob"><summary>${H.esc(i.t)}</summary><div class="cs-ans">${one(i)}</div></details>`).join("").replace(/^/, cond("Why they'd need one, by industry"));
    },
    demo: () => lead?.demo ? `<div class="btnrow"><button class="btn call" type="button" data-copy="demo">Copy their demo link</button><a class="btn ghost" target="_blank" rel="noopener" href="${H.esc(demoUrl())}">Open demo</a></div>`
      : cond("No demo on the lead yet") + say("I'm making yours right now. While that loads, what kind of work do you want more of?") +
        (lead ? '<div class="btnrow"><button class="btn call" type="button" data-build>Build their demo</button></div>' : note("Build it in **New demo**. It's usually ready in seconds.")) +
        note("Taking too long? Agree on a time to call back today. Never say a site is already built unless the link is on the lead."),
    launch: () => H.launch() > 0 ? cond(`Launch offer, ${H.launch()} of 3 left, Standard only`) + say("We're new, so our first three customers also get six months of small edits free, up to two a month, if we can show your site as an example.") : "",
    pay: () => lead ? '<div class="btnrow"><button class="btn call" type="button" data-copy="standard">Copy $900 link</button><button class="btn ghost" type="button" data-copy="premium">Copy $1,200 link</button></div>'
      : note("Open the lead, copy the $900 or $1,200 link and send it while you're on the phone."),
  };
  const demoUrl = () => `${H.site}/${encodeURIComponent(lead.demo)}/`;
  const lines = (b) => b.trim().split("\n").map((l) => l[0] === "@" ? SPECIAL[l.slice(1)]() : ({ ">": say, "-": note, "?": cond })[l[0]](l.slice(2))).join("");

  function drawScript() {
    q("#csParts").innerHTML = D.parts.map((p, i) => `<section class="card cs-part" id="cs-${p.id}"><h2>${i + 1}. ${H.esc(p.t)} <small>${H.esc(p.tip)}</small></h2>${lines(p.b)}</section>`).join("");
    qa("[data-copy]").forEach((b) => b.onclick = () => H.copy(b.dataset.copy === "demo" ? demoUrl() : H.payLink(b.dataset.copy, lead.demo)));
    q("[data-build]")?.addEventListener("click", () => H.openLead(lead.id));
    q("#csLead").hidden = !lead;
    mark();
  }
  function item(o) {
    const a = { ...o, ...(EARLY.has(part) ? o.early : part === "google" ? o.google : null) };
    return `<details class="cs-ob" data-q="${H.esc(o.q)}"${o.q === openQ ? " open" : ""}><summary>${H.esc(o.q)}</summary><div class="cs-ans">${say(a.say)}${a.ask ? `<div class="cs-ask"><b>Then ask</b>${say(a.ask)}</div>` : ""}${a.do ? note(a.do) : ""}${a.go ? `<button class="btn ghost" type="button" data-go="${a.go}">Open that script</button>` : ""}</div></details>`;
  }
  function drawSide() {
    const p = D.parts.find((x) => x.id === part), words = find.toLowerCase().split(/\s+/).filter(Boolean);
    const here = D.objections.filter((o) => o.at.includes(part)).sort((a, b) => (b.at[0] === part) - (a.at[0] === part)), rest = D.objections.filter((o) => !o.at.includes(part));
    q("#csTitle").textContent = find ? "Search results" : `They push back: ${p.s}`;
    q("#csFab").textContent = `They pushed back (${here.length})`;
    const hits = words.length ? [...here, ...rest].filter((o) => words.every((w) => `${o.q} ${o.say}`.toLowerCase().includes(w))) : null;
    q("#csList").innerHTML = hits ? hits.map(item).join("") || '<p class="empty">Nothing matches. Try one word, like "price" or "wife".</p>'
      : here.map(item).join("") + '<div class="sec">Everything else</div>' + rest.map(item).join("");
    qa("#csList .cs-ob summary").forEach((s) => s.onclick = (e) => { // one answer open at a time
      e.preventDefault(); const d = s.parentElement, was = d.open; qa(".cs-ob[open]").forEach((x) => x.open = false); d.open = !was; openQ = was ? "" : d.dataset.q;
      if (!was) d.scrollIntoView({ block: "nearest" });
    });
    qa("[data-go]").forEach((b) => b.onclick = () => { drawer(false); jump(b.dataset.go); });
  }
  function mark() {
    qa(".cs-part").forEach((c) => c.classList.toggle("on", c.id === "cs-" + part));
    qa("#csJump button").forEach((b) => { const on = b.dataset.p === part; b.classList.toggle("on", on); if (on) { const j = q("#csJump"); j.scrollTo({ left: b.offsetLeft - j.offsetLeft - j.clientWidth / 2 + b.offsetWidth / 2, behavior: "smooth" }); } });
  }
  function setPart(id) { if (id === part) return; part = id; openQ = ""; mark(); drawSide(); if (!find) q("#csList").scrollTop = 0; }
  // A tapped part stays picked until the person scrolls by hand, so a short part near the bottom can't jump to the next one.
  function jump(id) { hold = true; setPart(id); q("#cs-" + id).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
  function follow() {
    if (hold || !root.offsetParent || q(".cs-open")) return;
    const max = document.documentElement.scrollHeight - innerHeight, line = 150 + (max > 0 ? Math.min(1, scrollY / max) : 0) * (innerHeight - 250);
    setPart((qa(".cs-part").filter((c) => c.getBoundingClientRect().top <= line).pop() || q(".cs-part")).id.slice(3));
  }
  function drawer(on) { q("#csWrap").classList.toggle("cs-open", on); document.body.style.overflow = on ? "hidden" : ""; if (on) q("#csX").focus({ preventScroll: true }); }
  function pick(l) { lead = l || null; drawScript(); drawSide(); }
  const names = () => { q("#csNames").innerHTML = H.mine().map((l) => `<option value="${H.esc(label(l))}">`).join(""); };

  function open(id) {
    const l = id && H.mine().find((x) => x.id === id);
    if (l) { q("#csWho").value = label(l); pick(l); hold = false; part = "open"; mark(); drawSide(); }
  }
  window.CALLSCRIPT = {
    init(h, id) {
      H = h;
      root.innerHTML = `<div class="cs-pick"><input id="csWho" type="search" list="csNames" autocomplete="off" aria-label="Who are you calling?" placeholder="Who are you calling? Pick a lead to fill in the script"><datalist id="csNames"></datalist><button class="btn ghost" type="button" id="csLead" hidden>Open lead</button></div>
        <nav class="cs-jump" id="csJump" aria-label="Parts of the call">${D.parts.map((p, i) => `<button type="button" data-p="${p.id}">${i + 1}. ${H.esc(p.s)}</button>`).join("")}</nav>
        <div class="cs-grid" id="csWrap"><div id="csParts"></div><div class="cs-bg" id="csBg"></div>
        <aside class="cs-side" aria-label="Answers to pushbacks"><div class="cs-hd"><div><h2 id="csTitle"></h2><button class="cs-x" type="button" id="csX">Close</button></div><input id="csFind" type="search" autocomplete="off" aria-label="Search pushbacks" placeholder="What did they say?"></div><div class="cs-list" id="csList"></div></aside></div>
        <button class="cs-fab" type="button" id="csFab"></button>`;
      names(); drawScript(); drawSide();
      q("#csWho").oninput = (e) => { const l = H.mine().find((x) => label(x).toLowerCase() === e.target.value.trim().toLowerCase()); if (l !== (lead || undefined)) pick(l); };
      q("#csLead").onclick = () => H.openLead(lead.id);
      q("#csFind").oninput = (e) => { find = e.target.value.trim(); drawSide(); };
      q("#csFab").onclick = () => drawer(true); q("#csX").onclick = q("#csBg").onclick = () => drawer(false);
      qa("#csJump button").forEach((b) => b.onclick = () => jump(b.dataset.p));
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && q(".cs-open")) drawer(false); });
      for (const ev of ["wheel", "touchmove", "keydown"]) addEventListener(ev, () => { hold = false; }, { passive: true });
      addEventListener("scroll", follow, { passive: true });
      open(id);
    },
    open,
    sync() { names(); if (lead) lead = H.mine().find((x) => x.id === lead.id) || null; drawScript(); },
  };
})();
