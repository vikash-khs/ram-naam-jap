import {dayKey} from "./calculations";

/**
 * Trends: daily jap and dhyan (meditation minutes) against the user's goals, by week (Mon–Sun), by month, and as a
 * calendar. Pure functions over existing data: day records for jap, meditation sessions for minutes.
 */
export const DHYAN_GOAL_CHOICES = [12, 24, 48, 60, 72, 84, 120] as const;
export const JAP_GOAL_CHOICES = [10_000, 21_600, 50_000, 1_00_000] as const;
export const MIN_JAP_GOAL = 10_000;

export type DayStat = {date: string; jap: number; minutes: number; sessions: number; note: string; japMet: boolean; dhyanMet: boolean; future: boolean};
export type Goals = {jap: number; dhyan: number};
type Inputs = {
  days: Record<string, {jap: number; note?: string} | undefined>;
  sessions: {start: number; minutes: number}[];
  todayKey: string;
  todayJap: number;
  todayNote?: string;
};

const parse = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));
export const addDays = (k: string, n: number) => { const d = parse(k); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
/** Monday of the week that contains `k`. */
export const weekStart = (k: string) => { const d = parse(k); return addDays(k, -((d.getDay() + 6) % 7)); };

export function normalizeJapGoal(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? Math.min(10_00_000, Math.max(MIN_JAP_GOAL, Math.floor(v))) : MIN_JAP_GOAL;
}

/** Meditation minutes and session count per day (by the day each session started). */
export function minutesByDay(sessions: {start: number; minutes: number}[]): Map<string, {minutes: number; sessions: number}> {
  const out = new Map<string, {minutes: number; sessions: number}>();
  for (const s of sessions) {
    if (!Number.isFinite(s.start) || !Number.isFinite(s.minutes) || s.minutes <= 0) continue;
    const k = dayKey(new Date(s.start));
    const cur = out.get(k) || {minutes: 0, sessions: 0};
    out.set(k, {minutes: cur.minutes + s.minutes, sessions: cur.sessions + 1});
  }
  return out;
}

export function makeDayStat(inp: Inputs, goals: Goals, mins: Map<string, {minutes: number; sessions: number}>) {
  return (date: string): DayStat => {
    const rec = inp.days[date];
    const jap = date === inp.todayKey ? Math.max(inp.todayJap, rec?.jap || 0) : rec?.jap || 0;
    const m = mins.get(date) || {minutes: 0, sessions: 0};
    const minutes = Math.round(m.minutes);
    return {
      date, jap, minutes, sessions: m.sessions,
      note: (date === inp.todayKey ? inp.todayNote : rec?.note) || "",
      japMet: jap >= goals.jap, dhyanMet: minutes >= goals.dhyan, future: date > inp.todayKey
    };
  };
}

export type Summary = {
  days: DayStat[]; totalJap: number; totalMinutes: number; avgJap: number; avgMinutes: number;
  japMetDays: number; dhyanMetDays: number; countedDays: number; bestJapDay: DayStat | null;
};
function summarize(days: DayStat[]): Summary {
  const counted = days.filter(d => !d.future);
  const totalJap = counted.reduce((t, d) => t + d.jap, 0);
  const totalMinutes = counted.reduce((t, d) => t + d.minutes, 0);
  const n = Math.max(1, counted.length);
  const best = counted.reduce<DayStat | null>((b, d) => (d.jap > 0 && (!b || d.jap > b.jap) ? d : b), null);
  return {
    days, totalJap, totalMinutes, avgJap: Math.round(totalJap / n), avgMinutes: Math.round(totalMinutes / n),
    japMetDays: counted.filter(d => d.japMet).length, dhyanMetDays: counted.filter(d => d.dhyanMet).length,
    countedDays: counted.length, bestJapDay: best
  };
}

/** The week (Mon–Sun) `offset` weeks from the current one, with totals and the same figures for the week before. */
export function weekTrend(inp: Inputs, goals: Goals, offset: number) {
  const mins = minutesByDay(inp.sessions);
  const stat = makeDayStat(inp, goals, mins);
  const start = addDays(weekStart(inp.todayKey), 7 * offset);
  const days = Array.from({length: 7}, (_, i) => stat(addDays(start, i)));
  const prev = Array.from({length: 7}, (_, i) => stat(addDays(start, i - 7)));
  return {start, end: addDays(start, 6), ...summarize(days), previous: summarize(prev)};
}

/** A calendar month (`offset` months from the current one): every day, totals, and the previous month's totals. */
export function monthTrend(inp: Inputs, goals: Goals, offset: number) {
  const mins = minutesByDay(inp.sessions);
  const stat = makeDayStat(inp, goals, mins);
  const t = parse(inp.todayKey);
  const first = new Date(t.getFullYear(), t.getMonth() + offset, 1);
  const len = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const days = Array.from({length: len}, (_, i) => stat(dayKey(new Date(first.getFullYear(), first.getMonth(), i + 1))));
  const pFirst = new Date(first.getFullYear(), first.getMonth() - 1, 1);
  const pLen = new Date(pFirst.getFullYear(), pFirst.getMonth() + 1, 0).getDate();
  const prev = Array.from({length: pLen}, (_, i) => stat(dayKey(new Date(pFirst.getFullYear(), pFirst.getMonth(), i + 1))));
  return {year: first.getFullYear(), month: first.getMonth(), key: dayKey(first).slice(0, 7), ...summarize(days), previous: summarize(prev)};
}

/** Month grid for a calendar: weeks Monday–Sunday, null for blank cells before the 1st and after the last day. */
export function calendarGrid(days: DayStat[]): (DayStat | null)[][] {
  if (!days.length) return [];
  const lead = (parse(days[0].date).getDay() + 6) % 7;
  const cells: (DayStat | null)[] = [...Array(lead).fill(null), ...days];
  while (cells.length % 7) cells.push(null);
  return Array.from({length: cells.length / 7}, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** Percentage change, or null when there is nothing to compare with. */
export const changePct = (now: number, before: number) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);
/** Compact jap label for small spaces: 950, 1.2k, 10k, 1.1L. */
export function compactJap(n: number): string {
  if (n < 1000) return String(n);
  if (n < 1_00_000) return (n < 10_000 ? (Math.floor(n / 100) / 10).toFixed(1).replace(/\.0$/, "") : String(Math.floor(n / 1000))) + "k";
  return (Math.floor(n / 10_000) / 10).toFixed(1).replace(/\.0$/, "") + "L";
}

/** The last `n` days ending today (oldest first), for the "your daily goals" row on the summary. */
export function lastNDays(inp: Inputs, goals: Goals, n: number): DayStat[] {
  const stat = makeDayStat(inp, goals, minutesByDay(inp.sessions));
  return Array.from({length: n}, (_, i) => stat(addDays(inp.todayKey, i - n + 1)));
}

/** Weekly sums (Mon–Sun) of the weeks that touch a month, newest first, for the list under the month calendar. */
export function weeksOfMonth(days: DayStat[]): {start: string; end: string; jap: number; minutes: number}[] {
  const out = new Map<string, {start: string; end: string; jap: number; minutes: number}>();
  for (const d of days) {
    if (d.future) continue;
    const s = weekStart(d.date);
    const cur = out.get(s) || {start: s, end: addDays(s, 6), jap: 0, minutes: 0};
    cur.jap += d.jap; cur.minutes += d.minutes;
    out.set(s, cur);
  }
  return [...out.values()].sort((a, b) => (a.start < b.start ? 1 : -1));
}

export type MonthSum = {key: string; month: number; jap: number; minutes: number; japMetDays: number; dhyanMetDays: number; countedDays: number; future: boolean};
/** A calendar year (`offset` years from the current one): the 12 months with totals and goal-met days. */
export function yearTrend(inp: Inputs, goals: Goals, offset: number) {
  const mins = minutesByDay(inp.sessions);
  const stat = makeDayStat(inp, goals, mins);
  const year = parse(inp.todayKey).getFullYear() + offset;
  // Days before the first recorded jap or dhyan don't count as "goal missed".
  const active = [...Object.keys(inp.days).filter(k => (inp.days[k]?.jap || 0) > 0), ...mins.keys(), ...(inp.todayJap > 0 ? [inp.todayKey] : [])].sort();
  const firstActive = active.find(k => k >= "2000-01-01") || inp.todayKey; // ignore broken timestamps (e.g. epoch 0)
  const months: MonthSum[] = Array.from({length: 12}, (_, m) => {
    const len = new Date(year, m + 1, 0).getDate();
    const days = Array.from({length: len}, (_, i) => stat(dayKey(new Date(year, m, i + 1)))).filter(d => !d.future && d.date >= firstActive);
    return {
      key: `${year}-${String(m + 1).padStart(2, "0")}`, month: m,
      jap: days.reduce((t, d) => t + d.jap, 0), minutes: days.reduce((t, d) => t + d.minutes, 0),
      japMetDays: days.filter(d => d.japMet).length, dhyanMetDays: days.filter(d => d.dhyanMet).length,
      countedDays: days.length, future: days.length === 0
    };
  });
  const totalJap = months.reduce((t, m) => t + m.jap, 0);
  const totalMinutes = months.reduce((t, m) => t + m.minutes, 0);
  const bestMonth = months.reduce<MonthSum | null>((b, m) => (m.jap > 0 && (!b || m.jap > b.jap) ? m : b), null);
  return {
    year, months, totalJap, totalMinutes, bestMonth,
    japMetDays: months.reduce((t, m) => t + m.japMetDays, 0), dhyanMetDays: months.reduce((t, m) => t + m.dhyanMetDays, 0),
    countedDays: months.reduce((t, m) => t + m.countedDays, 0)
  };
}
