// One-off emails from head office, sent by the site's own mailer so links arrive exactly as written.
import { getStore } from "@netlify/blobs";
import * as C from "./crm.mjs";
import * as S from "./site.mjs";

export const MAX_DAY = 40; // keeps the Gmail account well under its limits
const EMAIL = /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/;

/** { to, subject, text }: one address, plain text. Refuses anyone marked Do not contact and an exact repeat. Returns { sent } or { error }. */
export async function sendOne(b, leads) {
  const to = String(b.to || "").trim().toLowerCase(), subject = C.clean(b.subject, 200).replace(/\s+/g, " "), text = String(b.text || "").trim();
  if (!EMAIL.test(to) || !subject || text.length < 10 || text.length > 10000) return { error: "Needs one email address, a subject and the text." };
  if (/google\.com\/url/.test(text)) return { error: "The text has a rewritten google.com/url link in it. Use the real address." };
  if (to !== process.env.GMAIL_USER && leads.some((l) => l.stage === "Do not contact" && (l.ownerEmail || "").toLowerCase() === to)) return { error: "This person asked us not to contact them." };
  const st = getStore({ name: "outbox", consistency: "strong" }), day = S.today(), log = (await st.get(day, { type: "json" })) || [];
  if (log.length >= MAX_DAY) return { error: `Daily limit of ${MAX_DAY} reached.` };
  if (log.some((x) => x.to === to && x.subject === subject)) return { error: "Already sent today." };
  await st.setJSON(day, [...log, { to, subject, at: new Date().toISOString() }]); // logged first, so an error can never send twice
  await S.sendMail({ to, subject, text, ...(b.asAustin === true ? { fromName: "Austin Thornhill" } : {}) }); // Austin's own notes to owners carry Austin's name; the address stays ours
  return { sent: true, to, subject };
}
