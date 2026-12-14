import {minutesByDay} from "./trends";

/** Daily history as CSV (opens in Excel / Google Sheets). Starts with a BOM so Excel shows Hindi notes correctly. */
export function historyCsv(
  days: Record<string, {jap: number; malas?: number; sec?: number; note?: string} | undefined>,
  today: {date: string; jap: number; malas: number; sec: number; note: string},
  sessions: {start: number; minutes: number}[]
): string {
  const mins = minutesByDay(sessions);
  const keys = new Set<string>([...Object.keys(days), ...mins.keys()]);
  if (today.jap > 0 || today.note || mins.has(today.date)) keys.add(today.date);
  const esc = (v: string | number) => {
    const t = String(v);
    return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  const rows = [...keys].filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && k <= today.date).sort().map(k => {
    const r = k === today.date ? {jap: Math.max(today.jap, days[k]?.jap || 0), malas: today.malas, sec: today.sec, note: today.note} : days[k] || {jap: 0};
    const m = mins.get(k) || {minutes: 0, sessions: 0};
    return [k, r.jap || 0, r.malas || 0, Math.round((r.sec || 0) / 60), Math.round(m.minutes), m.sessions, r.note || ""].map(esc).join(",");
  });
  return "﻿" + ["date,jap,malas,chanting_minutes,dhyan_minutes,dhyan_sessions,note", ...rows].join("\r\n") + "\r\n";
}
