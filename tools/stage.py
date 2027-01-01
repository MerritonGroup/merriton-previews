"""The sample on the home page: one made-up business per industry, its website beside its customer tracker, in the same colours."""
import html
e = lambda s: html.escape(str(s), quote=True)

def car(c):
    bubbles = "".join(f'<circle cx="{x}" cy="{y}" r="{r}"/>' for x, y, r in [(205,196,17),(228,186,23),(256,178,19),(282,170,25),(311,162,20),(337,158,26),(367,160,19),(392,170,23),(417,182,17)])
    return f'''<rect width="640" height="300" fill="{c[0]}"/><path d="M0 0H640V150L0 210Z" fill="{c[1]}"/><path d="M90 0H170L70 232H-40Z M330 0H380L270 232H200Z" fill="#fff" opacity=".07"/>
<rect y="246" width="640" height="54" fill="{c[2]}"/><ellipse cx="322" cy="252" rx="252" ry="13" fill="#000" opacity=".28"/>
<path d="M84 236C76 206 86 184 122 178L196 168C232 130 262 112 322 112H372C422 112 456 134 486 166L536 176C562 182 572 202 566 236Z" fill="{c[3]}"/>
<path d="M84 236C80 222 80 210 84 202H568C570 214 569 226 566 236Z" fill="#000" opacity=".16"/>
<path d="M226 168C250 140 276 128 318 128V168Z M334 128H370C408 128 436 142 460 168H334Z" fill="#dff3ff"/><path d="M262 168L300 129H318V140L292 168Z" fill="#fff" opacity=".8"/>
<path d="M326 128V232" stroke="#000" stroke-opacity=".18" stroke-width="3"/><path d="M350 184H376" stroke="#fff" stroke-opacity=".7" stroke-width="5" stroke-linecap="round"/>
<path d="M88 196H116A10 10 0 0 1 116 212H84Z" fill="#fff3b8"/><path d="M566 192H546V210H568Z" fill="#ff5a4e"/>
<g fill="#fff">{bubbles}</g>
''' + "".join(f'<circle cx="{x}" cy="238" r="37" fill="#14161c"/><circle cx="{x}" cy="238" r="23" fill="#d6dbe4"/><circle cx="{x}" cy="238" r="8" fill="#14161c"/>' for x in (176, 474))

def house(c):
    win = lambda x, y, w, h: f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#ffe9a8"/><path d="M{x+w/2} {y}V{y+h}M{x} {y+h/2}H{x+w}" stroke="#fff" stroke-width="5"/>'
    return f'''<rect width="640" height="300" fill="{c[0]}"/><circle cx="520" cy="86" r="42" fill="#fff" opacity=".65"/><path d="M0 190C120 140 220 176 330 156S560 130 640 168V300H0Z" fill="{c[1]}" opacity=".5"/>
<rect y="240" width="640" height="60" fill="{c[1]}"/><path d="M310 240H374L430 300H286Z" fill="#e9e2d2"/>
<path d="M150 130H392V246H150Z" fill="#fff"/><path d="M392 156H520V246H392Z" fill="#e5e9e4"/><path d="M124 136L270 46L418 136Z" fill="{c[2]}"/><path d="M270 46L418 136H384L262 52Z" fill="#000" opacity=".16"/><path d="M382 160L404 122H520L546 160Z" fill="{c[2]}"/><path d="M150 136H392V148H150Z" fill="#000" opacity=".1"/>
{win(174,160,60,54)}{win(250,92,40,36)}<rect x="316" y="164" width="50" height="82" fill="{c[3]}"/><circle cx="356" cy="208" r="4" fill="#fff"/><path d="M414 178H500V246H414Z" fill="#fff"/><path d="M414 195H500M414 212H500M414 229H500" stroke="#c9d0c9" stroke-width="4"/>
<g fill="{c[3]}"><circle cx="88" cy="186" r="42"/><circle cx="62" cy="206" r="32"/><circle cx="116" cy="210" r="30"/></g><path d="M84 200H94V252H84Z" fill="#6b4a35"/><g fill="{c[2]}"><circle cx="166" cy="240" r="18"/><circle cx="194" cy="242" r="15"/><circle cx="222" cy="240" r="17"/></g>
<path d="M560 250V176H606" fill="none" stroke="#fff" stroke-width="7"/><rect x="570" y="186" width="52" height="34" fill="{c[3]}"/><path d="M580 198H612M580 208H602" stroke="#fff" stroke-width="4"/>'''

