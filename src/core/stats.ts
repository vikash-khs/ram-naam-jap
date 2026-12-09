import {longestStreak} from "./calculations";
import {weekStartMonday} from "./pace";

type DayLike = {jap: number; malas?: number} | undefined;
type Today = {key: string; jap: number; malas: number};

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());

/** Every recorded day, with today's live numbers in place of any stored copy. */
export function dayTotals(days: Record<string, DayLike>, today: Today): Map<string, {jap: number; malas: number}> {
  const out = new Map<string, {jap: number; malas: number}>();
  for (const [k, v] of Object.entries(days)) if (v && v.jap > 0) out.set(k, {jap: v.jap, malas: v.malas || 0});
  if (today.jap > 0) out.set(today.key, {jap: Math.max(today.jap, out.get(today.key)?.jap || 0), malas: Math.max(today.malas, out.get(today.key)?.malas || 0)});
  else out.delete(today.key);
  return out;
}

/** This calendar month so far: totals, active days and how often the daily goal was met (judged by today's goal). */
export function monthSummary(days: Record<string, DayLike>, today: Today, now: Date, goalJap: number) {
  const totals = dayTotals(days, today);
  const prefix = today.key.slice(0, 8);
  let jap = 0, malas = 0, active = 0, goalDays = 0;
  for (const [k, v] of totals) {
    if (!k.startsWith(prefix)) continue;
    jap += v.jap; malas += v.malas; active++;
    if (v.jap >= goalJap) goalDays++;
  }
  const elapsed = now.getDate();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevPrefix = keyOf(prev).slice(0, 8);
  let lastMonth = 0;
  for (const [k, v] of totals) if (k.startsWith(prevPrefix)) lastMonth += v.jap;
  return {jap, malas, active, elapsed, goalDays, goalPct: Math.round((goalDays / Math.max(1, elapsed)) * 100), avgPerDay: Math.round(jap / Math.max(1, elapsed)), lastMonth};
}

/** Totals for the last `n` calendar months, oldest first (for the month chart). */
export function monthTotals(days: Record<string, DayLike>, today: Today, now: Date, n = 6) {
  const totals = dayTotals(days, today);
  const out: {ym: string; month: number; jap: number}[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = keyOf(d).slice(0, 7);
    let jap = 0;
    for (const [k, v] of totals) if (k.startsWith(ym + "-")) jap += v.jap;
    out.push({ym, month: d.getMonth(), jap});
  }
  return out;
}

/** Personal records across all recorded history. */
export function personalRecords(days: Record<string, DayLike>, today: Today, streak: number) {
  const totals = dayTotals(days, today);
  let bestDay = {key: "", jap: 0}, mostMalas = {key: "", malas: 0};
  const weeks = new Map<string, number>(), months = new Map<string, number>();
  for (const [k, v] of totals) {
    if (v.jap > bestDay.jap) bestDay = {key: k, jap: v.jap};
    if (v.malas > mostMalas.malas) mostMalas = {key: k, malas: v.malas};
    const [y, m, d] = k.split("-").map(Number);
    const wk = keyOf(weekStartMonday(new Date(y, m - 1, d)));
    weeks.set(wk, (weeks.get(wk) || 0) + v.jap);
    months.set(k.slice(0, 7), (months.get(k.slice(0, 7)) || 0) + v.jap);
  }
  const top = (m: Map<string, number>) => [...m.entries()].reduce((a, b) => (b[1] > a[1] ? b : a), ["", 0] as [string, number]);
  const [bestWeekStart, bestWeekJap] = top(weeks);
  const [bestMonthKey, bestMonthJap] = top(months);
  return {
    bestDay,
    mostMalas,
    bestWeek: {start: bestWeekStart, jap: bestWeekJap},
    bestMonth: {ym: bestMonthKey, jap: bestMonthJap},
    longestStreak: Math.max(streak, longestStreak(days as Record<string, {jap: number}>, today.key, today.jap)),
    activeDays: totals.size
  };
}
