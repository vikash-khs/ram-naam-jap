import {initialData, normalizeData, type AppData, type DayRecord} from "./storage";

/** Limits for imported numbers. They are far above real practice, so honest backups are never cut. */
export const IMPORT_LIMITS = {
  /** 100 crore jap in total. */
  totalJap: 1_000_000_000,
  /** About 6 jap a second for 24 hours. */
  dayJap: 500_000,
  /** Ten years of unbroken daily practice. */
  streak: 3660
};

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const MALA = 108;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number.NaN);
const clamp = (v: number, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

export class InvalidBackupError extends Error {}

/**
 * Turn a parsed backup file into safe app data. Old backup formats are migrated, every field is cleaned exactly like
 * normal saved data, impossible numbers are capped, and days that are malformed or in the future are dropped.
 * Throws InvalidBackupError when the file is not a RamNaam backup at all.
 */
export function prepareImport(parsed: unknown, today: string): {data: AppData; summary: {totalJap: number; days: number; streak: number; capped: boolean}} {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new InvalidBackupError();
  const p = parsed as Record<string, any>;
  if (!Number.isFinite(num(p.totalJap)) || !p.days || typeof p.days !== "object" || Array.isArray(p.days)) throw new InvalidBackupError();
  let capped = false;
  const cap = (v: unknown, max: number) => {
    const n = num(v);
    if (Number.isFinite(n) && n > max) capped = true;
    return clamp(n, max);
  };

  const days: Record<string, DayRecord> = {};
  for (const [key, value] of Object.entries(p.days as Record<string, any>)) {
    if (!DAY_KEY.test(key) || key > today || !value || typeof value !== "object") continue;
    const v = value as Record<string, any>;
    const rawJap = Number.isFinite(num(v.jap)) ? v.jap : Number.isFinite(num(v.totalJap)) ? v.totalJap : num(v.malas || 0) * MALA + num(v.count || 0);
    const jap = cap(rawJap, IMPORT_LIMITS.dayJap);
    days[key] = {
      date: key,
      jap,
      malas: Math.min(Math.floor(jap / 27), Number.isFinite(num(v.malas)) ? clamp(num(v.malas), IMPORT_LIMITS.dayJap) : Math.floor(jap / MALA)),
      note: typeof v.note === "string" ? v.note.slice(0, 5000) : "",
      milestones: Array.isArray(v.milestones) ? v.milestones.filter((m: unknown) => Number.isFinite(num(m))) : [],
      ...(Number.isFinite(num(v.sec)) && v.sec > 0 ? {sec: clamp(num(v.sec), 86400)} : {})
    };
  }

  const legacyToday = Number.isFinite(num(p.todayJap)) ? num(p.todayJap) : num(p.malas || 0) * MALA + num(p.count || 0);
  const todayJap = cap(legacyToday, IMPORT_LIMITS.dayJap);
  const base = initialData(today);
  const data = normalizeData({...p, todayJap, days, totalJap: cap(p.totalJap, IMPORT_LIMITS.totalJap), streak: cap(p.streak, IMPORT_LIMITS.streak)}, base);
  const size = data.malaSize || MALA;
  // Bead position and today's malas always follow today's count, whatever the file says.
  const fixed: AppData = {...data, todayJap, beadIndex: todayJap % size, malasToday: Math.floor(todayJap / size), days};
  // A total can never be smaller than the jap it is made of.
  const sum = Object.values(days).reduce((t, d) => t + d.jap, 0) + (fixed.todayKey === today ? todayJap : 0);
  fixed.totalJap = Math.min(IMPORT_LIMITS.totalJap, Math.max(fixed.totalJap, sum));
  return {data: fixed, summary: {totalJap: fixed.totalJap, days: Object.keys(days).length, streak: fixed.streak, capped}};
}
