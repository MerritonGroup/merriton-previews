# Rep home base (/hub/) setup

Private page for reps: login, call list, call log, instant demo builds.

## Netlify environment variables (merriton-previews)
- `HUB_SECRET`: random string that signs login cookies. Changing it logs everyone out.
- `REP_PINS`: JSON, one entry per rep: `{"Name":{"pin":"123456","email":"rep@example.com"}}`.
  Remove a rep here to lock them out immediately. Names must match tools/reps.json.
- `GMAIL_USER`, `GMAIL_APP_PASSWORD`: send all site email.
- `GH_DISPATCH_TOKEN`: no longer used (demos are made on request, without a build). It can be revoked and deleted.
Env var changes need a new deploy before functions see them.

## Files
- netlify/edge-functions/hub-gate.js: login gate for /hub, forwards /rep to /hub, hides /tools
- netlify/functions/demo-request.mjs: makes a demo on the spot when a rep asks, and emails them the link
- tools/auto_demo.py: starting content for new demos (no invented ratings or claims)
- tools/build_home.py: regenerates hub/ (also run by build_hub.py)

## CRM (My leads, Team tabs)
- Leads live in Netlify Blobs, store `crm`, key `leads` (one JSON list, written with an etag check).
- API: netlify/functions/crm-api.mjs at /hub/api/crm/* (me, lead/<id>/log, lead/<id>/edit, lead/new, more, and for head office: assign, import, export).
- Head office = `HUB_ADMINS` env var (comma-separated names or emails) or `"admin": true` in REP_PINS. Admins see all leads and the Team tab, and get no leads.
- Reps who can log in = REP_PINS plus Blobs store `hub-reps` (agreement signups, pin_hash). REP_PINS wins.
- Assignment (netlify/lib/crm.mjs `assign`): each rep is topped up to 100 new leads per Alberta week, best value first, snake draft so count and value stay even. Runs on page load, on import, and Mondays 6 a.m. (crm-weekly.mjs). "Send me more" gives 25 more when a rep has fewer than 10 uncalled. US leads are paused and never handed out.
- Importing new leads (lead-gen runs): POST /hub/api/crm/import with header `x-admin-key: $CRM_ADMIN_KEY`, body `{"leads":[{name, phone, city, trade, rating, reviews, web, verified, demo (slug), address, info}]}`. Duplicates (same id or phone) are skipped.
- Make a demo for an owner who asked for one (head office): POST /hub/api/crm/demo with the same header, body `{business, phone, town, trade, services}`. Returns the link. Emails no one.
- Export everything: GET /hub/api/crm/export with the same header.
- Pause a rep (login kept, no leads; their New leads go back to the pool): Team tab button, or POST /hub/api/crm/rep-pause `{"name","paused":true|false}`.
- Switch a signed-up rep off/on: POST /hub/api/crm/rep-active `{"name","active":false}` (head office). Their uncalled leads go back to the pool.

## Are sales calls open?
One switch: `CALLS_OPEN` in netlify/lib/calls.mjs. While it's false, the home base shows "Don't call yet", reps get no call buttons, and the login email says to wait.
Set it to true and deploy only after the National Do Not Call List registration is confirmed. Then email the reps.

## Checkout links and credit
Every rep's links work from the first login, with nothing to make in Stripe. The home base adds `client_reference_id=rep_<name in hex>` (plus `_<demo>` when copied from a lead) to the house links, and stripe-webhook.mjs credits that rep. Links in tools/reps.json still win if a rep has their own.

## Launch offer (Austin, Dec 31, 2026)
First three Standard ($900) buyers in total, every channel: six months of free small edits (two a month, from the day the site goes live), and we may show their site. A spot is given automatically when a Standard payment is marked (Stripe or by hand) and freed if the mark is removed.
Count and edits owed: Team tab, or GET /hub/api/crm/launch with `x-admin-key` -> `{used, left, clients}`. Check `left` before offering it. When a site goes live, open the lead and set the date; log each free edit there.

## Sending email
Never send links through the Gmail connector: it rewrites them to google.com/url addresses. Instead POST /hub/api/crm/email with `x-admin-key`, body `{to, subject, text}`: one address, plain text, at most 40 a day, copy in the Gmail Sent folder. It refuses leads marked Do not contact.

## Removing someone for good
POST /hub/api/crm/rep-active `{"name","active":false}` locks a login at once, open sessions included. POST /hub/api/crm/rep-delete `{"name"}`
erases that locked login and remembers a hash of the email, so signing the agreement again doesn't create a new one. Leads and notes stay.
If the reply says `inHubAdmins: true`, take the name out of `HUB_ADMINS` too.

## Founder access (Jan 2, 2027)
`HUB_FOUNDERS` env var: comma-separated names or emails of reps who also see the head office tabs, the private plans included. Never Hot Work.
They stay a rep: same leads, commission, bonuses, links and Me tab. Do not also put them in `HUB_ADMINS`, which would stop their leads and commission.
- `Name`: sees everything. Can plan visits, share out unassigned leads and log launch edits. Payments, bonuses, approvals, email limits, rep controls, Nu/Gen money and other reps' leads are refused.
- `Name:approve`: can also approve posts and emails and set the email limits. `Name:all`: every button head office has.
The rules are `founderLevel` and `founderMay` in netlify/lib/crm.mjs, and the edge gate reads the same setting. New head office routes are refused until they are added to `founderMay`. The page only hides the buttons.

## Owner deck (head office only)

Head office logins (anyone in `HUB_ADMINS`, or a hub-reps entry with `admin: true`) see two extra tabs. Reps never get them:
the edge gate returns 404 for `/hub/owner.js` to non-admins, and the `owner`, `lead/<id>/paid` and `spiffs` API routes return 403.
Rep API responses strip the payment record and only say when a lead was paid (`paidAt`).

- **Team:** this month's paid closes and money collected, a rep leaderboard (revenue, wins, close rate, calls, bonus progress),
  the bonus program editor and lead distribution (pause or start a rep, share out leads).
- **Revenue:** all-time and monthly money collected, commission, Stripe fees, bonuses and net to Merriton, sales still waiting on
  payment, and every payment received.

**Payments are marked by hand.** Open a won lead and use "Mark payment received" once the money shows in Stripe. Only marked
payments count toward revenue and bonuses. Website checkouts are marked automatically (see Self-serve sales).

### In-person visits (Visits tab)

Head office only. The page is tools/hub_src/visits.js, served as /hub/owner-visits.js, which the edge gate 404s for reps. The API is netlify/lib/visits.mjs.
A stop is a CRM lead with a `visit` record (`{date, order, by, hours, done, n, last, outcome}`). Those leads are never shared out to reps, reps
can't open or claim them, and rep responses strip the record and visit history. Giving the lead to a rep, or taking it off visits, ends that.
Head office tools can use the same calls with `x-admin-key`: POST /hub/api/crm/visits/add `{"id"}` (or `{name, phone, city, address, trade}`) plus
optional `date`, `by`, `hours`; then /visits/<lead id>/plan, /log, /up or /remove. Visits don't count as calls.

### Bonus program (spiffs)

Stored in the `crm` Blobs store, key `spiffs`. Off by default: reps see nothing until an owner ticks "Show the bonus tracker to reps"
and saves. Tiers count paid closes in a calendar month (Alberta time) and each tier pays once, on top of the 25% commission.
Default proposal: 10 closes +$200, 20 closes +$300 more, 30 closes +$400 more ($900 total at 30). The editor shows what each tier
costs as a share of net, assuming Standard sales. Bonuses are not paid automatically: head office pays them with commission.

## Self-serve sales (public site)
- Pages: `python3 tools/build_public.py` rebuilds the trade pages, /buy/, /preview/, /terms/, /sample/, sitemap and robots from index.html.
- /api/preview (preview-request.mjs): saves the request (Blobs `previews`), makes the site (Blobs `sites`), sends the owner straight to it, then adds it to the CRM as source "website" (no rep, not in the weekly split) and emails office and owner. No build and no deploy, so no Netlify build credits. Limits: 100 requests a day, 3 per person.
- site-page.mjs draws /<slug>/ (preview) and /site/<slug>/ (paid) from storage with netlify/lib/render.mjs. Files in the repo win over /<slug>/. The wording and styles come from build_site.py through tools/export_data.py; `python3 tools/check_render.py` checks both draw the same page.
- preview-daily.mjs: finishes any request that got cut off; follow-ups on day 2 and day 6 with a stop link. The stop page can also take the preview down.
- /buy/?site=<demo>: house Stripe links with client_reference_id=<demo>. stripe-webhook.mjs (env `STRIPE_WEBHOOK_SECRET`) then switches on /site/<demo>/ without the banner, emails office and buyer, and marks the CRM lead paid, crediting the rep on the lead if there is one. Works for the reps' demos too. No demo? The details form makes the site.
- /start/?session_id=…: the details form shows what the site says now (/api/order). submission-created.mjs applies the answers, logo and photos to the site (netlify/lib/orders.mjs), emails the buyer the link, and emails head office a copy with what is left to do by hand: the domain, any "anything else" request, and the Google profile for Premium.
- /api/site-form: requests from a paid site go to that business's email.
- The repo is public: never commit an owner's name or email.

## Local SEO (added Dec 30, 2026)
- Offer: Google Setup $450 one time, Local SEO $299 a month (after Google Setup or Premium). Page: /local-seo/, built by build_public.py.
- Rep links: optional "setup" and "seo" in tools/reps.json. Reps without their own use the house links, tagged with their name. The link's `package` metadata must be "Google Setup" or "Local SEO", because stripe-webhook.mjs uses it to keep SEO payments from opening a website order.
- House links: Google Setup https://buy.stripe.com/bJe9AS79mh0j9Fse9U9MY07, Local SEO https://buy.stripe.com/28E28q79m5hBbNA2rc9MY09
- The first Google Setup payment is marked in the home base automatically. Monthly payments are recorded by hand on the lead (Monthly plan payments, plan "Local SEO"). Commission is 25% of the first 12, counted apart from Care Plus.
- Free Google check requests (/api/seo-check, seo-check.mjs) are emailed to head office, who send the one-page check by hand within 2 business days.

## Sales school (School tab, added Dec 30, 2026)
- Everyone sees it. Words live in tools/hub_src/school_data.js, the page in tools/hub_src/school.js. build_home.py joins them into hub/school.js.
- Keep it in line with the starter pack (/starter/). When a price, script line or rule changes there, change it here too. No client results or averages until we have real ones.
- Lesson ids ("4-3") are what progress is saved under, so don't renumber them.
- Progress: Blobs store `school`, one record per person: `{done: {id: date}, exam: best score, at}`. API: GET/POST /hub/api/crm/school. Head office also gets everyone's progress.
- It's optional. Reps are contractors, so leads and pay never depend on it.

## Call script (Script tab, added Jan 1, 2027)
- Everyone sees it. Words live in tools/hub_src/script_data.js, the page in tools/hub_src/script.js. build_home.py joins them into hub/script.js.
- The side bar lists the pushbacks for the part of the call on screen, then all the others. Each one's `at` says which parts it belongs to.
- `industries` holds one true picture and one tip per industry. It shows in The hook for the picked lead, or as a list when no lead is picked.
- Picking a lead fills in the name, trade, town and review count, and gives that lead's demo and payment links.
- Keep it in line with the starter pack (/starter/) and the School tab. When a price, line or rule changes, change all three.

## Marketing and Social tabs (Jan 1, 2027)
Owners only. Page code is `tools/hub_src/marketing.js` (built to `hub/owner-marketing.js`), data and rules are in `netlify/lib/marketing.mjs`, stored in the Blobs store `marketing`, one list per key. No new environment variables.
- `GET /hub/api/crm/marketing` returns everything. `POST /hub/api/crm/marketing/<list>` with `{items:[{id,...}]}` adds or updates rows; `/log` adds to the activity log; `/lead` sets where a lead came from; `/decide` is the Approve button.
- A row sent with `needsOk: true` can't move on until an owner approves it from their own login. The admin key is refused. Changing the words after an approval clears it.
- There is no delete route. Inbox and activity rows are never dropped.
- `assets/hit.js` and `netlify/functions/hit.mjs` count visits to our public pages as daily totals by page and source (no cookies or addresses). Owners and reps who are logged in aren't counted.
- Preview requests and Google checks save the page and link tag on the lead as `mkt`, and land in the Marketing inbox.
- `google53af8e93feb48725.html` proves to Google Search Console that the site is ours. Keep it.

## Charts on Marketing and Revenue (Jan 2, 2027)
Owners only. Drawing is `tools/hub_src/charts.js` (built to `hub/owner-charts.js`), counting is `netlify/lib/charts.mjs`, served at `GET /hub/api/crm/charts`. Real records only: no samples or estimates, and an empty chart shows its real zero. The step counts use `stepOf` in sales.mjs, so they match the Sales tab. The goal stops are the same as Hot Work's in founder.js: change both together.

## Sales and Growth tabs (Jan 1, 2027)
Owners only. Page code is `tools/hub_src/sales.js` (built to `hub/owner-sales.js`). Rules and numbers are in `netlify/lib/sales.mjs`. Lists are in the Blobs store `sales`; what the department knows about one business sits on its CRM lead as `sales`, so there is one record per business. Reps see only the sales brief on their own leads.
- `GET /hub/api/crm/sales` returns everything. `GET .../sales/customer/<id>` (or `customer?phone=&email=`) returns one business's whole history and whether we may email or call it now.
- `POST .../sales/claim` before contacting anyone. It refuses if another agent holds the lead, a rep owns it, they said stop, it is too soon, or the day's limit is used. `email` does the same checks, refuses prices we don't list, and sends.
- `mark` records a step (contact, interested, discovery, booked, proposal, negotiation, verbal, signed, invoiced, pending, onboarding, live). There is no mark for paid: only Stripe or an owner's Mark paid does that.
- New cold emails are off (0 a day) until an owner sets a number on the Approvals page. The admin key can't change it.
- Stripe: besides checkouts, the webhook endpoint needs `invoice.paid`, `invoice.payment_failed`, `customer.subscription.deleted` and `charge.refunded` (`netlify/lib/after-sale.mjs`).
- AI calls: `netlify/functions/voice.mjs`. Set `ELEVENLABS_WEBHOOK_SECRET` (from the post-call webhook pointing at `/api/voice/ended`) and calls file themselves. `VOICE_KEY` is only needed once the agent has a phone number. Transcripts are deleted after 90 days.

## Nu/Gen tab (added Jan 1, 2027)
- Reps send owners who want ads to Nu/Gen: tools/hub_src/nugen.js, netlify/lib/nugen.mjs. Records are in Blobs "nugen-intros", the open switch and Shay's code in "nugen".
- It stays closed until head office presses "We've both signed. Open it". A business name starting with TEST only emails us, and works while closed.
- /nu-gen/ (functions/nugen-partner.mjs) is Nu/Gen's page: they send us owners (?i=code, copied from the tab) and update how an introduction is going (link in each email).
- Pay: Nu/Gen pays Merriton 25% of one-time payments and the first 12 monthly ones. The rep gets 25% of that fee (Austin, Jan 1, 2027).

## Calendar (Jan 2, 2027)
Everyone has it. Page: tools/hub_src/calendar.js. Rules: netlify/lib/appts.mjs. Stored in Blobs `crm`, key `appts`.
- Head office and founders see everyone's, a rep sees only their own. Founders on "view" can change only their own.
- Booking, moving, cancelling or marking one also sets the lead's stage, follow-up and history. A paid client or Do not contact lead never changes stage.
- "Appointment set" in a logged call, with a day and time, goes on the calendar. Logging a new time moves the one they have.
- Times are saved in UTC and shown at UTC-6 (Alberta, all year) whatever the device's clock says. If Alberta's time changes, change `OFFSET` in appts.mjs and `OFF` in calendar.js.
- Nothing is sent to owners. "Text them to confirm" opens a written text on the person's own phone, and they press send. Words: `confirmText` in calendar.js. Reps' bookings send head office the usual call log email.
- Agents: POST /hub/api/crm/appts with `x-admin-key`, body `{leadId or name+phone, date, time, mins, how, who, notes}`. `who` is required. A reply with `clash` means nothing was saved; send `force: true` to book over it.

## Hot Work (Austin, Jan 1, 2027)
Austin's own tab: his founder call script with a revenue meter toward $1 million pinned on screen. Words and meter: `tools/hub_src/founder.js`. The edge gate serves it to the login named Austin only, not to other head office logins or reps. The meter shows the same all-time collected figure as the Revenue tab and checks again every 30 seconds while the tab is open. Font and helmet icon: `tools/build_hotwork_font.py`.

## Private plans in the Marketing tab (Jan 1, 2027)
Small cards at the bottom of Marketing > Overview that only the login named Austin and founder access get. This repo is public, so the words are in Blobs (`marketing`, keys `draft` and `draft-company`), not here. Read or replace them with `GET` / `POST /hub/api/crm/marketing/draft` (or `/draft-company`) and `x-admin-key` (body `{"draft":{...}}`). With nothing stored, no card shows. Other head office logins and the department's normal `GET /marketing` never receive it.
