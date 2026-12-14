import SOURCES from "../data/naam-mahima.json";
import {dayKey} from "./calculations";

/**
 * Naam-mahima reminders: every 2 hours from 6 am to 10 pm, each with a different message.
 *
 * Every message pairs one sourced text (a Gita verse or Ramcharitmanas verse quoted exactly, with its reference, or an
 * attributed "essence" summary of a Premanand Ji teaching — never presented as his own words) with a short nudge the
 * app writes itself. The nudges are the app's own words, never presented as scripture. Each source is paired with
 * NUDGES_PER_SOURCE different nudges, so the sequence has SOURCES × NUDGES_PER_SOURCE unique messages before it repeats.
 */
export type MahimaSource = {
  id: string; kind: "gita" | "manas" | "teaching";
  text: string; textEn?: string; source: string; sourceEn: string;
  meaning?: string; meaningEn?: string; topic?: string; topicEn?: string; sourceUrl: string;
};
export const MAHIMA_SOURCES = SOURCES as MahimaSource[];

/** Hours of the day (24 h) at which reminders are sent: 6 am to 10 pm, every 2 hours. */
export const MAHIMA_HOURS = [6, 8, 10, 12, 14, 16, 18, 20, 22] as const;

/** The app's own short nudges (titles). Not quotations. */
export const NUDGES: [string, string][] = [
  ["🙏 नाम जप का समय", "🙏 Time for naam jap"],
  ["📿 अभी एक माला — बस 108", "📿 One mala now — just 108"],
  ["⏳ समय व्यर्थ न जाए, नाम जपें", "⏳ Don't let this hour slip — chant"],
  ["🌸 मन को फिर नाम में लौटाएँ", "🌸 Bring the mind back to the Name"],
  ["🔥 आज का नियम पूरा करना है", "🔥 Today's niyam is waiting"],
  ["✨ हर श्वास के साथ नाम", "✨ A Name with every breath"],
  ["🪔 दो मिनट नाम के लिए निकालें", "🪔 Give two minutes to the Name"],
  ["💪 छोटा-सा जप, बड़ा बल", "💪 A little jap, a lot of strength"],
  ["🌼 नाम ही सच्चा साथी है", "🌼 The Name is the true companion"],
  ["🎯 10,000 का संकल्प याद है?", "🎯 Remember your 10,000 sankalp?"],
  ["🙌 जहाँ हैं, वहीं से जप शुरू करें", "🙌 Start chanting right where you are"],
  ["🌅 यह घड़ी भगवान के नाम की", "🌅 Give this hour to the Lord's Name"],
];
export const NUDGES_PER_SOURCE = 6;
export const MAHIMA_MESSAGE_COUNT = MAHIMA_SOURCES.length * NUDGES_PER_SOURCE;

export type MahimaMessage = {index: number; sourceId: string; title: string; body: string};

/**
 * Message number `index` of the sequence (wraps after MAHIMA_MESSAGE_COUNT). In cycle c the source s gets nudge
 * (s + 2c) mod 12, so for c = 0..5 every source meets six different nudges and no (source, nudge) pair repeats.
 */
export function mahimaMessage(index: number, language: "hi" | "en"): MahimaMessage {
  const n = MAHIMA_SOURCES.length;
  const i = ((Math.floor(index) % MAHIMA_MESSAGE_COUNT) + MAHIMA_MESSAGE_COUNT) % MAHIMA_MESSAGE_COUNT;
  const s = i % n, cycle = Math.floor(i / n);
  const src = MAHIMA_SOURCES[s];
  const nudge = NUDGES[(s + 2 * cycle) % NUDGES.length];
  const hi = language === "hi";
  const lines: string[] = [];
  if (src.kind === "teaching") {
    lines.push(hi ? src.text : src.textEn || src.text);
    lines.push("— " + (hi ? src.source : src.sourceEn));
  } else {
    lines.push(src.text);
    lines.push("— " + (hi ? src.source : src.sourceEn));
    const meaning = hi ? src.meaning : src.meaningEn;
    if (meaning) lines.push(meaning);
  }
  return {index: i, sourceId: src.id, title: hi ? nudge[0] : nudge[1], body: lines.join("\n")};
}

/** Days since 1 Jan 2020 in local time, so each day starts a new block of reminders. */
export function dayNumber(d: Date): number {
  const start = new Date(2020, 0, 1).getTime();
  const local = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((local - start) / 86400000);
}

/** Upcoming reminder slots after `now` for `days` days: when, and which message (each slot of each day is unique). */
export function upcomingMahimaSlots(now: Date, days: number): {at: Date; index: number; id: string}[] {
  const out: {at: Date; index: number; id: string}[] = [];
  for (let d = 0; d < days; d++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    const base = dayNumber(day) * MAHIMA_HOURS.length;
    MAHIMA_HOURS.forEach((h, slot) => {
      const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, 0, 0);
      if (at.getTime() > now.getTime() + 30_000) out.push({at, index: base + slot, id: `mahima-${dayKey(day)}-${h}`});
    });
  }
  return out;
}

/* ------------------------------------------------------------------ Niyam: a daily jap target for N days */

