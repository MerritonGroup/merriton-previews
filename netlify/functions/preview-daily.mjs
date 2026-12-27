// Every day at 16:30 UTC (morning in Alberta): preview follow-ups, plus the one-time lead re-score if nobody has opened the CRM yet.
import { runFollowups } from "../lib/followups.mjs";
import { fixScores } from "../lib/site.mjs";

export default async () => { await fixScores(); await runFollowups(); };
export const config = { schedule: "30 16 * * *" };
