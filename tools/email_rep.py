#!/usr/bin/env python3
"""Email a rep their new demo link (internal email to our own rep, not to the prospect).
Env: REP, REP_EMAIL, BUSINESS, TOWN, SLUG, GMAIL_USER, GMAIL_APP_PASSWORD. Skips quietly without credentials."""
import os, smtplib, sys
from email.message import EmailMessage

env = os.environ
if not env.get("GMAIL_USER") or not env.get("GMAIL_APP_PASSWORD"):
    print("No Gmail credentials set; skipping email (the link still shows in the hub)."); sys.exit(0)
url = f"https://merriton-previews.netlify.app/{env['SLUG']}/"
first = (env.get("REP") or "there").split()[0]
m = EmailMessage()
m["Subject"] = f"Demo ready: {env['BUSINESS']}"
m["From"] = f"Merriton Rep Hub <{env['GMAIL_USER']}>"
m["To"] = env["REP_EMAIL"]
m.set_content(f"""Hi {first},

The demo for {env['BUSINESS']} ({env['TOWN']}) is live:
{url}

It's claimed for you in the hub. Only text or email it to the owner after they say yes on the call, then log the call:
https://merriton-previews.netlify.app/hub/

Merriton Digital Group
""")
with smtplib.SMTP_SSL("smtp.gmail.com", 465) as s:
    s.login(env["GMAIL_USER"], env["GMAIL_APP_PASSWORD"])
    s.send_message(m)
print("emailed", env["REP_EMAIL"])
