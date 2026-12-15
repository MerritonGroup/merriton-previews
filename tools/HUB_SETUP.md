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
