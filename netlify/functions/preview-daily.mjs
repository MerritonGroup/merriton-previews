// Every day at 9:30 a.m. Alberta time (winter): start waiting builds, then send at most two follow-ups per preview (day 2 and day 6).
import * as S from "../lib/site.mjs";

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

export default async () => {
  const st = S.previews(), { blobs } = await st.list(), log = { built: 0, sent: 0, stuck: [] };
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
      if (!m || r.paidAt || r.stopped || Date.now() - new Date(r.readyAt) < m.after * DAY) continue;
      await st.setJSON(key, { ...r, followups: n + 1 }); // count first, so an error can never send twice
      await S.sendMail({ to: r.email, subject: m.subject(r), text: `Hi ${r.name},\n\n${m.body(r)}\n\n${S.FOOT}\n\nYou're getting this because you asked for a free preview on our website. Stop these emails: ${S.stopLink(key)}` });
      log.sent++;
    } catch (e) { console.error("preview-daily", key, e.message); }
  }
  if (log.stuck.length) await S.tellOffice("ACTION: previews that won't build", `These owners asked for a preview and the automatic build failed 3 times:\n\n${log.stuck.join("\n")}`);
  console.log("preview-daily", JSON.stringify({ ...log, stuck: log.stuck.length }));
};
export const config = { schedule: "30 16 * * *" };
