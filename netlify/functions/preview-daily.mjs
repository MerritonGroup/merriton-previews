// Every day at 9:30 a.m. Alberta time (winter): waiting builds and preview follow-ups.
import { runFollowups } from "../lib/followups.mjs";

export default async () => { await runFollowups(); };
export const config = { schedule: "30 16 * * *" };
