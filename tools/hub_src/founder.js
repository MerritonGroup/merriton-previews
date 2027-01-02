// Hot Work: Austin's own tab. His founder call script, with the road to $1 million pinned on screen while he scrolls.
// Loaded by owner.js for Austin only, and the edge gate 404s it for everyone else. Script words: Austin, Jan 1, 2027. Change them only when Austin asks.
(function () {
  const GOAL = 1e6, STOPS = [1e3, 5e3, 1e4, 25e3, 5e4, 1e5, 25e4, 5e5, GOAL];
  let H, made = null, drawn = 0, timer, raf;
  const $ = (s) => document.querySelector(s), on = () => !!$("#hotwork-p.on") && !document.hidden;
  const say = (s) => `<p class="hw-say">${s}</p>`, ask = (a) => `<ul class="hw-ask">${a.map((x) => `<li>${x}</li>`).join("")}</ul>`, cue = (s) => `<p class="hw-cue">${s}</p>`;

  const STEPS = [
    ["Opening", say("Hey <mark>John</mark>, my name’s Austin. I’m actually a steamfitter by trade, but I’ve branched out a little bit and started my own company. We help businesses in the trades with their websites, getting more customers through the door, and just improving their online presence in general.") +
      say("I came across your company and figured I’d give you a shout. Is that something you’d be open to chatting about?") +
      cue("Say “Merriton” when you mention your company. The calling rules need your name and the company’s name up front.")],
    ["Discovery", say("Right on. How’s business been for you guys lately? Keeping pretty busy?") + cue("Go with their answer, and work toward these naturally:") +
      ask(["Where do most of your jobs come from nowadays?", "Are you guys getting much business through Google?", "Do you handle most of the calls and bookings yourself?", "Are you looking to grow, or are you pretty comfortable where you’re at?"])],
    ["Identify the opportunity", say("Yeah, that’s actually one of the things we’re trying to help guys like yourself with. Rather than just building you a website and calling it a day, we’re looking at the whole process, from someone finding you on Google to actually getting that job booked.")],
    ["Establish interest", say("I’ve actually got a couple of ideas for your business specifically. I’d be happy to put something together and show you what I’m thinking.")],
    ["Book the meeting", say("Have you got 15 or 20 minutes sometime this week? I can walk you through everything and you can tell me what you think.")],
  ];
  const RULES = ["Speak as a business owner, not a sales representative.", "Leverage your background in the trades.", "Keep the conversation casual and genuine.", "Listen more than you speak.", "Ask questions rather than making assumptions.",
    "Adapt the conversation to the prospect’s responses.", "Only pitch solutions to genuine problems.", "Never make promises you cannot substantiate.", "Focus on booking the meeting, not closing the sale."];

  function shell() {
    $("#tabbar").insertAdjacentHTML("afterbegin", '<button data-tab="hotwork" class="own hw-tab"><i aria-hidden="true">&#xE000;</i>Hot Work</button>');
    $("#tabbar").style.gridTemplateColumns = `repeat(${document.querySelectorAll("#tabbar button").length},auto)`;
    $("#ownerPanels").insertAdjacentHTML("beforeend", `<section class="panel" id="hotwork-p">
 <div class="hw-meter" role="progressbar" aria-label="Revenue made toward $1 million" aria-valuemin="0" aria-valuemax="${GOAL}"><div class="hw-nums"><b id="hwMade">$–</b><span>of <strong>$1,000,000</strong> made</span><em id="hwPct"></em></div>
  <div class="hw-pipe"><i id="hwFill"></i></div><p id="hwNext">Loading…</p></div>
 <header class="hw-head"><h2>Hot Work</h2><p>Founder cold call framework. It’s a conversation, not a word-for-word script.</p></header>
 <div class="hw-grid"><ol class="hw-steps">${STEPS.map(([t, b]) => `<li class="card"><h3>${t}</h3>${b}</li>`).join("")}</ol>
 <aside class="hw-side"><div class="card"><h3>Call objective</h3><p>The objective of the cold call isn’t to sell a website, CRM or SEO package. It’s to establish rapport, uncover a genuine business problem, and <b>earn a second conversation.</b></p></div>
 <div class="card"><h3>Founder principles</h3><ul>${RULES.map((r) => `<li>${r}</li>`).join("")}</ul></div></aside></div><button class="ap-fab" type="button" id="hwBook">Book the meeting</button></section>`);
    $("#hwBook").onclick = () => window.CAL?.book();
    $("#tabbar").addEventListener("click", (e) => { if (e.target.closest("button")?.dataset.tab === "hotwork") load(); });
    document.addEventListener("visibilitychange", () => on() && load());
    timer = setInterval(() => on() && load(), 30000);
  }

  // Same figure as Revenue > all time: payments marked as received, before commission and fees.
  async function load() {
    try { set((await H.api("/owner")).all.gross); }
    catch { if (made === null) $("#hwNext").textContent = "Couldn’t load the number. It tries again every 30 seconds."; }
  }
  function set(n) {
    if (n === made) return;
    if (made !== null && n > made) { H.toast(`+${H.money(n - made)}. Another one in the pipe.`); const m = $(".hw-meter"); m.classList.remove("hit"); void m.offsetWidth; m.classList.add("hit"); }
    made = n;
    const pct = Math.min(100, (n / GOAL) * 100), next = STOPS.find((s) => s > n);
    $("#hwPct").textContent = `${pct && pct < 10 ? pct.toFixed(2) : Math.floor(pct)}%`;
    $("#hwFill").style.width = pct + "%"; $("#hwFill").classList.toggle("any", n > 0);
    $("#hwNext").innerHTML = next ? `Next stop <b>${H.money(next)}</b>, ${H.money(next - n)} to go` : "<b>You did it. One million.</b>";
    $(".hw-meter").setAttribute("aria-valuenow", n);
    const from = drawn, t0 = performance.now(), still = matchMedia("(prefers-reduced-motion:reduce)").matches;
    cancelAnimationFrame(raf);
    (function tick(t) { const k = still ? 1 : Math.min(1, Math.max(0, (t - t0) / 900)); drawn = from + (n - from) * (1 - (1 - k) ** 3); $("#hwMade").textContent = H.money(drawn); if (k < 1) raf = requestAnimationFrame(tick); })(t0);
  }
  window.FOUNDER = { init(h) { H = h; shell(); load(); }, render() { if (H && on()) load(); } };
})();
