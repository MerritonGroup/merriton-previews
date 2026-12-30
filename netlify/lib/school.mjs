// Sales school progress: which lessons, simulator calls and exam score each person has finished.
const ID = /^(\d{1,2}-\d{1,2}|gym|sim-\d)$/;
/** Adds one finished item ({id}) or an exam score ({exam}) to a person's record. Retries if two saves land at once. */
export async function saveSchool(store, key, body, now = new Date().toISOString()) {
  for (let i = 0; i < 5; i++) {
    const r = await store.getWithMetadata(key, { type: "json", consistency: "strong" });
    const p = r?.data || { done: {}, exam: 0 };
    if (ID.test(body.id || "") && !p.done[body.id]) p.done[body.id] = now;
    const score = Math.round(Number(body.exam));
    if (score >= 0 && score <= 20) p.exam = Math.max(p.exam || 0, score);
    p.at = now;
    const res = await store.setJSON(key, p, r?.etag ? { onlyIfMatch: r.etag } : { onlyIfNew: true });
    if (res?.modified !== false) return p;
    await new Promise((ok) => setTimeout(ok, 50 + Math.random() * 100));
  }
  throw new Error("Busy, try again.");
}
