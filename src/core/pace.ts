/**
 * Chanting time and pace. Time counts only while you are actually tapping:
 * the gap between two taps is added when it is 30 seconds or less, so a pause or a break is never counted.
 */
export const CHANT_GAP_MS = 30000;

export function addChantTime(lastTapAt: number, nowMs: number, seconds: number) {
  const gap = nowMs - lastTapAt;
  const add = lastTapAt > 0 && gap > 0 && gap <= CHANT_GAP_MS ? gap / 1000 : 0;
  return {seconds: Math.round((seconds + add) * 10) / 10, lastTapAt: nowMs};
}

/** Jap per minute, once at least a minute of chanting is recorded. */
export function paceJapPerMin(jap: number, seconds: number): number | null {
  if (seconds < 60 || jap <= 0) return null;
  return Math.max(1, Math.round(jap / (seconds / 60)));
}

/** Minutes still needed to reach the goal at the current pace (null when unknown or already reached). */
export function minutesToGoal(remainingJap: number, pace: number | null): number | null {
  if (!pace || remainingJap <= 0) return null;
  return Math.max(1, Math.ceil(remainingJap / pace));
}

export function formatDuration(seconds: number, language: "hi" | "en"): string {
  const min = Math.floor(seconds / 60);
  const h = Math.floor(min / 60), m = min % 60;
  const en = language === "en";
  if (min < 1) return en ? "under 1 min" : "1 मिनट से कम";
  if (h === 0) return m + (en ? " min" : " मिनट");
  return (h + (en ? " h" : " घंटे") + (m ? " " + m + (en ? " min" : " मिनट") : "")).trim();
}

/** Monday of the week containing `now`, as a local date at midnight. */
export function weekStartMonday(now: Date) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

const pad = (n: number) => String(n).padStart(2, "0");
const key = (d: Date) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());

/** This week's totals (Monday to today), with today's live numbers. */
export function weekSummary(days: Record<string, {jap: number; malas?: number; sec?: number} | undefined>, today: {key: string; jap: number; malas: number; sec: number}, now: Date) {
  const start = weekStartMonday(now);
  let jap = 0, malas = 0, sec = 0, active = 0;
  for (let d = new Date(start); d <= now; d.setDate(d.getDate() + 1)) {
    const k = key(d);
    const rec = k === today.key ? {jap: today.jap, malas: today.malas, sec: today.sec} : days[k];
    if (!rec) continue;
    jap += rec.jap || 0; malas += rec.malas || 0; sec += rec.sec || 0;
    if ((rec.jap || 0) > 0) active++;
  }
  return {jap, malas, sec, active};
}

/** Next Sunday at 7:30 pm (local), always in the future. */
export function nextWeeklySummary(now: Date) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 19, 30, 0, 0);
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 7);
  return d;
}
