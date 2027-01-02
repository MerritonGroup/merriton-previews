// What Stripe tells us after the first payment: each monthly payment, a card that failed, a cancelled plan, a refund.
// First payments are handled by stripe-webhook.mjs when the checkout completes. Nothing here charges, refunds or emails a customer.
import { getStore } from "@netlify/blobs";
import * as C from "./crm.mjs";
import * as S from "./site.mjs";
import { find, moneyEvent } from "./sales.mjs";

export const EVENTS = new Set(["invoice.paid", "invoice.payment_failed", "customer.subscription.deleted", "charge.refunded"]);
const idOf = (x) => (typeof x === "string" ? x : x?.id || "");

/** Returns a short word for the log. Throws if the CRM can't be written, so Stripe tries again. */
export async function afterSale(ev) {
  const o = ev.data?.object || {}, d = o.parent?.subscription_details || o.subscription_details || {}, isSub = ev.type === "customer.subscription.deleted";
  const sub = isSub ? o.id : idOf(d.subscription) || idOf(o.subscription), meta = { ...(d.metadata || {}), ...(isSub ? o.metadata : {}) };
  if (ev.type.startsWith("invoice.") && (!sub || o.billing_reason === "subscription_create")) return "ignored"; // the checkout already covered it
  const seen = getStore({ name: "stripe-sessions", consistency: "strong" }), key = `after-${ev.type}-${o.id}${ev.type === "invoice.payment_failed" ? `-${o.attempt_count || 1}` : ev.type === "charge.refunded" ? `-${o.amount_refunded}` : ""}`;
  if (await seen.get(key)) return "already handled";

  const bill = o.billing_details || {}, email = (o.customer_email || bill.email || o.receipt_email || "").toLowerCase(), phone = o.customer_phone || bill.phone || "", name = o.customer_name || bill.name || "";
  const amount = (ev.type === "invoice.paid" ? o.total_excluding_tax ?? o.subtotal ?? o.amount_paid ?? 0 : ev.type === "charge.refunded" ? o.amount_refunded || 0 : o.amount_due || 0) / 100;
  const plan = /seo/i.test(meta.package || "") ? "Local SEO" : /crm/i.test(meta.package || "") ? C.CRM_PLAN.name : /care/i.test(meta.package || "") ? "Care Plus" : "", at = new Date((o.status_transitions?.paid_at || ev.created || Date.now() / 1000) * 1000);
  const { out } = await C.mutate(getStore({ name: "crm", consistency: "strong" }), (leads) => {
    const l = (sub && leads.find((x) => (x.subs || []).some((y) => y.id === sub))) || find(leads, { phone, email });
    if (!l) return { __skip: true };
    const which = plan || (l.subs || []).find((y) => y.id === sub)?.plan || "Care Plus", r = { id: l.id, name: l.name, which };
    if (ev.type === "invoice.paid") {
      if (!(amount > 0)) return { ...r, __skip: true };
      try { C.markCare(l, { name: "Stripe" }, { amount, plan: which, date: at.toLocaleDateString("en-CA", { timeZone: "America/Edmonton" }) }); } catch (e) { return { ...r, error: e.message, __skip: true }; }
      if (l.sales?.health === "Payment failed") l.sales.health = "";
    } else {
      const s = (l.sales ||= {}), now = new Date().toISOString();
      if (isSub) { (s.ended ||= {})[which] = now; l.subs = (l.subs || []).filter((y) => y.id !== sub); s.health = `${which} ended`; }
      else if (ev.type === "invoice.payment_failed") s.health = "Payment failed";
      l.history.unshift({ at: now, by: "Stripe", type: "note", note: isSub ? `${which} was cancelled` : ev.type === "invoice.payment_failed" ? `${which} payment of $${amount} failed` : `Refund of $${amount} in Stripe` });
      l.updated = now;
    }
    return r;
  });
  const who = out.name || name || email || "Unknown customer", label = out.which || plan || "Monthly plan";
  const what = { "invoice.paid": `${who}: ${label} payment of $${amount} collected`, "invoice.payment_failed": `${who}: ${label} payment of $${amount} failed`, "customer.subscription.deleted": `${who}: ${label} ended`, "charge.refunded": `${who}: $${amount} refunded` }[ev.type];
  const type = { "invoice.paid": "monthly", "invoice.payment_failed": "failed", "customer.subscription.deleted": "ended", "charge.refunded": "refund" }[ev.type];
  await moneyEvent({ id: key, type, leadId: out.id || "", business: who, plan: label, amount, what: `${what}${out.id ? "" : ". Not matched to a lead"}${out.error ? `. Not recorded: ${out.error}` : ""}`, link: type === "failed" ? o.hosted_invoice_url || "" : "" });
  const act = { monthly: out.id && !out.error ? "" : "Record this payment on the right lead in the home base.", failed: "Stripe retries the card by itself. If it still fails, the customer needs a new card.", ended: label === C.CRM_PLAN.name ? "1. Check they've downloaded their customers and jobs. If not, let them do that first.\n2. Then switch their CRM off.\n3. Leave the website up until the end of its first year. After that, hosting is $39 a month if they want it.\n4. Ask them why, and whether anything was wrong." : "Ask them why, and whether anything was wrong.", refund: "Take the payment mark off the lead if this was the whole sale. Commission may change." }[type];
  if (act) await S.tellOffice(`ACTION: ${what}`, `${what}.\n\n${act}\n\nCustomer: ${[name, email, phone].filter(Boolean).join(", ") || "see Stripe"}`, email || undefined).catch((e) => console.error("office email failed", e.message));
  await seen.set(key, new Date().toISOString());
  return "ok";
}
