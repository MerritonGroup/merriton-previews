// The AI voice agent's two doors into our systems (ElevenLabs Agents). Nothing here places a call.
//   POST /api/voice/ended  after each call: saves the summary, files the caller in the CRM and makes the follow-up task. Signed with ELEVENLABS_WEBHOOK_SECRET.
//   POST /api/voice/start  when the phone rings: tells the agent who is calling, if we know them. Needs header x-voice-key = VOICE_KEY. Only used once there is a phone number.
import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";
import * as C from "../lib/crm.mjs";
import { find, isPaid, takeCall } from "../lib/sales.mjs";

/** ElevenLabs-Signature: t=<unix seconds>,v0=<hex HMAC-SHA256 of "<t>.<raw body>">, as their own SDK checks it. */
export function signed(raw, header, secret, now = Date.now()) {
  if (!secret || !header) return false;
  const p = header.split(",").map((x) => x.trim()), t = p.find((x) => x.startsWith("t="))?.slice(2), v = p.find((x) => x.startsWith("v0="))?.slice(3) || "";
  if (!t || Math.abs(now / 1000 - Number(t)) > 1800) return false;
  const good = crypto.createHmac("sha256", secret).update(`${t}.${raw}`).digest("hex");
  return v.length === good.length && crypto.timingSafeEqual(Buffer.from(v), Buffer.from(good));
}
const same = (a, b) => !!a && !!b && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Their call record, in our words. The agent fills in the named fields ("data collection" in ElevenLabs). */
export function fromElevenLabs(d) {
  const m = d.metadata || {}, a = d.analysis || {}, v = (k) => { const x = a.data_collection_results?.[k]; const y = x && typeof x === "object" ? x.value : x; return y == null || y === "None" ? "" : String(y); };
  const call = m.phone_call || {}, turns = (d.transcript || []).filter((t) => t.message);
  return { id: d.conversation_id, at: m.start_time_unix_secs ? new Date(m.start_time_unix_secs * 1000).toISOString() : undefined, secs: m.call_duration_secs, agent: "Front desk", direction: call.direction === "outbound" ? "outbound" : "inbound", channel: call.external_number ? "phone" : "web",
    phone: v("phone") || call.external_number || "", name: v("name"), business: v("business"), town: v("town"), need: v("need"), when: v("when"), objection: v("objection"), outcome: v("outcome") || (turns.some((t) => t.role === "user") ? "Other" : "Hung up"),
    summary: a.transcript_summary, transcript: turns.map((t) => `${t.role === "agent" ? "AI" : "Caller"}: ${t.message}`).join("\n") };
}

export default async (req) => {
  if (req.method !== "POST") return new Response("Not found", { status: 404 });
  const path = new URL(req.url).pathname, raw = await req.text();
  let b; try { b = JSON.parse(raw || "{}"); } catch { return new Response("bad request", { status: 400 }); }
  if (path.endsWith("/ended")) {
    if (!signed(raw, req.headers.get("elevenlabs-signature"), process.env.ELEVENLABS_WEBHOOK_SECRET)) return new Response("bad signature", { status: 401 });
    if (b.type !== "post_call_transcription") return new Response("ignored");
    const out = await takeCall(fromElevenLabs(b.data || {})); // an error here makes them send it again
    return Response.json({ ok: !out.error });
  }
  if (!same(req.headers.get("x-voice-key"), process.env.VOICE_KEY)) return new Response("no", { status: 401 });
  // A phone number can be faked, so the agent only learns a first name, the business and a one-word status. No prices paid, notes or email.
  const { leads } = await C.load(getStore({ name: "crm", consistency: "strong" })), l = find(leads, { phone: b.caller_id });
  return Response.json({ type: "conversation_initiation_client_data", dynamic_variables: { caller_first_name: (l?.ownerName || "").split(" ")[0], caller_business: l?.name || "", caller_status: !l ? "new" : isPaid(l) ? "customer" : l.stage === "Do not contact" ? "do not pitch" : "known" } });
};
export const config = { path: ["/api/voice/ended", "/api/voice/start"], rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ["ip", "domain"] } };
