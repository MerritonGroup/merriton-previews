// Stripe tells us a payment went through: turn the preview into the buyer's own site, email the buyer and head office, and mark the CRM lead paid.
// Env var: STRIPE_WEBHOOK_SECRET (signing secret of the webhook endpoint /api/stripe-webhook).
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import * as O from "../lib/orders.mjs";
import * as S from "../lib/site.mjs";
import { readRef } from "../lib/links.mjs";
import { turnOnForOrder } from "../lib/client-crm.mjs";
import { moneyEvent } from "../lib/sales.mjs";
import { afterSale, EVENTS } from "../lib/after-sale.mjs";

export function verified(raw, header, secret, now = Date.now()) {
  if (!secret || !header) return false;
  const parts = header.split(",").map((p) => p.split("=")), t = parts.find(([k]) => k === "t")?.[1];
  if (!t || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const good = Buffer.from(crypto.createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex"));
  return parts.some(([k, v]) => k === "v1" && v?.length === good.length && crypto.timingSafeEqual(Buffer.from(v), good));
}

export default async (req) => {
  const raw = await req.text();
  if (!verified(raw, req.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET)) return new Response("bad signature", { status: 400 });
  const ev = JSON.parse(raw), s = ev.data?.object || {};
  if (EVENTS.has(ev.type)) return new Response(await afterSale(ev));
  if (!["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(ev.type) || s.payment_status !== "paid") return new Response("ignored");

  const done = getStore({ name: "stripe-sessions", consistency: "strong" });
  if (await done.get(s.id)) return new Response("already handled");

  const c = s.customer_details || {}, business = c.business_name || s.collected_information?.business_name || c.name || "Unknown business";
  const amount = (s.amount_total || 0) / 100, withCrm = /crm/i.test(s.metadata?.package || "");
  const care = s.mode === "subscription" && !withCrm; // a plan bought on its own. Website + CRM is also a subscription, but it's a website sale first
  const seo = /seo|google setup/i.test(s.metadata?.package || ""), isSite = !care && !seo; // SEO payments never open a website order
  const pkg = seo ? (care ? "Local SEO" : "Google Setup") : care ? "Care Plus" : /premium/i.test(s.metadata?.package || "") ? "Premium" : "Standard";
  const hasCrm = isSite && withCrm, label = hasCrm ? (pkg === "Premium" ? "Everything" : "Website + CRM") : pkg; // label is what people see; the site itself is still Standard or Premium
  // Website + CRM and Everything: the first payment is the website plus the first month of the CRM plan. They're recorded apart, before GST.
  const first = hasCrm && s.mode === "subscription" ? C.CRM_PLAN.price : 0, oneTime = first ? Math.round((amount - (s.total_details?.amount_tax || 0) / 100 - first) * 100) / 100 : amount;
  const subId = typeof s.subscription === "string" ? s.subscription : s.subscription?.id || "";
  // Remember the plan on the lead, so each later month is recorded there (lib/after-sale.mjs). Safe when Stripe sends the event again.
  const startPlan = (l, plan, amt) => {
    if (subId && (l.subs || []).some((x) => x.id === subId)) return "";
    if (subId) (l.subs ||= []).push({ id: subId, plan, at: new Date().toISOString() });
    try { C.markCare(l, { name: "Stripe" }, { amount: amt, plan }); return ""; } catch (e) { return /already recorded/.test(e.message) ? "" : e.message; }
  };
  const ref = readRef(s.client_reference_id), slug = ref.slug;
  // Paid through a rep's own link: their name is in the link, or on the Stripe link itself.
  let seller = "";
  try {
    const want = (ref.rep || s.metadata?.rep || "").toLowerCase();
    await C.loadReps(getStore({ name: "hub-reps", consistency: "strong" }));
    seller = Object.entries(C.reps()).find(([n, r]) => n.toLowerCase() === want && !C.isAdmin(n, r))?.[0] || "";
  } catch (e) { console.error("seller lookup failed", e); }

  let leadId = "", launch = false, clash = "", crm = `No matching lead in the home base. Add it there by hand.${seller ? ` Paid through ${seller}'s link, so credit ${seller}.` : ""}`;
  try {
    const { out } = await C.mutate(getStore({ name: "crm", consistency: "strong" }), (leads) => {
      clash = ""; launch = false;
      const find = () => (slug && leads.find((x) => x.demo === slug)) || (C.digits(c.phone).length === 10 && leads.find((x) => C.digits(x.phone) === C.digits(c.phone)));
      let l = find();
      if (!l && seller && !care && C.digits(c.phone).length === 10) { // a business the rep found: add it, so the sale is credited
        C.upsert(leads, [{ name: business, city: c.address?.city || "", phone: c.phone, demo: slug, rep: seller, source: "rep" }]);
        l = find();
      }
      if (!l) return { __skip: true };
      // Agreement, section 4: a sale is credited to the rep whose link was used. Another rep's lead is flagged for head office below.
      const before = l.rep;
      if (seller && l.rep !== seller && !care && !(seo ? l.setup : l.paid)) {
        l.rep = seller;
        l.history.unshift({ at: new Date().toISOString(), by: "Stripe", type: "edit", note: `Paid through ${seller}'s link${before ? ` (was ${before}'s lead)` : ""}` });
        if (before) clash = `\nACTION: this was ${before}'s lead, but it was paid through ${seller}'s link. Decide who is credited.`;
      }
      const who = l.rep ? `rep ${l.rep} (25% commission)` : "house sale (no commission)";
      leadId = l.id;
      if (care) {
        const bad = startPlan(l, pkg, amount);
        return { text: bad ? `ACTION: ${l.name}, ${who}. The ${pkg} payment wasn't recorded: ${bad}` : `Home base: first ${pkg} payment recorded on ${l.name}, ${who}. Later months are recorded by themselves.` };
      }
      if (seo) {
        const text = `Home base: ${l.name} marked paid for Google Setup, ${who}.`;
        if (l.setup) return { __skip: true, text };
        C.markSetup(l, { name: "Stripe" }, { amount });
        return { text };
      }
      const text = `Home base: ${l.name} marked paid${l.rep ? `, rep ${l.rep} (25% commission)` : ", house sale (no commission)"}.`;
      if (l.paid && !first) return { __skip: true, text };
      if (!l.paid) C.markPaid(l, { name: "Stripe" }, { amount: oneTime, package: label }, new Date(), leads);
      const bad = first ? startPlan(l, C.CRM_PLAN.name, first) : "";
      launch = !!l.launch;
      return { text: text + (bad ? `\nACTION: the first $${first} of the CRM plan wasn't recorded: ${bad}` : first ? `\nThe first $${first} of the CRM plan is recorded too. Later months are recorded by themselves.` : "") + (l.launch ? `\nLaunch customer ${l.launch.n} of ${C.LAUNCH.spots}: they get six months of free small edits (tracked on their lead).` : "") };
    });
    if (out?.text) crm = out.text + clash;
    const plan = care ? pkg : C.CRM_PLAN.name, monthly = care ? amount : first;
    if (monthly) await moneyEvent({ id: s.id, type: "paid", leadId, business, plan, amount: monthly, what: `${business} started ${plan} at $${monthly} a month${leadId ? "" : ". Not matched to a lead yet"}` });
  } catch (e) { console.error("crm mark paid failed", e); crm = "The home base could not be updated. Mark this payment by hand."; }

  if (slug && isSite) for (const key of await S.recordsFor(slug)) { const r = await S.previews().get(key, { type: "json" }); if (r) await S.previews().setJSON(key, { ...r, paidAt: new Date().toISOString() }); }

  let order = null;
  if (isSite) order = await O.openOrder({ id: s.id, slug, pkg, amount, email: (c.email || "").toLowerCase(), business, phone: c.phone || "", at: new Date().toISOString(), ...(hasCrm ? { crm: true, buyer: (c.name || "").slice(0, 40) } : {}) }); // if this fails, Stripe retries the event
  const ours = await turnOnForOrder(order); // website and CRM arrive together, joined up
  const next = O.formLink(s.id), site = order?.slug ? O.siteLink(order.slug) : "";
  // If this one fails, Stripe retries the whole event.
  await S.tellOffice(`PAID $${amount}: ${business} (${label})`, `${business} paid $${amount} CAD for ${label}.${first ? ` That's $${oneTime} once and the first $${first} month of the CRM plan${s.total_details?.amount_tax ? ", plus tax" : ""}.` : ""}\n\nEmail: ${c.email || "-"}\nPhone: ${c.phone || "-"}\n${order?.crm ? `CRM: ${ours.url || `ACTION: ${ours.error || "it switches on when their details form arrives"}`}\n` : ""}Preview: ${slug ? `${S.SITE}/${slug}/` : "not given"}\n${crm}\n\n${!isSite ? (seo ? "ACTION: email them to get manager access to their Google Business Profile, then start the work." : "") : `${site ? `Their own site is up: ${site}` : "Their site will be made from their details form."}\nThey've been emailed the form. Their answers go onto the site automatically, and you'll get a copy.${order?.clash ? "\n\nACTION: that preview was already paid for by an earlier checkout. Check whether this is a double payment." : ""}\n`}`, c.email);
  await done.set(s.id, new Date().toISOString());
  if (seo && c.email) await S.sendMail({ to: c.email, subject: `Payment received: ${pkg} for ${business}`, text: `Hi,

Thanks, we've received your $${amount} payment for ${business} (${pkg}).

Next step: add merritongroup@gmail.com as a manager on your Google Business Profile. You stay the owner, and we never need your password. (Already did this? You are all set.) Search your business name on Google while signed in, then open the menu, Business Profile settings, and People and access. No profile yet, or stuck? Reply to this email and we'll help.

Good to know: Google doesn't charge for a Business Profile. You're paying us for the work on it. Google's notice about working with a company like ours: https://support.google.com/business/answer/7163406

Questions? Reply to this email or call or text ${S.PHONE}.

${S.FOOT}` }).catch((e) => console.error("buyer email failed", e.message));
  if (isSite && c.email) await S.sendMail({ to: c.email, subject: "Payment received. Here's the next step for your website", text: `Hi,

Thanks, we've received your $${amount} payment for ${business} (${label}).${first ? ` That's $${oneTime} once for the website, and $${first} for the first month of your CRM plan${s.total_details?.amount_tax ? ", plus tax" : ""}.\n\nYour CRM plan is $${first} a month${s.total_details?.amount_tax ? " plus tax" : ""}, charged to the same card on this date each month. It covers your CRM, hosting, domain renewal and up to 4 small edits a month. Want to cancel? Just reply to this email, any time.` : ""}

${site ? `Your site is up, without the preview banner:\n${site}\n\n` : ""}${ours.url ? `Your CRM is ready too. Sign in with this email address and we'll send you a code:\n${ours.url}\nRequests from your website land in it by themselves.\n\n` : ""}Next step: add your details, logo and photos. It takes about 5 minutes, you can skip anything you're unsure of, and your site updates as soon as you send it:
${next}

Keep this email. You can use that link again to make more changes. Once your details are in, we connect your own domain, within about a week.
${launch ? `\nYou're one of our first three customers, so you also get six months of free small edits, up to two a month, from the day your site goes live. Reply to this email any time to ask for one. In return, we may show your site as an example of our work. Rather we didn't? Just tell us, and you keep the free edits.\n` : ""}
Questions? Reply to this email or call or text ${S.PHONE}.

${S.FOOT}` }).catch((e) => console.error("buyer email failed", e.message));
  if (order) await O.applyWaiting(s.id).catch((e) => console.error("waiting details failed", e));
  return new Response("ok");
};
export const config = { path: "/api/stripe-webhook" };
