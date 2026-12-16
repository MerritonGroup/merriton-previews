// Monday 6 a.m. Alberta time (13:00 UTC in winter): top every rep up to their weekly lead quota.
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";

export default async () => {
  await C.loadReps(getStore({ name: "hub-reps", consistency: "strong" }));
  await C.loadPaused(getStore({ name: "crm", consistency: "strong" }));
  const { out } = await C.mutate(getStore({ name: "crm", consistency: "strong" }), (leads) => C.assign(leads, C.activeReps()));
  console.log("weekly assignment", JSON.stringify(out));
};
export const config = { schedule: "0 13 * * 1" };