def dental(c):
    return f'''<rect width="640" height="300" fill="{c[0]}"/><rect x="330" y="26" width="270" height="146" fill="#fff"/><rect x="340" y="36" width="250" height="126" fill="{c[1]}"/><path d="M340 162L420 36H470L390 162Z" fill="#fff" opacity=".35"/><path d="M465 36V162" stroke="#fff" stroke-width="8"/>
<rect y="246" width="640" height="54" fill="{c[2]}"/><ellipse cx="290" cy="252" rx="200" ry="11" fill="#000" opacity=".14"/>
<path d="M44 84H150V246H44Z" fill="#fff"/><path d="M44 138H150M44 192H150" stroke="{c[2]}" stroke-width="4"/><path d="M84 111H110M84 165H110M84 219H110" stroke="{c[3]}" stroke-width="6" stroke-linecap="round"/><path d="M36 74H158V86H36Z" fill="{c[3]}"/>
<path d="M268 200H316V246H268Z" fill="#8fa3ad"/><path d="M234 236H352V250H234Z" fill="#70868f"/>
<path d="M176 116C168 100 186 84 202 94L286 168H408C430 168 436 196 414 200H262C250 200 242 196 234 188Z" fill="{c[3]}"/><path d="M234 188C242 196 250 200 262 200H414C424 198 429 190 428 183H274C262 183 254 180 246 172L180 110C174 114 174 114 176 116Z" fill="#000" opacity=".16"/><path d="M160 92C156 74 176 62 192 72L210 88L190 110Z" fill="#fff"/>
<path d="M500 246V70C500 48 484 40 464 44L372 66" fill="none" stroke="#fff" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/><path d="M340 62L382 52L390 82L350 92Z" fill="{c[3]}"/><path d="M350 92L390 82L414 168H300Z" fill="#fff8c9" opacity=".5"/><path d="M470 238H530V250H470Z" fill="#70868f"/>
<path d="M544 246V210H588V246Z" fill="#fff"/><path d="M566 212C540 200 534 176 548 166C562 170 566 186 566 212C566 186 574 168 590 168C600 184 590 204 566 212Z" fill="#2f9e6e"/>'''

def tap(c):
    tiles = "".join(f'<path d="M0 {y}H640" />' for y in range(40, 220, 44)) + "".join(f'<path d="M{x} 0V216"/>' for x in range(40, 640, 88))
    return f'''<rect width="640" height="300" fill="{c[0]}"/><g stroke="#fff" stroke-opacity=".28" stroke-width="3">{tiles}</g><rect y="216" width="640" height="84" fill="{c[2]}"/><path d="M0 216H640V230H0Z" fill="#fff" opacity=".35"/>
<path d="M150 216H490L462 284C458 294 450 300 440 300H200C190 300 182 294 178 284Z" fill="#fff"/><path d="M150 216H490L484 232H156Z" fill="#000" opacity=".1"/>
<path d="M236 216V122C236 74 268 48 312 48S388 76 388 118V132" fill="none" stroke="{c[3]}" stroke-width="32"/><path d="M228 216V122C228 70 262 40 312 40" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="6"/>
<path d="M366 126H410V146H366Z" fill="{c[3]}"/><path d="M366 138H410V146H366Z" fill="#000" opacity=".25"/><path d="M206 204H266V220H206Z" fill="{c[3]}"/><path d="M252 150H318A9 9 0 0 1 318 168H252Z" fill="{c[3]}"/><circle cx="322" cy="159" r="13" fill="#ffb02e"/>
<path d="M376 146H400L404 250H372Z" fill="#bfe6ff"/><path d="M382 146H388L387 250H380Z" fill="#fff" opacity=".8"/><path d="M340 262C352 246 424 246 436 262Z" fill="#bfe6ff"/>
<path d="M528 216V156C528 148 534 144 542 144H574C582 144 588 148 588 156V216Z" fill="#ffb02e"/><path d="M546 144V124H570V144Z" fill="{c[3]}"/><path d="M546 124H520V114H570V124Z" fill="{c[3]}"/><path d="M528 168H588V194H528Z" fill="#fff"/><path d="M40 216V184H110V216Z" fill="#fff"/><path d="M40 184C40 172 110 172 110 184Z" fill="#eef3ff"/>'''

