// Preview follow-ups: starts waiting builds, then sends at most two emails per preview (day 2 and day 6), only to owners who opened theirs.
import * as S from "./site.mjs";

const DAY = 864e5;
const MAILS = [
  { after: 2, subject: (r) => `Any changes to your ${r.business} preview?`, body: (r) => `Did you get a chance to look at your website preview?
${S.SITE}/${r.slug}/

If something is off, reply with what you'd change. If it looks good, you can pick a package and check out here:
${S.SITE}/buy/?site=${r.slug}` },
  { after: 6, subject: (r) => `Last note about your ${r.business} preview`, body: (r) => `This is our last email about your website preview:
${S.SITE}/${r.slug}/

If you'd like it live, it's $900 or $1,200, one time, with your domain and first year of hosting included:
${S.SITE}/buy/?site=${r.slug}

If the timing isn't right, no problem. You don't owe anything.` },
];

/** One daily pass. "only" limits it to one record and "now" moves the clock; both are for head office tests. */
export async function runFollowups({ only = "", now = Date.now() } = {}) {
  const st = S.previews(), blobs = (await st.list()).blobs.filter((b) => !only || b.key === only), log = { built: 0, sent: 0, stuck: [] };
  // Never follow up with anyone who opted out. If the CRM can't be read, this throws and nothing is sent.
  const leads = await S.loadCrm(), records = (await Promise.all((await st.list()).blobs.map((b) => st.get(b.key, { type: "json" })))).filter(Boolean);
  for (const { key } of blobs) {
    try {
      const r = await st.get(key, { type: "json" });
      if (!r) continue;
      if (!r.readyAt) {
        if (await S.isLive(r.slug)) { await S.markReady(key); continue; }
        if (r.buildAt && Date.now() - new Date(r.buildAt) < 36e5) continue; // still building
        if ((r.tries || 0) >= 3) { log.stuck.push(`${r.business}, ${r.town} (${r.email}, ${r.phone})`); continue; }
        if ((await S.counts()).canBuild && await S.startBuild(r)) {
          await S.counts({ builds: 1 }); log.built++;
          await st.setJSON(key, { ...r, buildAt: new Date().toISOString(), tries: (r.tries || 0) + 1 });
          await new Promise((res) => setTimeout(res, 1500));
        }
        continue;
      }
      const n = r.followups || 0, m = MAILS[n];
      if (!m || r.paidAt || r.stopped || !r.openedAt || S.isBlocked(r, leads, records) || now - new Date(r.readyAt) < m.after * DAY) continue;
      await st.setJSON(key, { ...r, followups: n + 1 }); // count first, so an error can never send twice
      await S.sendMail({ to: r.email, subject: m.subject(r), text: `Hi ${r.name},\n\n${m.body(r)}\n\n${S.FOOT}\n\nYou're getting this because you asked for a free preview on our website. Stop these emails: ${S.stopLink(key)}` });
      log.sent++;
    } catch (e) { console.error("preview-daily", key, e.message); }
  }
  if (log.stuck.length) await S.tellOffice("ACTION: previews that won't build", `These owners asked for a preview and the automatic build failed 3 times:\n\n${log.stuck.join("\n")}`);
  console.log("preview-daily", JSON.stringify({ ...log, stuck: log.stuck.length }));
  return log;
}
