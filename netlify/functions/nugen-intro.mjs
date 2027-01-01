// Public form on /more-leads/: with the owner's OK, sends four details to our partner Nu/Gen, and a dated copy to head office.
// Only what is typed into this form goes to Nu/Gen. Nothing from our CRM or leads does.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import * as S from "../lib/site.mjs";

const PARTNER = "shayaan@nu-gen.co";
const clean = (v, n) => String(v ?? "").replace(/[\u0000-\u001f<>]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const go = (path) => new Response(null, { status: 303, headers: { location: path, "cache-control": "no-store" } });
const OK = "/more-leads/thanks/", NO = "/more-leads/thanks/?e=1";

export default async (req, context) => {
  if (req.method !== "POST") return go("/more-leads/");
  let f;
  try { f = await req.formData(); } catch { return go(NO); }
  if (f.get("website_url")) return go(OK); // honeypot
  const t = Number(f.get("started")), age = Date.now() - t, v = (k, n) => clean(f.get(k), n);
  const r = { business: v("business", 80), does: v("does", 120), city: v("city", 40), phone: v("phone", 30), ok: f.get("consent") === "yes", from: v("from", 40), at: new Date().toISOString() };
  const linky = [r.business, r.does, r.city].some((x) => /https?:|www\.|\/\//i.test(x));
  if (!t || age < 3000 || age > 864e5 || r.business.length < 2 || r.does.length < 2 || r.city.length < 2 || r.phone.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "").length !== 10 || linky) return go(NO);
  if (!r.ok) return go(NO); // never share without their OK
  const live = context?.deploy?.context === "production"; // previews and tests never email the partner
  try {
    const who = [context?.ip];
    if (!(await S.counts({}, who)).canRequest) return go(NO);
    const st = getStore({ name: "nugen-intros", consistency: "strong" }), key = `${r.at}-${crypto.randomBytes(4).toString("hex")}`;
    await st.setJSON(key, r); // the dated record, saved before anything that can fail
    await S.counts({ requests: 1 }, who).catch((e) => console.error("nugen count failed", e));
    const facts = `Business: ${r.business}\nWhat they do: ${r.does}\nCity: ${r.city}\nBest number: ${r.phone}`;
    let sent = false;
    if (live) {
      try {
        await S.sendMail({ to: PARTNER, subject: `Introduction from Merriton: ${r.business}, ${r.city}`, text: `Hi Shay,\n\nThis owner asked us to introduce them to Nu/Gen and agreed to us sharing these details with you.\n\n${facts}\n\nSent ${r.at} from the form on our website.\n\n${S.FOOT}` });
        sent = true;
      } catch (e) { console.error("nugen email failed", e); }
      await st.setJSON(key, { ...r, sentAt: sent ? new Date().toISOString() : null }).catch((e) => console.error("nugen record failed", e));
    }
    const note = sent ? `Sent to Nu/Gen (${PARTNER}). Keep this as the record of the introduction.` : live ? `NOT SENT: the email to ${PARTNER} failed. Please forward this to them.` : "TEST from a preview of the site. Nothing was sent to Nu/Gen.";
    try { await S.tellOffice(`${sent ? "Nu/Gen introduction" : live ? "Nu/Gen introduction NOT SENT" : "TEST Nu/Gen introduction"}: ${r.business}, ${r.city}`, `${note}\n\n${facts}\nAgreed to share: yes\nAsked: ${r.at}\nCame from: ${r.from || "-"}`); }
    catch (e) { console.error("nugen office copy failed", e); if (live && !sent) return go(NO); }
  } catch (e) {
    console.error("nugen intro failed", e);
    return go(NO);
  }
  return go(OK);
};
export const config = { path: "/api/nugen-intro" };
