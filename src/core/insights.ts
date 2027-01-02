import type {DayStat} from "./trends";

/**
 * Insights for the Trends tab, all worked out on the phone from the user's own history:
 * - longTrend: is daily jap / dhyan rising, steady or falling (last 30 days vs the 30 before, like Apple Health Trends)
 * - usualRange: the user's normal band (middle half of active days) and where today sits (like Gentler Streak)
 * - habitImpacts: which habits go with more jap (like Bevel / Whoop journal insights)
 * Each one says "learning" until there is enough history to be honest about it.
 */

export type Measure = "jap" | "minutes";
export type Direction = "up" | "steady" | "down" | "learning";

const val = (d: DayStat, m: Measure) => (m === "jap" ? d.jap : d.minutes);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Days from the first day with any jap or dhyan onward (zeros before someone started don't count against them). */
export function sinceStart(days: DayStat[]): DayStat[] {
  const i = days.findIndex(d => d.jap > 0 || d.minutes > 0);
  return i < 0 ? [] : days.slice(i).filter(d => !d.future);
}

export const TREND_MIN_DAYS = 21;
/** A change smaller than this (either way) reads as steady. */
export const STEADY_BAND = 0.1;

export type LongTrend = {direction: Direction; recentAvg: number; earlierAvg: number; changePct: number | null; weekly: number[]};

/** `days` is the last 90 days ending today, oldest first. Today is left out of the averages because it is still going. */
export function longTrend(days: DayStat[], m: Measure): LongTrend {
  const done = days.slice(0, -1);
  const active = sinceStart(done);
  const weekly: number[] = [];
  for (let end = done.length; end > 0 && weekly.length < 13; end -= 7) weekly.unshift(avg(done.slice(Math.max(0, end - 7), end).map(d => val(d, m))));
  if (active.length < TREND_MIN_DAYS) return {direction: "learning", recentAvg: avg(active.map(d => val(d, m))), earlierAvg: 0, changePct: null, weekly};
  const recent = active.slice(-30);
  const earlier = active.slice(-60, -30);
  // With under 60 days, compare the latest half with the first half.
  const [a, b] = earlier.length >= 14 ? [recent, earlier] : [active.slice(Math.floor(active.length / 2)), active.slice(0, Math.floor(active.length / 2))];
  const recentAvg = avg(a.map(d => val(d, m)));
  const earlierAvg = avg(b.map(d => val(d, m)));
  if (earlierAvg <= 0) return {direction: recentAvg > 0 ? "up" : "steady", recentAvg, earlierAvg, changePct: null, weekly};
  const ch = (recentAvg - earlierAvg) / earlierAvg;
  return {direction: ch > STEADY_BAND ? "up" : ch < -STEADY_BAND ? "down" : "steady", recentAvg, earlierAvg, changePct: Math.round(ch * 100), weekly};
}

export const RANGE_MIN_ACTIVE = 7;

export type UsualRange = {
  ready: boolean; low: number; high: number;
  /** Last 14 days, oldest first, today last. */
  recent: {date: string; value: number}[];
  today: number; todayPosition: "above" | "within" | "below" | "none";
};

function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

/** Normal band = middle half (25th–75th percentile) of the active days in the 30 days before today. */
export function usualRange(days: DayStat[], m: Measure): UsualRange {
  const today = days[days.length - 1];
  const before = days.slice(-31, -1).map(d => val(d, m)).filter(v => v > 0).sort((x, y) => x - y);
  const recent = days.slice(-14).map(d => ({date: d.date, value: val(d, m)}));
  const t = today ? val(today, m) : 0;
  if (before.length < RANGE_MIN_ACTIVE) return {ready: false, low: 0, high: 0, recent, today: t, todayPosition: "none"};
  const low = Math.round(quantile(before, 0.25));
  const high = Math.round(quantile(before, 0.75));
  return {ready: true, low, high, recent, today: t, todayPosition: t <= 0 ? "none" : t > high ? "above" : t < low ? "below" : "within"};
}

export type Impact =
  | {kind: "dhyanFirst"; withAvg: number; withoutAvg: number; liftPct: number; daysWith: number; daysWithout: number}
  | {kind: "earlyStart"; earlyAvg: number; lateAvg: number; diff: number; daysEarly: number; daysLate: number}
  | {kind: "bestWeekday"; weekday: number; avg: number; overallAvg: number; liftPct: number}
  | {kind: "weakWeekday"; weekday: number; avg: number; overallAvg: number; liftPct: number}
  | {kind: "goalStreak"; afterMetAvg: number; afterMissAvg: number; liftPct: number};

export const IMPACT_MIN_DAYS = 14;
const MIN_GROUP = 4;
const MIN_LIFT = 10;

const weekdayOf = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10))).getDay();

