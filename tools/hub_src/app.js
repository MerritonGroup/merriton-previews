const LINKS=__LINKS__, HOUSE=__HOUSE__, SITE="https://merriton-previews.netlify.app";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const tel=p=>"+1"+String(p).replace(/\D/g,"").slice(-10);
const STAGES=["New","Contacted","Call back","Appointment","Demo sent","Won","Lost","Do not contact"], OPEN=new Set(STAGES.slice(0,5));
const ICON={phone:'__PHONE__',eye:'__EYE__'};
let CALLS=false, LAUNCH=0, REF="", ME={name:""}, LEADS=[], TEAM=null, REPS=[], REQS=[], SPIFF=null, APPTS=[], BOOKFOR=[], stageF="Open", cur=null;
const todayISO=()=>new Date().toLocaleDateString("en-CA",{timeZone:"America/Edmonton"});
function toast(t){const el=$("#toast");el.textContent=t;el.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove("on"),2600)}
function show(tab){$$(".tabs button").forEach(b=>b.classList.toggle("on",b.dataset.tab===tab));$$(".panel").forEach(p=>p.classList.toggle("on",p.id===tab+"-p"));scrollTo({top:0,behavior:"smooth"})}
$("#tabbar").addEventListener("click",e=>{const b=e.target.closest("button");if(b){show(b.dataset.tab);if(b.dataset.tab==="school")loadSchool();if(b.dataset.tab==="script")loadScript();if(b.dataset.tab==="nugen")loadNugen()}});
async function api(path,body){const r=await fetch("/hub/api/crm"+path,body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
  if(r.status===401){location.href="/hub/login/";throw new Error("Please log in again.")}const d=await r.json().catch(()=>({}));if(!r.ok||d.error)throw new Error(d.error||"Something went wrong. Try again.");return d}
async function post(form,extra){const fd=new FormData(form);if(extra)for(const[k,v]of Object.entries(extra))fd.set(k,v);
  await fetch("/",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(fd).toString()}).catch(()=>{})}
