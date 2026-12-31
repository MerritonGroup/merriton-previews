// Credits a Stripe checkout to a rep without making new payment links for each one.
// Stripe's client_reference_id is either "<demo>" (from /buy/) or "rep_<name in hex>" or "rep_<name in hex>_<demo>" (from the home base).
export const repRef = (name, demo = "") => `rep_${Buffer.from(name, "utf8").toString("hex")}${demo ? `_${demo}` : ""}`;
const SLUG = /^[a-z0-9][a-z0-9-]{1,60}$/;
/** Returns { rep, slug }: "" for whatever isn't there. */
export function readRef(ref) {
  const v = String(ref || ""), m = v.match(/^rep_((?:[0-9a-f]{2})+)(?:_(.+))?$/);
  if (m) return { rep: Buffer.from(m[1], "hex").toString("utf8"), slug: SLUG.test(m[2] || "") ? m[2] : "" };
  return { rep: "", slug: SLUG.test(v) ? v : "" };
}
