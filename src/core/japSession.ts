/**
 * Jap sessions: a stopwatch for one sitting of chanting, with pause/resume and a summary at the end.
 * Only jap counted on this phone while the session runs belong to it. Pure functions; App.tsx stores the running
 * session in AppData (so it survives the app being closed) and finished sessions in `japSessions`.
 */
export type RunningJapSession = {id: string; startedAt: number; pausedAt: number | null; pausedMs: number; jap: number; naam: string};
export type JapSessionRecord = {id: string; start: number; end: number; activeSec: number; jap: number; naam: string};

export const JAP_SESSION_LIMIT = 300;
/** Sessions shorter than this with no jap are discarded instead of saved. */
export const MIN_SESSION_SEC = 10;

export function startJapSession(now: number, naam: string): RunningJapSession {
  return {id: "j" + now.toString(36) + Math.random().toString(36).slice(2, 6), startedAt: now, pausedAt: null, pausedMs: 0, jap: 0, naam};
}
export const pauseJapSession = (s: RunningJapSession, now: number): RunningJapSession => (s.pausedAt ? s : {...s, pausedAt: now});
export function resumeJapSession(s: RunningJapSession, now: number): RunningJapSession {
  if (!s.pausedAt) return s;
  return {...s, pausedAt: null, pausedMs: s.pausedMs + Math.max(0, now - s.pausedAt)};
}
/** Active (not paused) time so far, in milliseconds. */
export function japSessionElapsedMs(s: RunningJapSession, now: number): number {
  const until = s.pausedAt ?? now;
  return Math.max(0, until - s.startedAt - s.pausedMs);
}
/** Count jap added (positive) or undone (negative) while the session is open. Never below zero. */
export const countInJapSession = (s: RunningJapSession, delta: number): RunningJapSession => ({...s, jap: Math.max(0, s.jap + Math.trunc(delta))});

/** Close the session. Returns null for an empty, very short session (nothing worth keeping). */
export function finishJapSession(s: RunningJapSession, now: number): JapSessionRecord | null {
  const activeSec = Math.round(japSessionElapsedMs(s, now) / 1000);
  if (s.jap === 0 && activeSec < MIN_SESSION_SEC) return null;
  return {id: s.id, start: s.startedAt, end: s.pausedAt ?? now, activeSec, jap: s.jap, naam: s.naam};
}

export type JapSessionSummary = {jap: number; malas: number; activeSec: number; perMin: number};
export function summarizeJapSession(r: JapSessionRecord, malaSize: number): JapSessionSummary {
  const minutes = r.activeSec / 60;
  return {jap: r.jap, malas: Math.floor(r.jap / Math.max(1, malaSize)), activeSec: r.activeSec, perMin: minutes >= 0.5 ? Math.round((r.jap / minutes) * 10) / 10 : 0};
}

const isRecord = (v: unknown): v is JapSessionRecord => {
  const r = v as JapSessionRecord;
  return !!r && typeof r === "object" && typeof r.id === "string" && [r.start, r.end, r.activeSec, r.jap].every(n => typeof n === "number" && Number.isFinite(n) && n >= 0) && typeof r.naam === "string";
};
export function normalizeJapSessions(v: unknown): JapSessionRecord[] {
  return Array.isArray(v) ? v.filter(isRecord).sort((a, b) => b.start - a.start).slice(0, JAP_SESSION_LIMIT) : [];
}
export function normalizeRunningJapSession(v: unknown): RunningJapSession | null {
  const s = v as RunningJapSession;
  if (!s || typeof s !== "object" || typeof s.id !== "string" || typeof s.naam !== "string") return null;
  if (![s.startedAt, s.pausedMs, s.jap].every(n => typeof n === "number" && Number.isFinite(n) && n >= 0)) return null;
  const pausedAt = typeof s.pausedAt === "number" && Number.isFinite(s.pausedAt) ? s.pausedAt : null;
  return {id: s.id, startedAt: s.startedAt, pausedAt, pausedMs: s.pausedMs, jap: Math.floor(s.jap), naam: s.naam};
}
/** Union by ID (sessions never change after they finish), newest first, capped. */
export function mergeJapSessions(a: unknown, b: unknown): JapSessionRecord[] {
  const map = new Map<string, JapSessionRecord>();
  for (const r of [...normalizeJapSessions(b), ...normalizeJapSessions(a)]) map.set(r.id, r);
  return normalizeJapSessions([...map.values()]);
}
