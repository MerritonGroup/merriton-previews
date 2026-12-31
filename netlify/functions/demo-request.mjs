// Makes a demo on the spot for a logged-in rep. Demos are only ever made when someone asks for one.
// Env vars: HUB_SECRET, REP_PINS (see hub-gate.js), GMAIL_USER, GMAIL_APP_PASSWORD.
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import { makeDemo } from "../lib/demos.mjs";
import * as S from "../lib/site.mjs";

async function currentRep(req) {
  await C.loadReps(getStore({ name: "hub-reps", consistency: "strong" }));
  const u = C.currentUser(req);
  return u ? { name: u.name, email: u.email, admin: u.admin } : null;
}

export default async (req, context) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const rep = await currentRep(req);
  if (!rep) return Response.json({ error: "Please log in again." }, { status: 401 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad request." }, { status: 400 }); }
  try {
    const { error, slug, url, existed, business, town } = await makeDemo({ ...body, claim: false }, rep.admin ? "" : rep.name); // head office demos are house sales, not commission
    if (error) return Response.json({ error }, { status: 400 });
    if (!existed && rep.email) {
      const mail = S.sendMail({ to: rep.email, subject: `Demo ready: ${business}`, text: `Hi ${rep.name.split(" ")[0]},

The demo for ${business} (${town}) is live:
${url}

It's on your lead in the home base. Only text or email it to the owner after they say yes on the call, then log the call:
${S.SITE}/hub/

${S.FOOT}` }).catch((e) => console.error("rep email failed", e.message));
      if (context?.waitUntil) context.waitUntil(mail); else await mail;
    }
    return Response.json({ slug, url, ready: true, existed });
  } catch (e) {
    console.error("demo failed", e?.stack || e);
    return Response.json({ error: "Couldn't make the demo. Please try again in a minute." }, { status: 500 });
  }
};

export const config = { path: "/hub/api/demo" };
