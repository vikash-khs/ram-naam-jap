export type NaamId =
  | "ram" | "sitaram" | "radha" | "krishna" | "radhakrishna" | "mahamantra"
  | "shiv" | "hanuman" | "ganesh" | "durga" | "narayan" | "custom";

export type NaamInfo = {
  id: NaamId;
  /** Short glyph(s) shown in the small brand mark. */
  mark: string;
  /** Text shown inside the big mala circle. */
  center: string;
  /** Name used in sentences, e.g. "राम नाम". */
  title: string;
  /** Small devotional tag shown on the home screen. */
  tag: string;
  /** English label for the picker. */
  english: string;
};

export const CUSTOM_MAX = 16;
export const DEFAULT_NAAM: NaamId = "ram";

export const NAAMS: NaamInfo[] = [
  {id: "ram", mark: "राम", center: "राम", title: "राम नाम", tag: "श्री राम जय राम", english: "Ram"},
  {id: "sitaram", mark: "सीता", center: "सीताराम", title: "सीताराम नाम", tag: "सीताराम सीताराम", english: "Sita-Ram"},
  {id: "radha", mark: "राधे", center: "राधा", title: "राधा नाम", tag: "जय श्री राधे", english: "Radha"},
  {id: "krishna", mark: "कृष्ण", center: "कृष्ण", title: "कृष्ण नाम", tag: "हरे कृष्ण", english: "Krishna"},
  {id: "radhakrishna", mark: "राधे", center: "राधे कृष्ण", title: "राधे कृष्ण नाम", tag: "राधे राधे कृष्ण", english: "Radhe Krishna"},
  {id: "mahamantra", mark: "हरे", center: "हरे राम\nहरे कृष्ण", title: "हरे कृष्ण महामंत्र", tag: "हरे कृष्ण महामंत्र", english: "Hare Krishna Maha Mantra"},
  {id: "shiv", mark: "शिव", center: "साम्ब\nसदाशिव", title: "साम्ब सदाशिव", tag: "साम्ब सदाशिव साम्ब सदाशिव", english: "Sambh Sadashiv"},
  {id: "hanuman", mark: "हनु", center: "हनुमान", title: "हनुमान नाम", tag: "जय बजरंग बली", english: "Hanuman"},
  {id: "ganesh", mark: "गणेश", center: "गणेश", title: "गणेश नाम", tag: "गणपति बप्पा मोरया", english: "Ganesh"},
  {id: "durga", mark: "दुर्गा", center: "दुर्गा", title: "दुर्गा नाम", tag: "जय माता दी", english: "Durga"},
  {id: "narayan", mark: "ॐ", center: "नारायण", title: "नारायण नाम", tag: "ॐ नमो नारायणाय", english: "Narayan"},
  {id: "custom", mark: "✦", center: "", title: "", tag: "मेरा नाम", english: "My own name"}
];

const IDS = new Set<string>(NAAMS.map(n => n.id));

export const isNaamId = (v: unknown): v is NaamId => typeof v === "string" && IDS.has(v);

export function cleanCustomNaam(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, CUSTOM_MAX) : "";
}

/** Resolve a selection to display info. A custom name with no text falls back to Ram. */
export function naamInfo(id: unknown, custom: unknown): NaamInfo {
  const safeId: NaamId = isNaamId(id) ? id : DEFAULT_NAAM;
  const base = NAAMS.find(n => n.id === safeId)!;
  if (safeId !== "custom") return base;
  const text = cleanCustomNaam(custom);
  if (!text) return NAAMS.find(n => n.id === DEFAULT_NAAM)!;
  return {...base, mark: Array.from(text).slice(0, 3).join(""), center: text, title: text + " नाम"};
}

/** Font size that keeps the centre text inside the mala circle. */
export function centerFontSize(center: string): number {
  const longest = Math.max(...center.split("\n").map(l => Array.from(l).length), 1);
  return longest <= 3 ? 51 : longest <= 5 ? 40 : longest <= 8 ? 30 : 22;
}

export function normalizeNaamTotals(v: unknown): Record<string, number> {
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(v as Record<string, unknown>)) {
    if (isNaamId(k) && typeof n === "number" && Number.isFinite(n) && n > 0) out[k] = Math.floor(n);
  }
  return out;
}

/** Merge per-name totals from two devices: take the larger value for each name. */
export function mergeNaamTotals(a: Record<string, number> = {}, b: Record<string, number> = {}) {
  const out: Record<string, number> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) out[k] = Math.max(a[k] || 0, b[k] || 0);
  return out;
}

export const bumpNaam = (totals: Record<string, number>, id: string, delta: number) => {
  const next = Math.max(0, (totals[id] || 0) + delta);
  const copy = {...totals};
  if (next > 0) copy[id] = next; else delete copy[id];
  return copy;
};