/**
 * Habits that go with more (or less) jap. Only patterns with enough days on both sides and at least a 10% difference
 * are shown, strongest first. These are associations in the user's own history, not causes.
 */
export function habitImpacts(days: DayStat[], japSessions: {start: number; jap: number}[], dayKeyOf: (t: number) => string): Impact[] {
  const done = sinceStart(days.slice(0, -1));
  if (done.length < IMPACT_MIN_DAYS) return [];
  const out: Impact[] = [];
  const pct = (a: number, b: number) => (b > 0 ? Math.round(((a - b) / b) * 100) : 0);

  const withD = done.filter(d => d.minutes > 0).map(d => d.jap);
  const withoutD = done.filter(d => d.minutes === 0).map(d => d.jap);
  if (withD.length >= MIN_GROUP && withoutD.length >= MIN_GROUP) {
    const w = avg(withD), wo = avg(withoutD);
    const lift = pct(w, wo);
    if (wo > 0 && Math.abs(lift) >= MIN_LIFT) out.push({kind: "dhyanFirst", withAvg: Math.round(w), withoutAvg: Math.round(wo), liftPct: lift, daysWith: withD.length, daysWithout: withoutD.length});
  }

  const firstStart = new Map<string, number>();
  for (const s of japSessions) {
    if (!Number.isFinite(s.start) || s.jap <= 0) continue;
    const k = dayKeyOf(s.start);
    const h = new Date(s.start).getHours() + new Date(s.start).getMinutes() / 60;
    if (!firstStart.has(k) || h < (firstStart.get(k) as number)) firstStart.set(k, h);
  }
  const early: number[] = [], late: number[] = [];
  for (const d of done) { const h = firstStart.get(d.date); if (h === undefined) continue; (h < 7 ? early : late).push(d.jap); }
  if (early.length >= 3 && late.length >= 3) {
    const e = avg(early), l = avg(late);
    if (l > 0 && Math.abs(pct(e, l)) >= MIN_LIFT) out.push({kind: "earlyStart", earlyAvg: Math.round(e), lateAvg: Math.round(l), diff: Math.round(e - l), daysEarly: early.length, daysLate: late.length});
  }

  if (done.length >= 21) {
    const overall = avg(done.map(d => d.jap));
    const by: number[][] = [[], [], [], [], [], [], []];
    for (const d of done) by[weekdayOf(d.date)].push(d.jap);
    const avgs = by.map((xs, i) => ({i, a: xs.length >= 3 ? avg(xs) : NaN})).filter(x => !Number.isNaN(x.a));
    if (overall > 0 && avgs.length >= 5) {
      const best = avgs.reduce((p, q) => (q.a > p.a ? q : p));
      const weak = avgs.reduce((p, q) => (q.a < p.a ? q : p));
      if (pct(best.a, overall) >= MIN_LIFT) out.push({kind: "bestWeekday", weekday: best.i, avg: Math.round(best.a), overallAvg: Math.round(overall), liftPct: pct(best.a, overall)});
      if (weak.i !== best.i && pct(weak.a, overall) <= -MIN_LIFT) out.push({kind: "weakWeekday", weekday: weak.i, avg: Math.round(weak.a), overallAvg: Math.round(overall), liftPct: pct(weak.a, overall)});
    }
  }

  // Momentum: the day after meeting the jap goal vs the day after missing it.
  const afterMet: number[] = [], afterMiss: number[] = [];
  for (let i = 1; i < done.length; i++) (done[i - 1].japMet ? afterMet : afterMiss).push(done[i].jap);
  if (afterMet.length >= MIN_GROUP && afterMiss.length >= MIN_GROUP) {
    const a = avg(afterMet), b = avg(afterMiss);
    if (b > 0 && pct(a, b) >= MIN_LIFT) out.push({kind: "goalStreak", afterMetAvg: Math.round(a), afterMissAvg: Math.round(b), liftPct: pct(a, b)});
  }

  const strength = (x: Impact) => Math.abs(x.kind === "earlyStart" ? pct(x.earlyAvg, x.lateAvg) : x.liftPct);
  return out.sort((a, b) => strength(b) - strength(a));
}