def salon(c):
    return f'''<rect width="640" height="300" fill="{c[0]}"/><path d="M0 0H640V120C520 150 420 90 300 120S100 150 0 110Z" fill="{c[1]}" opacity=".45"/><rect y="250" width="640" height="50" fill="{c[2]}"/><ellipse cx="400" cy="256" rx="110" ry="10" fill="#000" opacity=".22"/>
<path d="M110 204V112A78 78 0 0 1 266 112V204Z" fill="#fff"/><path d="M122 204V112A66 66 0 0 1 254 112V204Z" fill="{c[1]}"/><path d="M134 204L214 62L240 86L176 204Z" fill="#fff" opacity=".4"/>''' + "".join(f'<circle cx="{x}" cy="{y}" r="7" fill="#ffdf8a"/>' for x, y in [(92,190),(92,156),(92,122),(284,190),(284,156),(284,122)]) + f'''
<path d="M70 204H306V220H70Z" fill="{c[3]}"/><path d="M84 220H98V256H84ZM278 220H292V256H278Z" fill="{c[3]}"/>
<path d="M150 204V178H168V204ZM176 204V166H190V204Z" fill="{c[3]}"/><path d="M198 204V184H226V204Z" fill="#ffdf8a"/><path d="M154 178V168H164V178Z" fill="#fff"/>
<path d="M390 214H410V250H390Z" fill="#aab"/><path d="M354 248H446V258H354Z" fill="#889"/><path d="M344 102C344 84 356 76 372 76H430C446 76 456 84 454 102L446 184H352Z" fill="{c[3]}"/><path d="M344 102C344 84 356 76 372 76H384L390 184H352Z" fill="#fff" opacity=".16"/><path d="M330 178H468C480 178 482 214 466 214H334C318 214 318 178 330 178Z" fill="{c[3]}"/><path d="M322 200H476C474 210 472 214 466 214H334C326 214 323 208 322 200Z" fill="#000" opacity=".25"/>
<path d="M318 142H352V156H332V186H318ZM480 142H446V156H466V186H480Z" fill="#aab"/>
<path d="M540 250V120" stroke="#6b4a35" stroke-width="6"/><g fill="#2f8f63"><path d="M540 160C500 160 486 130 492 108C522 108 540 128 540 160ZM540 136C580 136 594 106 588 84C558 84 540 104 540 136ZM540 196C576 196 590 172 586 152C560 152 540 168 540 196Z"/></g><path d="M512 214H568L560 256H520Z" fill="#fff"/>'''

# theme: main colour, dark, pale
BIZ = [
    dict(k="detailing", tab="Detailing", name="Your Detailing Shop", url="yourdetailing.ca", line="Your car, like the day you bought it", cta="Get a quote", t="#c2183f", d="#1d1117", p="#fdebef", art=car(["#41212c","#57303d","#271319","#e8294f"]),
         new=("Jordan P.", "Full interior, SUV"), rows=[("Casey L.", "Wash and wax", "Booked", "Tue 9:00"), ("Sam R.", "Ceramic coating", "Quoted", "$850"), ("Alex T.", "Pet hair removal", "Done", "Mon")], staff="Devon"),
    dict(k="realtor", tab="Real estate", name="Your Name Realty", url="yournamerealty.ca", line="Find the street you'll want to stay on", cta="Book a showing", t="#1c6b4f", d="#12352a", p="#e7f3ec", art=house(["#bfe0e4","#7fb593","#234c3d","#1c6b4f"]),
         new=("Morgan & Lee", "Showing, 3-bed bungalow"), rows=[("Priya S.", "First home, pre-approved", "Showing", "Sat 1:00"), ("The Wongs", "Listing appraisal", "Booked", "Mon 5:30"), ("Chris D.", "Condo, downtown", "Offer in", "Today")], staff="Jamie"),
    dict(k="dental", tab="Dental", name="Your Dental Office", url="yourdental.ca", line="A calmer kind of dentist", cta="Request a visit", t="#0b7285", d="#0c3a45", p="#e3f5f8", art=dental(["#cdebf0","#9ad4de","#a9ccd3","#0b7285"]),
         new=("Taylor M.", "New patient, asked to book"), rows=[("Robin K.", "Callback about hours", "To call", "10:30"), ("The Patels", "New family of four", "Booked", "Thu 3:15"), ("Jesse W.", "Insurance question", "Done", "Mon")], staff="Front desk"),
    dict(k="plumbing", tab="Plumbing", name="Your Plumbing Co.", url="yourplumbing.ca", line="Hot water back on today", cta="Request service", t="#1f5fbf", d="#10264d", p="#e6effc", art=tap(["#5f94dd","#4a80cc","#234a8a","#16335f"]),
         new=("Dana H.", "No hot water, Riverside"), rows=[("Lee G.", "Kitchen tap leak", "Booked", "Today 2:00"), ("Pat N.", "Basement bathroom", "Quoted", "$4,200"), ("Ari V.", "Drain cleaning", "Done", "Mon")], staff="Kyle"),
    dict(k="salon", tab="Salon", name="Your Hair Studio", url="yourstudio.ca", line="Leave feeling like yourself", cta="Ask for a time", t="#8a2f6b", d="#3a1330", p="#f9eaf4", art=salon(["#f3bfd0","#fbe3ea","#a8557f","#5b1f48"]),
         new=("Riley B.", "Cut and colour, Friday"), rows=[("Noor A.", "Balayage", "Booked", "Wed 11:00"), ("Quinn F.", "Bridal trial", "Quoted", "$180"), ("Jo E.", "Trim", "Done", "Mon")], staff="Mia"),
]