export type Niyam = {target: number; days: number; start: string};
export const NIYAM_TARGETS = [5_000, 10_000, 21_000] as const;
/** Common anushthan lengths: 11, 21, 30, 40 (mandala) and 108 days. */
export const NIYAM_DAY_CHOICES = [11, 21, 30, 40, 108] as const;
export const NIYAM_REMINDER_HOURS = [18, 20] as const;

const addDays = (key: string, n: number) => {
  const d = new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)) + n);
  return dayKey(d);
};
const daysBetween = (a: string, b: string) => {
  const da = new Date(Number(a.slice(0, 4)), Number(a.slice(5, 7)) - 1, Number(a.slice(8, 10)));
  const db = new Date(Number(b.slice(0, 4)), Number(b.slice(5, 7)) - 1, Number(b.slice(8, 10)));
  return Math.round((db.getTime() - da.getTime()) / 86400000);
};

export function normalizeNiyam(v: unknown): Niyam | null {
  const n = v as Niyam;
  if (!n || typeof n !== "object" || typeof n.start !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(n.start)) return null;
  const target = Number.isFinite(n.target) ? Math.min(1_00_000, Math.max(108, Math.floor(n.target))) : 10_000;
  const days = Number.isFinite(n.days) ? Math.min(365, Math.max(1, Math.floor(n.days))) : 30;
  return {target, days, start: n.start};
}

export type NiyamProgress = {
  day: number; days: number; target: number; today: number; remainingToday: number;
  completedDays: number; missedDays: number; finished: boolean; metToday: boolean; endDate: string;
};

/** Progress of a niyam from day records plus today's live count. */
export function niyamProgress(n: Niyam, days: Record<string, {jap: number} | undefined>, todayKey: string, todayJap: number): NiyamProgress {
  const elapsed = daysBetween(n.start, todayKey);
  const day = Math.min(n.days, Math.max(1, elapsed + 1));
  let completed = 0, missed = 0;
  for (let i = 0; i < Math.min(n.days, Math.max(0, elapsed + 1)); i++) {
    const key = addDays(n.start, i);
    const jap = key === todayKey ? Math.max(todayJap, days[key]?.jap || 0) : days[key]?.jap || 0;
    if (jap >= n.target) completed++;
    else if (key !== todayKey) missed++;
  }
  const finished = elapsed >= n.days;
  return {
    day, days: n.days, target: n.target, today: todayJap, remainingToday: Math.max(0, n.target - todayJap),
    completedDays: completed, missedDays: missed, finished, metToday: todayJap >= n.target, endDate: addDays(n.start, n.days - 1)
  };
}

/** Niyam reminder texts: the app's own words, each paired with a Gita line about not wasting time and steady practice. */
const NIYAM_VERSES = ["gita-8.7", "gita-6.5", "gita-6.26", "gita-12.9", "gita-18.58", "gita-2.40", "gita-6.35", "gita-9.22"];
export function niyamMessage(n: Niyam, dayOfNiyam: number, hour: number, language: "hi" | "en"): {title: string; body: string} {
  const hi = language === "hi";
  const src = MAHIMA_SOURCES.find(s => s.id === NIYAM_VERSES[(dayOfNiyam * 2 + (hour >= 20 ? 1 : 0)) % NIYAM_VERSES.length])!;
  const target = n.target.toLocaleString("en-IN");
  const title = hour >= 20
    ? (hi ? `⏰ दिन ${dayOfNiyam}/${n.days}: ${target} का नियम अभी अधूरा है` : `⏰ Day ${dayOfNiyam}/${n.days}: your ${target} niyam isn't done yet`)
    : (hi ? `🔔 दिन ${dayOfNiyam}/${n.days}: शाम हो गई, नियम पूरा करें` : `🔔 Day ${dayOfNiyam}/${n.days}: evening is here — finish your niyam`);
  const lead = hi ? "समय व्यर्थ न करें, अभी जप शुरू करें।" : "Don't waste this time — start chanting now.";
  const body = [lead, src.text, "— " + (hi ? src.source : src.sourceEn), (hi ? src.meaning : src.meaningEn) || ""].filter(Boolean).join("\n");
  return {title, body};
}

/** Evening niyam reminder slots for the next `days` days within the niyam; today's are skipped once the target is met. */
export function upcomingNiyamSlots(n: Niyam, now: Date, metToday: boolean, days: number): {at: Date; day: number; hour: number; id: string}[] {
  const out: {at: Date; day: number; hour: number; id: string}[] = [];
  const todayKey = dayKey(now);
  for (let d = 0; d < days; d++) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
    const key = dayKey(date);
    const dayOfNiyam = daysBetween(n.start, key) + 1;
    if (dayOfNiyam < 1 || dayOfNiyam > n.days) continue;
    if (key === todayKey && metToday) continue;
    for (const h of NIYAM_REMINDER_HOURS) {
      const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, 0, 0);
      if (at.getTime() > now.getTime() + 30_000) out.push({at, day: dayOfNiyam, hour: h, id: `niyam-${key}-${h}`});
    }
  }
  return out;
}
