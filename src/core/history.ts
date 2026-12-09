import type {DayRecord} from "./storage";
import type {JapSessionRecord} from "./japSession";
import {DAY_BADGES, STREAK_MILESTONES, dayKey} from "./calculations";

export type HistoryDay = {date: string; jap: number; malas: number; sec: number; note: string; sessions: number};
export type HistoryMonth = {key: string; jap: number; activeDays: number; days: HistoryDay[]};

/** All days with jap or a note, today included, grouped by month, newest first. */
export function historyMonths(
  days: Record<string, DayRecord | undefined>,
  today: {date: string; jap: number; malas: number; sec: number; note: string},
  sessions: JapSessionRecord[] = []
): HistoryMonth[] {
  const perDay = new Map<string, number>();
  for (const r of sessions) {
    const k = dayKey(new Date(r.start));
    perDay.set(k, (perDay.get(k) || 0) + 1);
  }
  const rows = new Map<string, HistoryDay>();
  for (const [key, rec] of Object.entries(days)) {
    if (!rec || !/^\d{4}-\d{2}-\d{2}$/.test(key) || key > today.date) continue;
    if ((rec.jap || 0) <= 0 && !rec.note) continue;
    rows.set(key, {date: key, jap: rec.jap || 0, malas: rec.malas || 0, sec: rec.sec || 0, note: rec.note || "", sessions: perDay.get(key) || 0});
  }
  if (today.jap > 0 || today.note) {
    const old = rows.get(today.date);
    rows.set(today.date, {date: today.date, jap: Math.max(today.jap, old?.jap || 0), malas: Math.max(today.malas, old?.malas || 0), sec: Math.max(today.sec, old?.sec || 0), note: today.note || old?.note || "", sessions: perDay.get(today.date) || 0});
  }
  const months = new Map<string, HistoryMonth>();
  for (const row of [...rows.values()].sort((a, b) => (a.date < b.date ? 1 : -1))) {
    const key = row.date.slice(0, 7);
    const m = months.get(key) || {key, jap: 0, activeDays: 0, days: []};
    m.jap += row.jap;
    if (row.jap > 0) m.activeDays++;
    m.days.push(row);
    months.set(key, m);
  }
  return [...months.values()];
}

export type AchievementGroup = "total" | "day" | "malas" | "streak" | "session";
export type Achievement = {id: string; group: AchievementGroup; target: number; value: number; earned: boolean; date: string | null};

export const TOTAL_TARGETS = [1_008, 10_000, 1_00_000, 5_00_000, 10_00_000, 25_00_000, 50_00_000, 1_00_00_000] as const;
export const MALA_DAY_TARGETS = [11, 21, 51, 108] as const;
export const SESSION_TARGETS = [1, 10, 50] as const;

type Input = {
  totalJap: number;
  todayKey: string;
  todayJap: number;
  malaSize: number;
  streak: number;
  days: Record<string, DayRecord | undefined>;
  milestoneHistory: {total: number; date: string}[];
  japSessions: JapSessionRecord[];
};

/** Achievements computed from existing data (nothing new is stored). `date` is when it was first earned, when known. */
export function achievements(d: Input): Achievement[] {
  const daily = new Map<string, number>();
  for (const [k, r] of Object.entries(d.days)) if (r && r.jap > 0 && k <= d.todayKey) daily.set(k, r.jap);
  if (d.todayJap > 0) daily.set(d.todayKey, Math.max(d.todayJap, daily.get(d.todayKey) || 0));
  const ordered = [...daily.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const out: Achievement[] = [];

  // Total jap: walk days in order, starting from jap counted before the first recorded day.
  const recorded = ordered.reduce((t, [, j]) => t + j, 0);
  const before = Math.max(0, d.totalJap - recorded);
  const known = new Map(d.milestoneHistory.map(m => [m.total, m.date]));
  for (const target of TOTAL_TARGETS) {
    const earned = d.totalJap >= target;
    let date: string | null = known.get(target) || null;
    if (earned && !date && before < target) {
      let run = before;
      for (const [k, j] of ordered) {
        run += j;
        if (run >= target) { date = k; break; }
      }
    }
    out.push({id: "total-" + target, group: "total", target, value: Math.min(d.totalJap, target), earned, date: earned ? date : null});
  }

  const best = ordered.reduce((m, [, j]) => Math.max(m, j), 0);
  const firstDay = (min: number) => ordered.find(([, j]) => j >= min)?.[0] || null;
  for (const target of DAY_BADGES) out.push({id: "day-" + target, group: "day", target, value: Math.min(best, target), earned: best >= target, date: firstDay(target)});
  const size = Math.max(1, d.malaSize);
  const bestMalas = Math.floor(best / size);
  for (const target of MALA_DAY_TARGETS) out.push({id: "malas-" + target, group: "malas", target, value: Math.min(bestMalas, target), earned: bestMalas >= target, date: firstDay(target * size)});

  // Streaks: first day each run length was reached.
  const reached = new Map<number, string>();
  let run = 0, longest = 0, prev: string | null = null;
  for (const [k] of ordered) {
    const next = prev ? dayKey(new Date(Number(prev.slice(0, 4)), Number(prev.slice(5, 7)) - 1, Number(prev.slice(8, 10)) + 1)) : null;
    run = prev && next === k ? run + 1 : 1;
    prev = k;
    longest = Math.max(longest, run);
    for (const t of STREAK_MILESTONES) if (run === t && !reached.has(t)) reached.set(t, k);
  }
  longest = Math.max(longest, d.streak);
  for (const target of STREAK_MILESTONES) out.push({id: "streak-" + target, group: "streak", target, value: Math.min(longest, target), earned: longest >= target, date: reached.get(target) || null});

  const sessionsOldest = [...d.japSessions].sort((a, b) => a.start - b.start);
  for (const target of SESSION_TARGETS) {
    const s = sessionsOldest[target - 1];
    out.push({id: "session-" + target, group: "session", target, value: Math.min(sessionsOldest.length, target), earned: !!s, date: s ? dayKey(new Date(s.start)) : null});
  }
  return out;
}
