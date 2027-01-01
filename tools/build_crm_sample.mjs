// Builds the clickable CRM sample: a made-up client's website and their matching CRM, joined up, from the same files the live CRM uses.
// node tools/build_crm_sample.mjs <output folder>          a folder that works on its own
// node tools/build_crm_sample.mjs crm-sample --site       the copy on our site (/crm-sample/), using the photos already there
// Every business, person and number in it is made up.
import fs from "node:fs";
import path from "node:path";
import * as R from "../netlify/lib/render.mjs";
const out = process.argv[2], onSite = process.argv.includes("--site"), root = new URL("..", import.meta.url).pathname, read = (f) => fs.readFileSync(path.join(root, f), "utf8");
fs.mkdirSync(out, { recursive: true });
const BIZ = [
  { slug: "plumbing", label: "Plumbing", kind: "service", business: "Prairie Peak Plumbing", trade: "plumbing", town: "Medicine Hat", hero: "wheat", jobs: ["Water heater replacement", "Kitchen sink leak", "Basement bathroom rough-in", "Furnace not heating", "Main drain backing up", "Toilet install", "Outdoor tap repair", "Gas line for range", "Sump pump replacement", "Shower valve swap"], ask: "Tank is leaking from the bottom. Can someone come by this week?" },
  { slug: "detailing", label: "Mobile detailing", kind: "service", business: "Coulee Shine Detailing", trade: "", town: "Brooks", hero: "prairie-road", look: ["#0f766e", "#0d1b1e", 2], head: "A spotless vehicle, *in your driveway*.", line: "Mobile detailing in Brooks. We bring the water, the power and the elbow grease.", services: [["Full interior", "Seats, carpets, vents and glass.", "car"], ["Exterior wash and wax", "Hand washed, dried and protected.", "drop"], ["Pet hair and stains", "The stuff a vacuum won't get.", "check"], ["Paint protection", "Polish and a coating that lasts.", "shield"]],
    jobs: ["Full interior, SUV", "Wash and wax", "Ceramic coating, pickup", "Pet hair removal", "Two-vehicle detail", "Seat stain removal", "Headlight restoration", "Fleet wash, 4 vans", "Pre-sale detail", "Engine bay clean"], ask: "2019 Highlander, two kids and a dog. How soon could you come by?", prices: [0, 0, 0, 1350, 720, 180, 240, 190, 420, 260, 175, 130, 330, 210, 95, 480, 160] },
  { slug: "realestate", label: "Real estate", kind: "realestate", business: "Wildrose Home Realty", trade: "", town: "Lethbridge", hero: "farmhouse-mist", look: ["#9f1239", "#1d1216", 1], head: "Find the home that *fits your life*.", line: "Local real estate help in Lethbridge, from the first viewing to the keys.", services: [["Buying a home", "Viewings, offers and straight advice.", "home"], ["Selling your home", "Pricing, photos and showings.", "star"], ["What's it worth?", "A free look at recent sales near you.", "gauge"], ["Acreages", "Wells, septic and land, explained.", "pin"]],
    jobs: ["3-bedroom, south side", "Selling a bungalow", "Acreage near Coaldale", "First home, townhouse", "Downsizing to a condo", "Duplex as a rental", "Family home with a yard", "New build, west side", "Condo near the university", "Selling an acreage"], ask: "We're pre-approved and would like to see something this weekend.", prices: [0, 0, 0, 685000, 320000, 265000, 289000, 349000, 415000, 455000, 238000, 372000, 298000, 305000, 342000, 410000, 260000] },
  { slug: "cleaning", label: "Home cleaning", kind: "appointments", business: "Sage and Linen Cleaning", trade: "", town: "Red Deer", hero: "blue-sky-barn", look: ["#4d7c0f", "#151c12", 2], head: "Come home to a *clean house*.", line: "Regular and one-time home cleaning in Red Deer. Same friendly faces every visit.", services: [["Regular cleaning", "Every week, two weeks or month.", "home"], ["Deep clean", "Baseboards, inside the oven, all of it.", "check"], ["Move-out clean", "Ready for the walkthrough.", "wrench"], ["Small offices", "Evenings and weekends.", "clock"]],
    jobs: ["Regular clean, 3 bedrooms", "Deep clean", "Move-out clean", "Regular clean, condo", "Office clean", "Inside fridge and oven", "Windows and blinds", "Post-renovation clean", "Regular clean, 2 storeys", "Spring clean"], ask: "Every two weeks if possible. We have one cat.", prices: [0, 0, 0, 340, 420, 260, 165, 140, 310, 180, 190, 275, 120, 240, 150, 380, 200] },
];
const meta = BIZ.map((b) => {
  const L = R.newLead({ slug: b.slug, business: b.business, phone: "403-555-0100", town: b.town, trade: b.trade }); L.hero = b.hero;
  if (b.look) Object.assign(L, { accent: b.look[0], dark: b.look[1], layout: b.look[2], headline: b.head, tagline: b.line, services: b.services, services_intro: "Here's how we can help. Not sure what you need? Just ask." });
  if (!onSite) for (const w of [800, 1600]) fs.copyFileSync(path.join(root, `assets/hero/${b.hero}-${w}.webp`), path.join(out, `${b.hero}-${w}.webp`));
  const html = R.homePage(L, { paid: true }).replaceAll("/assets/hero/", onSite ? "/assets/hero/" : "").replace(/<iframe[\s\S]*?<\/iframe>/g, "").replace(/<meta property="og:[^>]*>/g, "")
    .replace(/href="tel:[^"]*"/g, 'href="#contact"').replace(/method="POST" action="[^"]*"/, 'id="req"').replace("</body>", `<script>
document.getElementById("req").addEventListener("submit",function(ev){ev.preventDefault();var d=Object.fromEntries(new FormData(this));parent.postMessage({crmSample:d},"*");this.innerHTML='<p class="ok"><b>Thanks!</b> Your request was sent. We will call you back.</p>'});
document.querySelectorAll('a[href^="#"]').forEach(function(a){a.addEventListener("click",function(ev){var t=document.querySelector(a.getAttribute("href").length>1?a.getAttribute("href"):"body");if(t){ev.preventDefault();t.scrollIntoView({behavior:"smooth"})}})});
</script></body>`);
  fs.writeFileSync(path.join(out, `site-${b.slug}.html`), html);
  return { ...b, accent: L.accent, dark: L.dark, pal: R.palette(L.accent, L.dark), letter: R.letterOf(L) };
});
const strip = (s) => s.replace(/^import .*$/gm, "").replace(/^export (const|function|async function)/gm, "$1");
const html = `<!DOCTYPE html>
<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Website and CRM sample</title>${onSite ? '<meta name="robots" content="noindex">' : ""}
<meta name="claude:search" content="A clickable sample of a small business website and its matching customer tracker (CRM), side by side. Send a request on the website and it lands in the CRM as a new job. Switch between four made-up businesses (plumbing, mobile detailing, real estate and home cleaning), a manager side and a team member side, and three looks.">
<style>${read("assets/crm/app.css")}
:root{--top:calc(60px + env(safe-area-inset-top));--h:calc(100dvh - var(--top))}body{padding-top:var(--top)}
#bar{position:fixed;inset:0 0 auto;height:var(--top);padding:env(safe-area-inset-top) 16px 0;background:#fff;color:#0a0a0a;border-bottom:1px solid #e4e4e4;z-index:60;display:flex;align-items:center;gap:14px;color-scheme:light}
#bar .sw{display:flex;background:#eeeeee;border-radius:999px;padding:3px;flex:none}#bar .sw button{border:0;background:none;border-radius:999px;padding:0 16px;height:44px;font-weight:750;color:#5c5c5c}#bar .sw .on{background:#0a0a0a;color:#fff}
#bar label{display:flex;align-items:center;gap:7px;font-size:14px;color:#5c5c5c;white-space:nowrap}#bar select{width:auto;min-height:44px;padding:0 10px;font-size:15px;font-weight:650;background:#fff;color:#0a0a0a;border-color:#cfcfcf}#bar p{margin-left:auto;font-size:13.5px;color:#5c5c5c;white-space:nowrap}
#site{border:0;width:100%;height:var(--h);display:block;background:#fff}[hidden]{display:none!important}.sheet{max-height:100%}.shade{top:var(--top)}
#land{position:fixed;left:50%;transform:translateX(-50%);bottom:26px;z-index:70;background:#0a0a0a;color:#fff;border-radius:16px;padding:14px 14px 14px 20px;display:flex;gap:16px;align-items:center;box-shadow:0 20px 50px -14px rgba(0,0,0,.6);width:max-content;max-width:calc(100vw - 28px);font-weight:650}#land button{border:0;border-radius:10px;background:#fff;color:#111827;font-weight:800;padding:0 16px;min-height:44px;white-space:nowrap}
@media(max-width:1240px){#bar p{display:none}}@media(max-width:860px){:root{--top:calc(108px + env(safe-area-inset-top))}#bar{flex-wrap:wrap;gap:0 8px;padding:env(safe-area-inset-top) 10px 6px;align-content:center}#bar .sw{width:100%}#bar .sw button{flex:1;height:40px}#bar label{flex:1;font-size:0;gap:0}#bar select{width:100%;padding:0 6px;font-size:14px;min-height:42px}.fab{z-index:28}}
</style></head><body>
<header id="bar"><div class="sw" role="group" aria-label="Show"><button id="bSite">Their website</button><button id="bCrm">Their CRM</button></div>
<label>Business<select id="biz">${meta.map((b) => `<option value="${b.slug}">${b.label}</option>`).join("")}</select></label>
<label>Signed in as<select id="as"><option value="m">Manager</option><option value="t">Team member</option></select></label>
<label>Look<select id="look"><option value="site">Matches website</option><option value="light">All light</option><option value="night">All dark</option></select></label><p>Sample. Everyone in it is made up.</p></header>
<iframe id="site" title="The sample website" hidden></iframe><div id="app"></div><div id="land" role="status" hidden><span>That request is in the CRM already.</span><button>See it</button></div>
<script>{
${strip(read("assets/crm/core.mjs"))}
const startApp=(()=>{${strip(read("assets/crm/app.mjs"))}
return start})();
const BIZ=${JSON.stringify(meta).replace(/</g, "\\u003c")};
const PEOPLE=[["Dana Whitlock","14 Sample Cres"],["Priya Nair","208 Example Ave"],["Cole Bergstrom","77 Sample Cres"],["Marta Ruiz","5 Placeholder Rd"],["Evan Tremblay","1190 Example Ave"],["Shauna Peel","42 Testing Way"],["Noah Kim","316 Sample Cres"],["Gord Hollis","9 Testing Way"],["Amina Yusuf","63 Placeholder Rd"],["Lindsay Frost","820 Example Ave"],["Ray Cardinal","27 Testing Way"],["Beth Olsen","150 Sample Cres"]];
const TEAM=[{id:"u1",name:"Mike Harlan",email:"mike@example.com",owner:true,role:"manager"},{id:"u2",name:"Jess Doyle",email:"jess@example.com",role:"team"},{id:"u3",name:"Tyler Roy",email:"tyler@example.com",role:"team"}];
const DAYKEY=(n)=>{const d=new Date();d.setDate(d.getDate()+n);return d.toLocaleDateString("en-CA")},AGO=(h)=>new Date(Date.now()-h*36e5).toISOString();
function seed(b){const J=b.jobs,doc=empty(b.kind),F=[0,0,0,6400,890,420,380,260,2150,740,195,310,525,1480,240,960,300],V=b.prices||F;doc.users=structuredClone(TEAM);
 PEOPLE.forEach(([name,a],i)=>doc.customers.push({id:"c"+i,name,phone:"403-555-01"+(11+i*6),email:i%3?"":name.split(" ")[0].toLowerCase()+"@example.com",address:a+", "+b.town,notes:i===3?"Dog in the yard. Call when you're ten minutes out.":"",created:AGO(900+i*50)}));
 const wd=(new Date().getDay()+6)%7,mon=(i)=>i-wd; // days of this week
 const add=(c,t,stage,value,o={})=>{value=V[doc.jobs.length];if(b.kind==="appointments"&&stage==="quoted"){stage="booked";o.date=DAYKEY(3+doc.jobs.length%3);o.time="09:00"}const j={id:"j"+doc.jobs.length,customer:"c"+c,title:J[t],details:"",value,date:"",time:"",who:"",stage,source:"website",created:AGO(o.h??60),moved:AGO(o.m??o.h??60),log:[],...o};delete j.h;delete j.m;j.log=[{at:j.created,by:PEOPLE[c][0],text:"Request sent from the website",kind:"auto"}];
  const n=j.who?TEAM.find(u=>u.id===j.who).name:"Mike Harlan";if(value)j.log.unshift({at:j.moved,by:n,text:"Price set at "+money(value),kind:"auto"});if(o.say)j.log.unshift({at:j.moved,by:n,text:o.say,kind:"note"});delete j.say;doc.jobs.push(j)};
 add(0,0,"new",0,{h:.2,details:b.ask});add(1,1,"new",0,{h:3,details:"After 4 works best for a call."});add(2,2,"new",0,{h:20,who:"u2",details:"Just getting prices for now."});
 add(3,2,"quoted",6400,{h:140,m:96,who:"u2",say:"Wants to talk it over at home. Said to check back this week."});add(4,7,"quoted",890,{h:90,m:70,who:"u3"});add(5,9,"quoted",420,{h:30,m:5,who:"u2"});
 add(6,4,"booked",380,{h:50,m:20,date:DAYKEY(0),time:"09:00",who:"u3"});add(7,3,"booked",260,{h:44,m:22,date:DAYKEY(0),time:"13:30",who:"u2",say:"Side door. Key is with the neighbour."});add(8,0,"booked",2150,{h:80,m:30,date:DAYKEY(1),time:"08:30",who:"u3"});add(9,8,"booked",740,{h:70,m:40,date:DAYKEY(2),time:"10:00",who:"u2"});add(1,6,"booked",195,{h:60,m:28,date:DAYKEY(5),time:"11:00",who:"u3"});
 add(10,1,"done",310,{h:120,m:18,date:DAYKEY(-1),time:"14:00",who:"u3"});add(11,5,"done",525,{h:160,m:42,date:DAYKEY(-2),time:"09:30",who:"u2"});
 add(4,9,"paid",1480,{h:300,m:2,date:DAYKEY(-3),who:"u3"});add(0,6,"paid",240,{h:400,m:1,date:DAYKEY(-4),who:"u2"});add(7,8,"paid",960,{h:900,m:760,who:"u3"});add(6,5,"lost",300,{h:500,m:400,who:"u2"});
 doc.customers[0].notes="Repeat customer.";return doc}
const Q=(s)=>document.getElementById(s),docs={};let cur=BIZ[0],who=TEAM[0],ui;
const view=()=>structuredClone(viewFor(docs[cur.slug],who));
const wire={op:async(o)=>{const d=structuredClone(docs[cur.slug]),id=apply(d,o,{by:who.name,user:who.id,manager:isManager(who),owner:!!who.owner,now:new Date().toISOString()});docs[cur.slug]=d;return{doc:view(),id,me:who}},
 download:(n,t,toast)=>toast("In the live CRM this downloads "+n)};
function dress(){const r=document.documentElement,p=cur.pal;r.dataset.look=Q("look").value;for(const[k,v]of Object.entries({"--a":cur.accent,"--d":cur.dark,"--btn":p.btn,"--on":p.on,"--ink-a":p.ink,"--glow":p.glow}))r.style.setProperty(k,v)}
function boot(){docs[cur.slug]??=seed(cur);dress();ui=startApp(Q("app"),{name:cur.business,letter:cur.letter,logo:""},wire);ui.set(view(),who)}
function show(site){Q("site").hidden=!site;Q("app").hidden=site;Q("bSite").className=site?"on":"";Q("bCrm").className=site?"":"on";Q("bSite").ariaPressed=site;Q("bCrm").ariaPressed=!site;Q("land").hidden=true;document.body.style.overflow=site?"hidden":"";if(site&&Q("site").dataset.s!==cur.slug){Q("site").dataset.s=cur.slug;Q("site").src="site-"+cur.slug+".html"}scrollTo(0,0)}
Q("bSite").onclick=()=>show(true);Q("bCrm").onclick=()=>show(false);
Q("biz").onchange=(e)=>{cur=BIZ.find(b=>b.slug===e.target.value);boot();show(!Q("site").hidden)};Q("look").onchange=dress;
Q("as").onchange=(e)=>{who=e.target.value==="m"?TEAM[0]:TEAM[1];boot();show(false)};
addEventListener("message",(e)=>{const d=e.source===Q("site").contentWindow&&e.data?.crmSample;if(!d)return;try{const c=structuredClone(docs[cur.slug]);apply(c,{type:"request.add",name:d.name,phone:d.phone,service:d.type,details:d.message},{now:new Date().toISOString()});docs[cur.slug]=c;ui.set(view());Q("land").hidden=false}catch(x){console.error(x)}});
Q("land").querySelector("button").onclick=()=>{who=TEAM[0];Q("as").value="m";boot();show(false)};
for(const s of["biz","as","look"])Q(s).selectedIndex=0;
boot();show(false)}
</script><script src="/assets/hit.js" defer></script></body></html>`;
fs.writeFileSync(path.join(out, "index.html"), html);
console.log(out, fs.readdirSync(out).length, "files");