function due(l){if(!l.nextDate||!OPEN.has(l.stage))return"";const t=todayISO();if(l.nextDate<t)return`<span class="over">Overdue ${fmtD(l.nextDate)}</span>`;if(l.nextDate===t)return`<span class="due">Due today</span>`;return`Next ${fmtD(l.nextDate)}`}
function fmtD(d){if(!d)return"";const x=new Date(d+"T12:00:00");return x.toLocaleDateString([], {month:"short",day:"numeric"})}
function fmtT(iso){return new Date(iso).toLocaleString([], {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}
function row(l){return `<div class="row" data-id="${esc(l.id)}"><span class="tier ${l.tier}" title="Lead value ${l.value}/100">${l.tier}</span><div class="grow"><h3>${esc(l.name)}</h3><div class="meta">${esc(l.city)}${l.trade?" · "+esc(l.trade):""}${deck()&&l.rep?" · "+esc(l.rep):""} ${due(l)}</div></div>${l.paid||l.paidAt?'<span class="stg paid">Paid</span>':`<span class="stg" data-s="${esc(l.stage)}">${esc(l.stage)}</span>`}${canCall()?`<a class="btn call" href="tel:${tel(l.phone)}" onclick="event.stopPropagation()">${ICON.phone}</a>`:""}</div>`}
// Reps can't call until head office opens calls (netlify/lib/calls.mjs). Head office keeps the buttons, to answer owners who asked for a call.
function canCall(){return CALLS||ME.admin}
// Checkout links: the rep's own Stripe link or the house one, tagged so the sale is credited to them. With a demo, the preview becomes the owner's site.
function payLink(kind,demo){const u=(LINKS[ME.name]||{})[kind]||HOUSE[kind], ref=REF?REF+(demo?"_"+demo:""):demo||"";return ref?u+"?client_reference_id="+ref:u}
function bindRows(root){root.querySelectorAll(".row").forEach(r=>r.onclick=()=>openLead(r.dataset.id))}
// Founder access: a rep who also sees the head office tabs. Their own work stays a rep's. full() may press every head office button.
function deck(){return ME.admin||!!ME.founder}
function full(){return ME.admin||ME.founder==="all"}
function mine(){return ME.admin?LEADS:LEADS.filter(l=>l.rep===ME.name)}
function renderToday(){
  const t=todayISO(), L=mine();
  const dueL=L.filter(l=>OPEN.has(l.stage)&&l.nextDate&&l.nextDate<=t).sort((a,b)=>a.nextDate.localeCompare(b.nextDate));
  const wk=new Date(Date.now()+7*864e5).toLocaleDateString("en-CA",{timeZone:"America/Edmonton"});
  const appts=L.filter(l=>OPEN.has(l.stage)&&l.stage!=="New"&&l.nextDate>t&&l.nextDate<=wk).sort((a,b)=>a.nextDate.localeCompare(b.nextDate));
  const fresh=L.filter(l=>l.stage==="New").sort((a,b)=>b.value-a.value).slice(0,15);
  let h="";
  if(dueL.length)h+=`<div class="sec">Follow-ups due (${dueL.length})</div>`+dueL.map(row).join("");
  if(appts.length)h+=`<div class="sec">Coming up this week</div>`+appts.map(row).join("");
  h+=`<div class="sec">Best new leads</div>`+(fresh.length?fresh.map(row).join(""):`<p class="empty">No new leads right now. Ask for more under Me, or build a demo for a business you found.</p>`);
  $("#todayList").innerHTML=h;bindRows($("#todayList"));
}
function renderLeads(){
  const L=deck()?LEADS:mine(), q=$("#q").value.trim().toLowerCase(), rf=$("#repF").value;
  const base=L.filter(l=>(!rf||(rf==="-"?!l.rep:l.rep===rf)));
  const cnt=s=>s==="Open"?base.filter(l=>OPEN.has(l.stage)).length:s==="All"?base.length:base.filter(l=>l.stage===s).length;
  $("#stageChips").innerHTML=["Open","All",...STAGES].map(s=>`<button class="${s===stageF?"on":""}" data-s="${s}">${s}<b>${cnt(s)}</b></button>`).join("");
  $$("#stageChips button").forEach(b=>b.onclick=()=>{stageF=b.dataset.s;renderLeads()});
  let rows=base.filter(l=>stageF==="All"||(stageF==="Open"?OPEN.has(l.stage):l.stage===stageF)).filter(l=>!q||(l.name+" "+l.city+" "+l.phone+" "+(l.trade||"")).toLowerCase().includes(q));
  const s=$("#sort").value;
  rows.sort(s==="name"?(a,b)=>a.name.localeCompare(b.name):s==="next"?(a,b)=>(a.nextDate||"9").localeCompare(b.nextDate||"9"):s==="recent"?(a,b)=>(b.updated||"").localeCompare(a.updated||""):(a,b)=>b.value-a.value);
  $("#leadList").innerHTML=rows.length?rows.map(row).join(""):'<p class="empty">No leads here.</p>';bindRows($("#leadList"));
  $("#leadNames").innerHTML=mine().map(l=>`<option value="${esc(l.name)}">`).join("");
}
function renderStats(){
  const t=todayISO(), L=mine(), me=ME.name;
  const calls=L.flatMap(l=>(l.history||[]).filter(h=>(h.type==="call"||h.type==="appt")&&h.by===me&&new Date(h.at).toLocaleDateString("en-CA",{timeZone:"America/Edmonton"})===t));
  $("#sCalls").textContent=calls.filter(h=>h.type==="call").length;$("#sAppts").textContent=calls.filter(h=>h.outcome==="Appointment set").length;
  $("#sClosed").textContent=L.filter(l=>l.stage==="Won").length;$("#sOpen").textContent=L.filter(l=>l.stage==="New").length;
}
function renderMe(){
  $("#pay").innerHTML=[["Standard","$900","standard"],["Website + CRM","$900, then $99/month","crm"],["Everything","$1,200, then $99/month","crmpro"],["Premium","$1,200","premium"],["Care Plus","$79/month","care"],["Google Setup","$450","setup"],["Local SEO","$299/month","seo"]].map(([n,p,k])=>`<div class="payrow"><div><b>${n} ${p}</b><span>${({"Care Plus":"25% of the first 12 payments. Offer it only after they've paid for the site.","Website + CRM":"You earn $225, then $24.75 a month for the first 12 payments. Standard website and the matching CRM.","Everything":"You earn $300, then $24.75 a month for the first 12 payments. Premium website and the matching CRM.","Google Setup":"You earn $112.50. For owners who already have a website.","Local SEO":"25% of the first 12 payments, $74.75 each. After Google Setup or Premium."})[n]||"Has a demo? Copy the link from the lead instead, so it turns into their site."}</span></div><button class="btn ghost" data-copy="${esc(payLink(k))}">Copy</button></div>`).join("");
  $("#crmPay").innerHTML=[["Website + CRM $900, then $99/month","crm","You earn $225, then $24.75 a month for the first 12 payments. Standard website and the CRM."],["Everything $1,200, then $99/month","crmpro","You earn $300, then $24.75 a month for the first 12 payments. Premium website, Google Business Profile setup and the CRM."],["Standard $900","standard","You earn $225. The website on its own."]].map(([n,k,s])=>`<div class="payrow"><div><b>${n}</b><span>${s}</span></div><button class="btn ghost" data-copy="${esc(payLink(k))}">Copy</button></div>`).join("")+`<p class="note">Do they have a demo? Copy the link from their lead instead, so the demo becomes their real site.</p>`;
  $("#seoCheck").href="/local-seo/?src="+encodeURIComponent("rep-"+ME.name.toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,12))+"#check";
  $$("[data-copy]").forEach(b=>b.onclick=()=>copy(b.dataset.copy));
}
function renderAll(){renderStats();renderToday();renderLeads();renderMe();renderSpiff();window.CALLSCRIPT?.sync();window.CAL?.render();window.OWNER?.render?.()}
function money(n){return "$"+Number(n||0).toLocaleString("en-CA",{maximumFractionDigits:0})}
function renderSpiff(){
  const S=SPIFF;if(!S||ME.admin){$("#spiffCard").innerHTML="";$("#spiffBanner").innerHTML="";return}
  const mon=new Date(S.month+"-15").toLocaleDateString([], {month:"long"});
  const ladder=S.tiers.map(t=>`<div class="rung ${S.paidCloses>=t.closes?"hit":""}"><span>${t.closes} paid closes</span><b>${S.paidCloses>=t.closes?"✓ ":""}+${money(t.bonus)}</b></div>`).join("");
  const pct=S.next?Math.min(100,Math.round(S.paidCloses/S.next.closes*100)):100;
  $("#spiffCard").innerHTML=`<div class="spiff"><h2>${mon} bonus</h2><p class="sub">Paid closes this month count toward a cash bonus, on top of your 25%. Only sales where the client's payment has gone through count.</p>
    <div class="big">${S.paidCloses} <small style="font-size:14px;color:var(--mut)">paid closes</small></div><div class="prog"><i style="width:${pct}%"></i></div>
    <p class="sub" style="margin:8px 0 0">${S.next?`${S.next.toGo} more to unlock +${money(S.next.bonus)}.`:"Every tier unlocked this month. Outstanding."}${S.earned?` You've earned <b style="color:var(--amb)">${money(S.earned)}</b> in bonuses this month.`:""}</p>
    <div class="ladder">${ladder}</div><p class="sub" style="margin:10px 0 0;font-size:12px">Bonuses are confirmed by head office and paid with your commission.</p></div>`;
  const key="mhub_spiff_"+S.month, seen=Number(localStorage.getItem(key)||0);
  if(S.tiersHit>seen){localStorage.setItem(key,S.tiersHit);toast(`Bonus unlocked: you may be entitled to ${money(S.earned)} this month 🚀`)}
  $("#spiffBanner").innerHTML=S.earned||(S.next&&S.next.toGo<=3)?`<div class="spiff" style="padding:14px 16px"><b style="color:var(--amb)">${S.earned?`Bonus unlocked: ${money(S.earned)} this month.`:`${S.next.toGo} paid close${S.next.toGo>1?"s":""} from a ${money(S.next.bonus)} bonus.`}</b> <span class="sub">See Me for details.</span></div>`:"";
}
let ownerLoading=false;
function loadOwner(){if(ownerLoading)return;ownerLoading=true;const s=document.createElement("script");s.src="/hub/owner.js";s.onload=()=>window.OWNER?.init?.(HUB);document.body.appendChild(s)}
// The sales school loads the first time someone opens its tab.
let schoolState="";
function loadSchool(){if(schoolState==="ready")return window.SCHOOL.open();if(schoolState)return;schoolState="loading";const s=document.createElement("script");s.src="/hub/school.js";
  s.onload=()=>{schoolState="ready";window.SCHOOL.init(HUB)};s.onerror=()=>{schoolState="";s.remove();$("#schoolRoot").innerHTML='<p class="err">The school didn\'t load. Check your connection and tap School again.</p>'};document.body.appendChild(s)}
// The call script loads the same way. Opened from a lead, it fills in that lead's details.
let scriptState="",scriptLead="";
function loadScript(id){if(id)scriptLead=id;if(scriptState==="ready")return window.CALLSCRIPT.open(id);if(scriptState)return;scriptState="loading";const s=document.createElement("script");s.src="/hub/script.js";
  s.onload=()=>{scriptState="ready";window.CALLSCRIPT.init(HUB,scriptLead)};s.onerror=()=>{scriptState="";s.remove();$("#scriptRoot").innerHTML='<p class="err">The script didn\'t load. Check your connection and tap Script again.</p>'};document.body.appendChild(s)}
// The Nu/Gen tab loads the same way. Opened from a lead, it fills in that lead's details.
let nugenState="",nugenLead="";
function loadNugen(id){nugenLead=id||"";if(nugenState==="ready")return window.NUGEN.open(id);if(nugenState)return;nugenState="loading";const s=document.createElement("script");s.src="/hub/nugen.js";
  s.onload=()=>{nugenState="ready";window.NUGEN.init(HUB,nugenLead)};s.onerror=()=>{nugenState="";s.remove();$("#nugenRoot").innerHTML='<p class="err">This didn\'t load. Check your connection and tap Nu/Gen again.</p>'};document.body.appendChild(s)}
// The calendar loads right after login: Hot Work, the lead sheet and Today book from it too.
let calState="";
function loadCal(){if(calState)return;calState="loading";const s=document.createElement("script");s.src="/hub/calendar.js";s.onload=()=>{window.CAL.init(HUB);if(cur)openLead(cur,true)};
  s.onerror=()=>{calState="";s.remove();$("#cal-p").innerHTML='<p class="err">The calendar didn\'t load. Check your connection and refresh the page.</p>'};document.body.appendChild(s)}
function setAppts(a,who){APPTS=a||[];if(who)BOOKFOR=who;window.CAL?.render()}
const HUB={setAppts,setAppt:a=>setAppts([...APPTS.filter(x=>x.id!==a.id),a]),canCall,tellOffice:(name,fd)=>mirror(name,fd),mine,copy,payLink,site:SITE,launch:()=>LAUNCH,api,toast,esc,fmtT,fmtD,money,show,refresh:()=>refresh(),openLead:(id)=>openLead(id),state:()=>({ME,LEADS,TEAM,REPS,REQS,APPTS,BOOKFOR})};
function copy(u){navigator.clipboard?.writeText(u).then(()=>toast("Link copied"),()=>prompt("Copy this link",u))}
async function refresh(){const d=await api("/me");ME=d.me;CALLS=d.callsOpen===true;REF=d.payRef||"";LAUNCH=d.launchLeft||0;$("#callGate").hidden=CALLS;LEADS=d.leads;TEAM=d.team||null;REPS=d.reps||[];REQS=d.requests||[];APPTS=d.appts||[];BOOKFOR=d.bookFor||[];loadCal();
  $$(".repf").forEach(i=>i.value=ME.name);
  SPIFF=d.spiff||null;
  if(deck()&&!$("[data-tab=team]")){$("#tabbar").insertAdjacentHTML("beforeend",'<button data-tab="team" class="own">Team</button><button data-tab="revenue" class="own">Revenue</button>');
    $("#deckName").textContent="Command deck";document.body.classList.toggle("no-money",!full());document.body.classList.toggle("no-ok",!full()&&ME.founder!=="approve");loadOwner();
    $("#leadsTitle").textContent="All leads";$("#repF").style.display="";$("#repF").innerHTML='<option value="">All reps</option><option value="-">Unassigned</option>'+REPS.map(r=>`<option>${esc(r)}</option>`).join("");
    $("#dRep").innerHTML='<option value="">Unassigned</option>'+REPS.map(r=>`<option>${esc(r)}</option>`).join("");$("#dRepL").style.display=full()?"":"none";if(ME.founder)$("#repF").value=ME.name}
  const assigned=Object.entries(d.assignedNow||{}).find(([n,c])=>n===ME.name&&c>0);
  if(assigned)toast(`${assigned[1]} new leads added to your list`);
  renderAll();if(cur)openLead(cur,true)}
$("#q").oninput=renderLeads;$("#sort").onchange=renderLeads;$("#repF").onchange=renderLeads;
// lead detail
function openLead(id,keep){const l=LEADS.find(x=>x.id===id);if(!l)return;cur=id;
  $("#dName").textContent=l.name;$("#dSub").textContent=`${l.city}${l.trade?" · "+l.trade:""} · ${l.stage} · value ${l.value}/100 (${l.tier})`;
  $("#dBtns").innerHTML=`${canCall()?`<a class="btn call" href="tel:${tel(l.phone)}">${ICON.phone}Call</a>`:'<span class="btn ghost off">Calls not open yet</span>'}`+(l.demo?`<a class="btn ghost" href="${SITE}/${encodeURIComponent(l.demo)}/" target="_blank">${ICON.eye}Demo</a><button class="btn ghost" type="button" id="dCopy">Copy demo</button>`:`<button class="btn ghost" type="button" id="dBuild">Build demo</button>`)+(l.stage==="Do not contact"||(!full()&&(l.rep?l.rep!==ME.name:!!l.visit))?"":'<button class="btn ghost" type="button" id="dBook">Book</button>')+'<button class="btn ghost" type="button" id="dScript">Script</button>'+(l.stage==="Do not contact"?"":'<button class="btn ghost" type="button" id="dNugen">Send to Nu/Gen</button>');
  if($("#dNugen"))$("#dNugen").onclick=()=>{close_();show("nugen");loadNugen(id)};
  if($("#dBook"))$("#dBook").onclick=()=>window.CAL?.book({lead:id});
  $("#dScript").onclick=()=>{close_();show("script");loadScript(id)};
  if(l.demo)$("#dCopy").onclick=()=>copy(`${SITE}/${l.demo}/`);else $("#dBuild").onclick=()=>{const f=$("#demoForm");f.business.value=l.name;f.business_phone.value=l.phone;f.town.value=l.city;close_();show("demo")};
  $("#dPay").innerHTML=l.paid||l.paidAt?"":`<div class="card"><h2>Ready to buy?</h2><p class="sub">${l.demo?"When they pay, their demo becomes their real site.":"When they pay, a short form collects their details and makes their site."}${ME.admin?"":" The sale is credited to you."}${LAUNCH>0?` <b>Launch offer, ${LAUNCH} of 3 left:</b> with Standard, they also get six months of free small edits, up to two a month, and we may show their site as our example.`:""}</p>${[["standard","Standard $900"],...(/dent|health|medical|clinic|physio|chiro/i.test(l.trade||"")?[]:[["crm","Website + CRM $900, then $99/month"],["crmpro","Everything $1,200, then $99/month"]]),["premium","Premium $1,200"]].map(([k,n])=>`<div class="payrow"><b>${n}</b><div class="btnrow"><a class="btn ghost" href="sms:?&body=${encodeURIComponent(`Here's the secure checkout for ${l.name}: ${payLink(k,l.demo)}`)}">Text</a><button class="btn ghost" type="button" data-pay="${k}">Copy</button><a class="btn ghost" href="${esc(payLink(k,l.demo))}" target="_blank" rel="noopener">Open</a></div></div>`).join("")}</div>`;
  $$("#dPay [data-pay]").forEach(b=>b.onclick=()=>copy(payLink(b.dataset.pay,l.demo)));
  const g=(k,v,full)=>v||v===0?`<div class="${full?"full":""}"><span>${k}</span>${v}</div>`:"";
  const ap=window.CAL?.next(id);
  $("#dGrid").innerHTML=g("Phone",canCall()?`<a href="tel:${tel(l.phone)}"><b>${esc(l.phone)}</b></a>`:`<b>${esc(l.phone)}</b>`)+g("Next follow-up",l.nextDate?`${fmtD(l.nextDate)}${l.nextAction?" · "+esc(l.nextAction):""}`:"")+(ap?g("Appointment",`<button class="btn ghost sm" type="button" id="dAppt">${esc(ap.text)}</button>`):"")+g("Google rating",l.rating?`${l.rating} ★ (${l.reviews||0} reviews)`:"")+g("Calls",`${l.calls||0}${l.lastCall?" · last "+fmtT(l.lastCall):""}`)+g("Owner",esc(l.ownerName))+g("Owner email",esc(l.ownerEmail))+g("Website now",esc(l.web))+g("Address",esc(l.address))+(deck()?g("Rep",esc(l.rep||"Unassigned")):"")+g("Notes",esc(l.info),1);
  if(ap)$("#dAppt").onclick=()=>window.CAL.detail(ap.id);
  const sb=l.sales&&l.sales.brief;$("#dBrief").innerHTML=sb?`<div class="card"><h2>Before you talk to them</h2><p class="sub">${esc(sb.why)}</p><div class="grid">${g("Lead with",esc(sb.service),1)}${g("Say first",esc(sb.opener),1)}${g("What we saw",(sb.problems||[]).map(esc).join("<br>"),1)}${g("Ask",(sb.ask||[]).map(esc).join("<br>"),1)}${g("Careful",esc(sb.careful),1)}${g("Who decides",esc(sb.maker),1)}</div></div>`:"";
  const e=$("#dEdit");e.stage.value=l.stage;e.nextDate.value=l.nextDate||"";e.nextAction.value=l.nextAction||"";e.ownerName.value=l.ownerName||"";e.ownerEmail.value=l.ownerEmail||"";e.note.value="";if(full())e.rep.value=l.rep||"";
  if(!keep){$("#dLog").reset();$$("#dLog .more").forEach(m=>m.classList.remove("on"))}
  $("#dHist").innerHTML=(l.history||[]).length?l.history.map(h=>`<div class="hi2"><b>${esc(h.type==="call"||h.type==="appt"?h.outcome||"Call":h.type==="assigned"?"Assigned":h.type==="note"?"Note":"Updated")}</b>${h.note?" · "+esc(h.note):""}<small>${esc(h.by)} · ${fmtT(h.at)}</small></div>`).join(""):'<p class="empty">No history yet.</p>';
  $("#sheet").classList.toggle("look",!full()&&l.rep!==ME.name);
  $("#dOwner").innerHTML="";window.OWNER?.lead?.(l);
  $("#sheet").classList.add("on");document.body.style.overflow="hidden"}
function close_(){$("#sheet").classList.remove("on");document.body.style.overflow="";cur=null}
$$("[data-close]").forEach(b=>b.onclick=close_);
document.addEventListener("keydown",e=>{if(e.key==="Escape")close_()});
function upd(lead){const i=LEADS.findIndex(x=>x.id===lead.id);if(i>=0)LEADS[i]=lead;else LEADS.push(lead);renderAll();if(cur===lead.id)openLead(lead.id,true)}
const dLog=$("#dLog");
dLog.addEventListener("change",()=>{const o=(dLog.outcome||{}).value;$("#dmSold").classList.toggle("on",o==="Sold");$("#dmAppt").classList.toggle("on",o==="Appointment set");$("#dmBack").classList.toggle("on",o==="Call back later")});
dLog.onsubmit=async ev=>{ev.preventDefault();$("#dLogErr").textContent="";const b=dLog.querySelector("[type=submit]");b.disabled=true;
  try{const fd=Object.fromEntries(new FormData(dLog));const l=LEADS.find(x=>x.id===cur);
    const d=await api(`/lead/${cur}/log`,fd);upd(d.lead);mirror(l.name,fd);dLog.reset();$$("#dLog .more").forEach(m=>m.classList.remove("on"));logged(d,fd)}
  catch(e){$("#dLogErr").textContent=e.message}finally{b.disabled=false}};
$("#dEdit").onsubmit=async ev=>{ev.preventDefault();$("#dEditErr").textContent="";const f=ev.target,b=f.querySelector("[type=submit]");b.disabled=true;
  try{const fd=Object.fromEntries(new FormData(f));if(!full())delete fd.rep;const d=await api(`/lead/${cur}/edit`,fd);upd(d.lead);f.note.value="";toast("Saved")}
  catch(e){$("#dEditErr").textContent=e.message}finally{b.disabled=false}};
// After a logged call. An appointment with a day and time is on the calendar now.
function logged(d,fd){const a=d.appt;if(fd.outcome==="Appointment set"&&!a?.booked)return toast("Saved. Add a day and time to put it on the calendar");if(!a?.booked)return toast(cheer(fd.outcome));
  window.CAL?.reload();toast(a.also?`Booked ${a.booked}, but it overlaps ${a.also}`:a.moved?`Moved from ${a.moved} to ${a.booked}`:`Booked ${a.booked} 📅`)}
function cheer(o){return o==="Sold"?"Closed! Nice work. 🎉":o==="Appointment set"?"Appointment booked 📅":"Call logged"}
// Mirror every logged call to the Netlify form, so head office gets the email alert.
function mirror(name,fd){const f=$("#callForm");post(f,{business:name,outcome:fd.outcome,notes:fd.notes||"",appt_date:fd.apptDate||"",appt_time:fd.apptTime||"",callback_date:fd.callbackDate||"",owner_name:fd.ownerName||"",owner_email:fd.ownerEmail||"",package:fd.package||"",paid:fd.paid||"",new_phone:"",new_town:""});
  if(fd.outcome==="Sold"){const s=document.forms["rep-sale"];s.rep.value=ME.name;s.business.value=name;s.package.value=fd.package||"";s.paid.value=fd.paid||"";s.owner_name.value=fd.ownerName||"";s.owner_email.value=fd.ownerEmail||"";s.notes.value=fd.notes||"";post(s)}}
// Log call tab
const callForm=$("#callForm");
const findLead=n=>mine().find(l=>l.name.toLowerCase()===n.trim().toLowerCase());
callForm.addEventListener("input",()=>{const n=callForm.business.value.trim();$("#mNew").classList.toggle("on",n.length>1&&!findLead(n))});
callForm.addEventListener("change",()=>{const o=(callForm.outcome||{}).value;$("#mSold").classList.toggle("on",o==="Sold");$("#mAppt").classList.toggle("on",o==="Appointment set");$("#mBack").classList.toggle("on",o==="Call back later")});
callForm.onsubmit=async ev=>{ev.preventDefault();$("#callErr").textContent="";const btn=callForm.querySelector("button[type=submit]");btn.disabled=true;
  try{const v=k=>(callForm[k]?.value||"").trim();let l=findLead(v("business"));
    if(!l){if(v("new_phone").replace(/\D/g,"").length<10||!v("new_town"))throw new Error("New lead: add their phone number and town.");
      const d=await api("/lead/new",{name:v("business"),phone:v("new_phone"),city:v("new_town")});if(!d.lead)throw new Error("Couldn't add that lead.");l=d.lead;upd(l)}
    const fd={outcome:callForm.outcome.value,notes:v("notes"),apptDate:v("appt_date"),apptTime:v("appt_time"),callbackDate:v("callback_date"),ownerName:v("owner_name"),ownerEmail:v("owner_email"),package:v("package"),paid:v("paid")};
    const d=await api(`/lead/${l.id}/log`,fd);upd(d.lead);
    await post(callForm);if(fd.outcome==="Sold"){const s=document.forms["rep-sale"];["rep","business","package","paid","owner_name","owner_email","notes"].forEach(k=>s[k].value=callForm[k].value);await post(s)}
    logged(d,fd);callForm.reset();$$("#log-p .more").forEach(m=>m.classList.remove("on"))}
  catch(err){$("#callErr").textContent=err.message}finally{btn.disabled=false}};
// More leads, team
$("#moreBtn").onclick=async()=>{$("#moreMsg").textContent="";try{const d=await api("/more",{});if(d.given){toast(`${d.given} new leads added`);await refresh();show("today")}else $("#moreMsg").textContent=d.message||"No spare leads right now."}catch(e){$("#moreMsg").textContent=e.message}};
// Instant demo
const demoForm=$("#demoForm");
function step(n,state){const el=$("#st"+n);el.className="step "+state;el.querySelector(".dot").textContent=state==="done"?"✓":""}
demoForm.onsubmit=async ev=>{ev.preventDefault();$("#demoErr").textContent="";const btn=$("#demoBtn");btn.disabled=true;btn.textContent="Building…";
  const v=k=>demoForm[k].value.trim(), name=v("business");
  try{post(demoForm);
    const r=await fetch("/hub/api/demo",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({business:name,phone:v("business_phone"),town:v("town"),trade:v("trade"),services:v("services")})});
    const d=await r.json().catch(()=>({}));if(r.status===401){location.href="/hub/login/";return}if(!r.ok)throw new Error(d.error||"Couldn't make the demo.");
    $("#build").classList.add("on");$("#bName").textContent=name;$("#bLink").textContent=d.url;$("#bReady").classList.remove("on");
    step(1,"done");refresh().catch(()=>{});
    const done=()=>{step(2,"done");step(3,"done");$("#bReady").classList.add("on");$("#bOpen").href=d.url;$("#bCopy").onclick=()=>copy(d.url);
      $("#bPay").onclick=async()=>{await refresh().catch(()=>{});const l=LEADS.find(x=>x.demo===d.slug);l?openLead(l.id):toast("Open it under My leads to take payment")};
      $("#bText").href="sms:?&body="+encodeURIComponent("Here's the website preview we built for "+name+": "+d.url);toast(d.existed?"This demo already exists. Link ready.":"Your demo is live 🚀")};
    done();demoForm.reset()}catch(err){$("#demoErr").textContent=err.message}finally{btn.disabled=false;btn.textContent="Build my demo"}};
// start
(async()=>{const h=new Date().getHours();$("#today").textContent=new Date().toLocaleDateString([], {weekday:"long",month:"long",day:"numeric"});
  try{await refresh();$("#hello").textContent=(h<12?"Good morning":h<17?"Good afternoon":"Good evening")+", "+ME.name.split(" ")[0]+".";
    $("#status").textContent=deck()?"Command deck · all systems go":CALLS?"Flight deck · cleared for calls":"Calls not open yet";}
  catch(e){$("#todayList").innerHTML=`<p class="err">${esc(e.message)}</p>`}})();
