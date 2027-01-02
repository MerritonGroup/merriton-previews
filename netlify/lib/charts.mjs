// Numbers behind the charts on the Marketing and Revenue tabs. Head office only: served at /hub/api/crm/charts.
// Everything is counted from leads and payments already on record. Nothing is estimated or filled in: a day with nothing is 0.
import * as C from "./crm.mjs";
import * as S from "./sales.mjs";

const DAY = 864e5, ymd = (d) => new Date(d).toLocaleDateString("en-CA", { timeZone: "America/Edmonton" });
const cents = (n) => Math.round(n * 100) / 100;
const TALKED = new Set(["Call back later", "Not interested", "Already has a website", "Appointment set", "Sold"]);

/** The furthest point a business reached. Someone who said no keeps the steps they got through first. */
function reached(l) {
  const s = S.stepOf(l);
  if (s) return s;
  const m = l.sales?.marks || {}, top = Math.max(0, ...Object.keys(m).map((k) => S.MARKS[k] || 0).filter((n) => n <= 12));
  return Math.max(4, top, (l.history || []).some((h) => TALKED.has(h.outcome)) ? 5 : 0);
}
/** Monthly plans being paid at one moment in the past. */
function plansAt(l, t) {
  const care = { ...l.care, payments: (l.care?.payments || []).filter((p) => new Date(p.at) <= t) };
  const ended = Object.fromEntries(Object.entries(l.sales?.ended || {}).filter(([, at]) => new Date(at) <= t));
  return S.plans({ care, sales: { ended } }, t);
}

export function charts(all, now = new Date()) {
  const leads = all.filter((l) => !/^test\b/i.test(l.name || "")), steps = leads.map((l) => [l, reached(l)]);
  const at = (n) => steps.filter(([, s]) => s >= n).length;
  const path = [["On our list", 1], ["In touch", 4], ["Answered", 5], ["Interested", 6], ["Meeting or demo", 8], ["Paid", 13]].map(([name, n]) => ({ name, n: at(n) }));

  // Payments use every lead, like the totals on the Revenue tab, so the two always agree.
  const pays = all.flatMap((l) => [l.paid, l.setup, ...(l.care?.payments || [])].filter(Boolean).map((p) => ({ date: ymd(p.at), amount: p.amount })));
  const cash = Object.entries(pays.reduce((o, p) => { o[p.date] = (o[p.date] || 0) + p.amount; return o; }, {})).map(([date, amount]) => ({ date, amount: cents(amount) })).sort((a, b) => a.date.localeCompare(b.date));

  const today = ymd(now), noon = Date.parse(today + "T12:00:00Z"), days = Array.from({ length: 30 }, (_, i) => new Date(noon - (29 - i) * DAY).toISOString().slice(0, 10));
  const daily = Object.fromEntries(days.map((date) => [date, { date, emails: 0, came: 0, cash: 0 }]));
  const add = (when, k, n = 1) => { const d = when && daily[ymd(when)]; if (d) d[k] += n; };
  for (const l of leads) { for (const h of S.emailed(l)) add(h.at, "emails"); if (l.mkt) add(l.mkt.at || l.created, "came"); }
  for (const c of cash) if (daily[c.date]) daily[c.date].cash = c.amount;

  const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(today.slice(0, 7) + "-15T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() - i); months.push(d.toISOString().slice(0, 7)); }
  const mrr = months.map((month, i) => {
    const end = i === 5 ? now : new Date(Date.parse(months[i + 1] + "-01T07:00:00Z") - 1), p = all.flatMap((l) => plansAt(l, end));
    return { month, amount: cents(p.reduce((n, x) => n + x.amount, 0)), plans: p.length };
  });

  const play = [["Answered", [5]], ["Interested", [6, 7]], ["Meeting or demo", [8]], ["Proposal out", [9, 10]], ["Said yes, not paid", [11, 12]]].map(([name, ns]) => {
    const x = leads.filter((l) => ns.includes(S.stepOf(l)));
    return { name, n: x.length, worth: cents(x.reduce((n, l) => n + (Number(l.sales?.deal) || S.offer(l).worth), 0)) };
  });
  return { today, path, cash, daily: Object.values(daily), mrr, play };
}