def inbox(b):  # health offices: website only, requests go to email
    return f'''<div class="win crm"><div class="chead"><b>Your email</b></div>
    <div class="ctop"><strong>Inbox</strong><small>1 new</small></div>
    <ul><li class="new"><span><b>New request from your website</b><small>{e(b["new"][0])}, {e(b["new"][1].lower())}</small></span><em>New</em><small class="w">Just now</small></li></ul>
    <div class="mail"><p>Name <b>{e(b["new"][0])}</b></p><p>Phone <b>403-555-0142</b></p><p>Reason <b>New patient visit</b></p><p>Best time <b>Weekday mornings</b></p></div>
    <div class="give"><span>Call them back</span><u>403-555-0142</u></div></div>'''

def tracker(b, rows):
    return f'''<div class="win crm"><div class="chead"><b>{e(b["name"])}</b><span class="who"><u>Manager</u><span>Team</span></span></div>
    <div class="ctop"><strong>Requests</strong><small>1 new</small></div>
    <ul><li class="new"><span><b>{e(b["new"][0])}</b><small>{e(b["new"][1])}</small></span><em>New</em><small class="w">Just now</small></li>{rows}</ul>
    <div class="give"><span>Give {e(b["new"][0].split()[0])}'s request to</span><u>{e(b["staff"])}</u></div></div>'''

def panel(b, first):
    rows = "".join(f'<li><span><b>{e(n)}</b><small>{e(w)}</small></span><em class="s-{s.split()[0].lower()}">{e(s)}</em><small class="w">{e(x)}</small></li>' for n, w, s, x in b["rows"])
    return f'''<div class="duo" data-k="{b["k"]}" style="--t:{b["t"]};--d:{b["d"]};--p:{b["p"]}"{"" if first else " hidden"} role="img" aria-label="Sample: a {e(b["tab"].lower())} website, and the request it sends showing up beside it.">
  <div class="win web"><div class="chrome"><i></i><i></i><i></i><span>{b["url"]}</span></div>
    <div class="wnav"><b>{e(b["name"])}</b><span>Services</span><span>About</span><u>Call now</u></div>
    <div class="art"><svg viewBox="0 0 640 300" preserveAspectRatio="xMidYMax slice">{b["art"]}</svg></div>
    <div class="wfoot"><strong>{e(b["line"])}</strong><u class="go">{e(b["cta"])}</u></div></div>
  <i class="wire"></i>
  {inbox(b) if b["k"] == "dental" else tracker(b, rows)}
</div>'''

def stage():
    tabs = "".join(f'<button type="button" data-k="{b["k"]}" aria-pressed="{"true" if i == 0 else "false"}">{e(b["tab"])}</button>' for i, b in enumerate(BIZ))
    return f'''<div class="stage"><div class="wrap">
  <div class="tabs" role="group" aria-label="Pick a kind of business">{tabs}</div>
  {"".join(panel(b, i == 0) for i, b in enumerate(BIZ))}
  <p class="sample">Made-up businesses and customers. The CRM is an add-on to the website.</p>
</div></div>
<script>{{const s=document.querySelector(".stage");s.onclick=e=>{{const b=e.target.closest("[data-k]");if(!b||b.tagName!=="BUTTON")return;s.querySelectorAll(".tabs button").forEach(x=>x.setAttribute("aria-pressed",x===b));s.querySelectorAll(".duo").forEach(x=>x.hidden=x.dataset.k!==b.dataset.k)}}}}</script>'''
