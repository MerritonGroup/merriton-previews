# New rep onboarding (starter pack + contractor agreement)

When Austin announces a new rep ("New rep: Name, email"), send this email from merritongroup@gmail.com.
Send it with the home base email route (tools/HUB_SETUP.md, "Sending email"), never the Gmail connector, which rewrites the links.
Drop the "don't make any sales calls yet" paragraph once CALLS_OPEN is true in netlify/lib/calls.mjs.
Replace {FIRST}, {NAME_URL} (full name, spaces as %20) and {EMAIL}.

Pages:
- /starter/   rep starter pack: welcome, sales playbook + objections, opportunity and pay, link to sign
- /agreement/ Independent Sales Representative Agreement with e-signature (version MDG-ISR-1.1)

Signature log: every signature is a submission of the Netlify form `rep-agreement`
(Netlify > merriton-previews > Forms). Each record holds legal name, email, phone, drawn signature (PNG data URL),
signed_at_utc, signed_at_local, timezone, agreement_version, agreement_sha256 (fingerprint of the exact text signed),
user agent and page URL; Netlify adds its own received time and IP.
Versions: 1.0 (Dec 15, 2026), 1.1 (Dec 31, 2026: section 5 item 2, calling hours). The exact 1.0 page is in git at commit 72416b4.
If the agreement text changes, bump data-version on #terms (e.g. MDG-ISR-1.2) and in the checkbox label,
so old and new signatures stay distinguishable.

---
Subject: Welcome to Merriton, {FIRST}: your starter pack and agreement

Hi {FIRST},

Welcome to Merriton Digital Group. Glad to have you on the team.

Everything you need to start is in your starter pack:
https://merriton-previews.netlify.app/starter/?n={NAME_URL}&e={EMAIL}

It has four parts:
1. Welcome and your first-day checklist
2. The sales playbook: the call script step by step, plus every common objection with what to say
3. The opportunity and pay: 25% of every sale ($225 Standard, $300 Premium), paid once the client's payment clears
4. Your contractor agreement

Your first step: please read and sign the contractor agreement. It takes about five minutes and you sign it online (please type your full legal name, first and last):
https://merriton-previews.netlify.app/agreement/?n={NAME_URL}&e={EMAIL}

As soon as you sign, you'll get an email with your home base login and PIN so you can see your leads and start the sales school.

Please don't make any sales calls yet. Merriton's telemarketer registration is still being processed, and we'll email you the day calls open.

Any questions, text or call me at 587-366-0999.

Austin Thornhill
Co-CEO, Merriton Digital Group
52 Vista Rd SE, Medicine Hat, AB T1B 4S9 · 587-366-0999
