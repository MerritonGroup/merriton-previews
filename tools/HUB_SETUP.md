# Rep home base (/hub/) setup

Private page for reps: login, call list, call log, instant demo builds.

## Netlify environment variables (merriton-previews)
- `HUB_SECRET`: random string that signs login cookies. Changing it logs everyone out.
- `REP_PINS`: JSON, one entry per rep: `{"Name":{"pin":"123456","email":"rep@example.com"}}`.
  Remove a rep here to lock them out immediately. Names must match tools/reps.json.
- `GH_DISPATCH_TOKEN`: fine-grained GitHub token (merriton-hub-demos), merriton-previews only, Actions read/write.
  Lets /hub/api/demo start .github/workflows/build-demo.yml.
Env var changes need a new deploy before functions see them.

## Optional GitHub Actions secrets
- `GMAIL_USER`, `GMAIL_APP_PASSWORD`: emails the rep their demo link (tools/email_rep.py). Without them the link still shows in the hub.

## Files
- netlify/edge-functions/hub-gate.js: login gate for /hub, forwards /rep to /hub, hides /tools
- netlify/functions/demo-request.mjs: starts an instant demo build
- tools/auto_demo.py: builds a demo from the rep's request (no invented ratings or claims)
- tools/build_home.py: regenerates hub/ (also run by build_hub.py)

## CRM (My leads, Team tabs)
- Leads live in Netlify Blobs, store `crm`, key `leads` (one JSON list, written with an etag check).
- API: netlify/functions/crm-api.mjs at /hub/api/crm/* (me, lead/<id>/log, lead/<id>/edit, lead/new, more, and for head office: assign, import, export).
- Head office = `HUB_ADMINS` env var (comma-separated names or emails) or `"admin": true` in REP_PINS. Admins see all leads and the Team tab, and get no leads.
- Reps who can log in = REP_PINS plus Blobs store `hub-reps` (agreement signups, pin_hash). REP_PINS wins.
- Assignment (netlify/lib/crm.mjs `assign`): each rep is topped up to 100 new leads per Alberta week, best value first, snake draft so count and value stay even. Runs on page load, on import, and Mondays 6 a.m. (crm-weekly.mjs). "Send me more" gives 25 more when a rep has fewer than 10 uncalled. US leads are paused and never handed out.
- Importing new leads (lead-gen runs): POST /hub/api/crm/import with header `x-admin-key: $CRM_ADMIN_KEY`, body `{"leads":[{name, phone, city, trade, rating, reviews, web, verified, demo (slug), address, info}]}`. Duplicates (same id or phone) are skipped.
- Export everything: GET /hub/api/crm/export with the same header.
- Pause a rep (login kept, no leads; their New leads go back to the pool): Team tab button, or POST /hub/api/crm/rep-pause `{"name","paused":true|false}`.
- Switch a signed-up rep off/on: POST /hub/api/crm/rep-active `{"name","active":false}` (head office). Their uncalled leads go back to the pool.
