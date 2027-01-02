// Nu/Gen tab: reps send owners who want ads to our partner. Head office also opens it, follows the money and sees leads coming back.
window.NUGEN = (() => {
  let H, D = null, lead = null, admin = false, boss = false; // admin: sees everyone's. boss: head office itself
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const cash = (n) => "$" + Number(n || 0).toLocaleString("en-CA", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const STATUS = ["Sent", "Couldn't reach them", "Talking", "Call booked", "Client", "Not now", "You already knew them", "Said they didn't agree"];
  const WORDS = { "You already knew them": "Nu/Gen already knew them" };

  function shell() {
    $("#nugenRoot").innerHTML = `<style>#nugen-p .card h2{margin-bottom:6px}#nugen-p .ck{display:flex;gap:10px;align-items:flex-start;font-weight:500}#nugen-p .ck input{width:22px;height:22px;flex:none;accent-color:#fff}#nugen-p .ng-pay{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px}#nugen-p .ng-pay div{background:var(--bg2);border:1px solid var(--line2);border-radius:13px;padding:14px}#nugen-p .ng-pay b{display:block;font-size:22px}#nugen-p .ng-pay span{font-size:13px;color:var(--mut)}#nugen-p .ng-i{border-top:1px solid var(--line);padding:12px 0}#nugen-p .ng-i:first-child{border:0}#nugen-p .ng-i .meta{color:var(--mut);font-size:13.5px}#nugen-p .ng-i .btnrow{margin-top:10px;align-items:center}#nugen-p .ng-i select{width:auto;padding:8px 10px;font-size:14px}#nugen-p .stg{float:right}@media(max-width:560px){#nugen-p .ng-pay{grid-template-columns:1fr}}</style>
<div id="ngOwner"></div><div id="ngGate"></div>
<div class="card"><h2>Send an owner to Nu/Gen</h2><p class="sub">Nu/Gen is our partner. They run Facebook and Instagram ads that bring local businesses more inquiries and booked jobs. You make the introduction, and they call the owner and do the rest.</p>
<form id="ngForm"><label>Business name<input name="business" list="leadNames" required maxlength="80" autocomplete="off"></label>
<label>What they do<input name="does" required maxlength="120" placeholder="Mobile detailing"></label>
<div class="two"><label>City<input name="city" required maxlength="40"></label><label>Best contact number<input name="phone" type="tel" required maxlength="30" placeholder="403-555-0123"></label></div>
<div class="two"><label>Who said yes<input name="contact" required maxlength="60" placeholder="Their name" autocomplete="off"></label><label>How they said yes<select name="how"><option>In person</option><option>On a call</option><option>By text or email</option></select></label></div>
<label>Anything Nu/Gen should know <small>optional</small><input name="note" maxlength="300" placeholder="Best time to call, what they want more of"></label>
<label class="ck"><input type="checkbox" name="consent" value="yes" required><span>I asked, and they said yes to Nu/Gen getting these details and calling them about ads.</span></label>
<button class="btn big" type="submit">Send to Nu/Gen</button><p class="err" id="ngErr" role="alert"></p></form></div>
<div class="card"><h2 id="ngListT">Owners you've sent</h2><div id="ngList"></div></div>
<div class="card"><h2>What you earn</h2><p class="sub">25% of what Nu/Gen pays Merriton. They pay us 25% of the client's one-time payments and first 12 monthly payments, not counting ad spend or tax.</p>
<div class="ng-pay"><div><b>$1,000</b><span>Client pays Nu/Gen</span></div><div><b>$250</b><span>Nu/Gen pays Merriton</span></div><div><b>$62.50</b><span>You get</span></div></div>
<p class="note">$1,000 is a round number to show the math. It isn't Nu/Gen's price. We pay you within 14 days of Nu/Gen's money reaching us. An introduction counts for 12 months from the day you send it, so the owner has to sign up in that time. It stops if the client leaves. If a client is refunded within 60 days, that share goes back. It doesn't count toward bonuses. Payments stop if your agreement with us ends.</p></div>
<div class="card"><h2>When to ask</h2><ol class="crm-steps"><li><b>After they've bought their website from us.</b> Your own sale comes first.</li><li><b>When they already have a good website</b> and want more work.</li><li>Skip it if they're already full, or if they don't have a website yet. Ads need a good site to send people to.</li></ol></div>
<div class="card"><h2>What to say</h2><div class="crm-say"><p>“If you had more calls coming in, could you handle the work?”</p><p>“We partner with a company called Nu/Gen. They run Facebook and Instagram ads for local businesses, and they start with a free growth plan. It's month to month, with no lock-in.”</p><p>“Can I give Shay at Nu/Gen your name and number so they can call you? We may be paid a fee if you sign up.”</p></div>
<dl class="crm-qa"><dt>“What does it cost?”</dt><dd>“Shay goes through that with you on the call. The growth plan is free.” Never guess a price.</dd><dt>“How many leads will I get?”</dt><dd>“I can't promise a number. Ask Shay what's realistic for your business.”</dd><dt>“Is that your company?”</dt><dd>“No, they're a separate company. They do their own work and send their own bill.”</dd></dl>
<p class="note" style="margin-top:14px">No clear yes, no introduction. Never send an owner who hasn't agreed, and never promise results.</p></div>`;
    $("#ngForm").onsubmit = send;
    $("#ngForm").business.onchange = (e) => { const l = H.mine().find((x) => x.name.toLowerCase() === e.target.value.trim().toLowerCase()); if (l) fill(l); };
  }
  function fill(l) { const f = $("#ngForm"); f.business.value = l.name; f.does.value = l.trade || ""; f.city.value = l.city || ""; f.phone.value = l.phone || ""; f.contact.value = l.ownerName || ""; f.consent.checked = false; }

  async function send(ev) {
    ev.preventDefault(); const f = ev.target, b = f.querySelector("[type=submit]"); $("#ngErr").textContent = ""; b.disabled = true; b.textContent = "Sending…";
    try { await H.api("/nugen/send", Object.fromEntries(new FormData(f))); f.reset(); H.toast("Sent to Nu/Gen"); await load(); H.refresh().catch(() => {}); }
    catch (e) { $("#ngErr").textContent = e.message; } finally { b.textContent = "Send to Nu/Gen"; gate(); }
  }
  function gate() {
    $("#ngForm [type=submit]").disabled = !D.open && !boss;
    $("#ngGate").innerHTML = D.open ? "" : `<div class="card" style="border-color:var(--amb)"><h2>Not open yet</h2><p class="sub" style="margin:0">We start sending owners once both companies have signed the agreement. Read through the steps below so you're ready.</p></div>`;
  }
  async function load() { D = await H.api("/nugen"); render(); }
  const act = (path, body, msg) => H.api("/nugen/" + path, body).then(() => { H.toast(msg); return load(); }).catch((e) => H.toast(e.message));

  function render() {
    const esc = H.esc; gate();
    $("#ngListT").textContent = admin ? "Owners sent to Nu/Gen" : "Owners you've sent";
    $("#ngList").innerHTML = D.intros.length ? D.intros.map((x) => `<div class="ng-i"><span class="stg">${esc(x.sent ? WORDS[x.status] || x.status : "Not sent")}</span><b>${esc(x.business)}</b><div class="meta">${esc(x.city)} · ${H.fmtT(x.at)}${admin ? ` · ${esc(x.via)}` : ""}${x.test ? " · test" : ""}${x.earned ? ` · ${admin ? "rep earns" : "you've earned"} ${cash(x.earned)}` : ""}${admin && x.received ? ` · received ${cash(x.received)}` : ""}</div>
${admin ? `<div class="btnrow"><select data-st="${esc(x.key)}" aria-label="Status of ${esc(x.business)}">${STATUS.map((s) => `<option${s === x.status ? " selected" : ""}>${s}</option>`).join("")}</select><button class="btn ghost sm" data-fee="${esc(x.key)}">Nu/Gen paid us</button>${x.fees.length ? `<button class="btn ghost sm" data-undo="${esc(x.key)}">Undo last</button>` : ""}</div>` : ""}</div>`).join("") : '<p class="empty">Nobody yet.</p>';
    if (!admin) return;
    $("#ngOwner").innerHTML = `<div class="card"><h2>Head office</h2><p class="sub">${D.open ? "Open. Introductions email Shay straight away, and Shay's page is working." : "Closed. Open it once you and Shay have both signed the agreement."} To try it safely, start the business name with TEST. It only emails us.</p>
<div class="btnrow"><button class="btn ${D.open ? "ghost" : "call"}" id="ngOpen">${D.open ? "Close it" : "We've both signed. Open it"}</button>${D.open && D.link ? '<button class="btn ghost" id="ngLink">Copy Shay\'s link for sending us leads</button>' : ""}</div></div>
<div class="card"><h2>Leads from Nu/Gen</h2><p class="sub">We owe them 25% of what these clients pay us, within 14 days. Once calls are open, these go to reps in turn. Until then, you ring them.</p>${D.from.length ? D.from.map((l) => `<div class="ng-i"><span class="stg">${esc(l.stage)}</span><b>${esc(l.name)}</b><div class="meta">${esc(l.city)} · ${H.fmtT(l.at)} · ${esc(l.rep || "Head office")} · ${l.known ? "we already knew them, no fee" : `fee ${cash(l.owed)}, paid ${cash(l.paid)}`}</div><div class="btnrow"><button class="btn ghost sm" data-lead="${esc(l.id)}">Open lead</button><button class="btn ghost sm" data-known="${esc(l.id)}" data-k="${l.known ? 0 : 1}">${l.known ? "Fee applies" : "We already knew them"}</button>${l.owed > l.paid ? `<button class="btn ghost sm" data-paid="${esc(l.id)}" data-a="${(l.owed - l.paid).toFixed(2)}">Mark ${cash(l.owed - l.paid)} paid</button>` : ""}</div></div>`).join("") : '<p class="empty">None yet.</p>'}</div>`;
    $("#ngOpen").onclick = () => act("open", { open: !D.open }, D.open ? "Closed" : "Open. Copy Shay's link next");
    if ($("#ngLink")) $("#ngLink").onclick = () => H.copy(D.link);
    $$("[data-st]").forEach((s) => s.onchange = () => act("status", { key: s.dataset.st, status: s.value }, "Saved"));
    $$("[data-fee]").forEach((b) => b.onclick = () => { const r = b.parentElement; r.innerHTML = `<input type="number" step="0.01" min="0" placeholder="Amount received" aria-label="Amount received" style="width:170px;padding:8px 10px"><button class="btn call sm">Save</button>`; r.firstChild.focus(); r.lastChild.onclick = () => act("fee", { key: b.dataset.fee, amount: r.firstChild.value }, "Payment recorded"); });
    $$("[data-undo]").forEach((b) => b.onclick = () => act("fee", { key: b.dataset.undo, undo: true }, "Last payment removed"));
    $$("[data-lead]").forEach((b) => b.onclick = () => H.openLead(b.dataset.lead));
    $$("[data-known]").forEach((b) => b.onclick = () => act("known", { id: b.dataset.known, known: b.dataset.k === "1" }, "Saved"));
    $$("[data-paid]").forEach((b) => b.onclick = () => act("feepaid", { id: b.dataset.paid, amount: b.dataset.a }, "Marked paid"));
  }
  async function open(id) {
    const l = id && H.state().LEADS.find((x) => x.id === id); if (l) fill(l);
    try { await load(); } catch (e) { $("#ngErr").textContent = e.message; }
  }
  return { init(h, id) { H = h; const me = H.state().ME; boss = me.admin; admin = me.admin || !!me.founder; shell(); open(id); }, open };
})();
