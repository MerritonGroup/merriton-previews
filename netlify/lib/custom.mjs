// Demos built by hand, one page each, instead of from our templates. Their page is the file at /<slug>/index.html.
// When one is paid for, /site/<slug>/ shows that same page without the preview wording, and changes to it are made by hand in the file.
// Add an entry here for every hand-built demo that could be sold. "services" and "areas" only prefill the buyer's details form.
const LEADS = {
  "freshride-interiors": { slug: "freshride-interiors", custom: true, name: "FreshRide Interiors", city: "Airdrie", region: "AB", phone: "403-835-8532", trade: "auto",
    hours: "Every day, 10 am to 7:30 pm", areas: ["Airdrie"],
    services: [["Basic interior, $90", ""], ["Standard interior, $170", ""], ["Premium interior, $250", ""], ["VIP Platter, $330", ""]] },
};
export const customLead = (slug) => (Object.hasOwn(LEADS, slug) ? structuredClone(LEADS[slug]) : null);

/** The preview file as the buyer's own page: no preview bar or credit, and pictures loaded from the preview's folder. */
export function ownPage(page, slug) {
  return page
    .replace(/<div class="demo">[\s\S]*?<\/div>\s*/, "")
    .replace(/ \| website preview(?=")/g, "")
    .replace(/ Preview by Merriton Digital Group[^<"]*/g, "")
    .replace(/(["(]|, )img\//g, `$1/${slug}/img/`);
}
/** Null if the file can't be read right now. */
export async function customPage(slug, base) {
  const r = await fetch(`${base}/${slug}/index.html`, { signal: AbortSignal.timeout(8000) }).catch(() => null);
  return r?.ok ? ownPage(await r.text(), slug) : null;
}
