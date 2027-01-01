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
  /** English (romanised) versions used when the app language is English. */
  en: {mark: string; center: string; title: string; tag: string};
};

export const CUSTOM_MAX = 16;
export const DEFAULT_NAAM: NaamId = "ram";

export const NAAMS: NaamInfo[] = [
  {id: "ram", mark: "राम", center: "राम", title: "राम नाम", tag: "श्री राम जय राम", english: "Ram", en: {mark: "Ram", center: "Ram", title: "Ram Naam", tag: "Shri Ram Jai Ram"}},
  {id: "sitaram", mark: "सीता", center: "सीताराम", title: "सीताराम नाम", tag: "सीताराम सीताराम", english: "Sita-Ram", en: {mark: "Sita", center: "Sita Ram", title: "Sita Ram Naam", tag: "Sita Ram Sita Ram"}},
  {id: "radha", mark: "राधे", center: "राधा", title: "राधा नाम", tag: "जय श्री राधे", english: "Radha", en: {mark: "Radhe", center: "Radha", title: "Radha Naam", tag: "Jai Shri Radhe"}},
  {id: "krishna", mark: "कृष्ण", center: "कृष्ण", title: "कृष्ण नाम", tag: "हरे कृष्ण", english: "Krishna", en: {mark: "Krishna", center: "Krishna", title: "Krishna Naam", tag: "Hare Krishna"}},
  {id: "radhakrishna", mark: "राधे", center: "राधे कृष्ण", title: "राधे कृष्ण नाम", tag: "राधे राधे कृष्ण", english: "Radhe Krishna", en: {mark: "Radhe", center: "Radhe\nKrishna", title: "Radhe Krishna Naam", tag: "Radhe Radhe Krishna"}},
  {id: "mahamantra", mark: "हरे", center: "हरे राम\nहरे कृष्ण", title: "हरे कृष्ण महामंत्र", tag: "हरे कृष्ण महामंत्र", english: "Hare Krishna Maha Mantra", en: {mark: "Hare", center: "Hare Rama\nHare Krishna", title: "Hare Krishna Maha Mantra", tag: "Hare Krishna Maha Mantra"}},
  {id: "shiv", mark: "शिव", center: "साम्ब\nसदाशिव", title: "साम्ब सदाशिव", tag: "साम्ब सदाशिव साम्ब सदाशिव", english: "Sambh Sadashiv", en: {mark: "Shiv", center: "Sambh\nSadashiv", title: "Sambh Sadashiv", tag: "Sambh Sadashiv Sambh Sadashiv"}},
  {id: "hanuman", mark: "हनु", center: "हनुमान", title: "हनुमान नाम", tag: "जय बजरंग बली", english: "Hanuman", en: {mark: "Hanu", center: "Hanuman", title: "Hanuman Naam", tag: "Jai Bajrang Bali"}},
  {id: "ganesh", mark: "गणेश", center: "गणेश", title: "गणेश नाम", tag: "गणपति बप्पा मोरया", english: "Ganesh", en: {mark: "Ganesh", center: "Ganesh", title: "Ganesh Naam", tag: "Ganpati Bappa Morya"}},
  {id: "durga", mark: "दुर्गा", center: "दुर्गा", title: "दुर्गा नाम", tag: "जय माता दी", english: "Durga", en: {mark: "Durga", center: "Durga", title: "Durga Naam", tag: "Jai Mata Di"}},
  {id: "narayan", mark: "ॐ", center: "नारायण", title: "नारायण नाम", tag: "ॐ नमो नारायणाय", english: "Narayan", en: {mark: "Om", center: "Narayan", title: "Narayan Naam", tag: "Om Namo Narayanaya"}},
  {id: "custom", mark: "✦", center: "", title: "", tag: "मेरा नाम", english: "My own name", en: {mark: "✦", center: "", title: "", tag: "My own name"}}
];

const IDS = new Set<string>(NAAMS.map(n => n.id));

export const isNaamId = (v: unknown): v is NaamId => typeof v === "string" && IDS.has(v);

export function cleanCustomNaam(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, CUSTOM_MAX) : "";
}

/**
 * Resolve a selection to display info in the chosen language.
 * A custom name with no text falls back to Ram. A custom name is shown exactly as typed in both languages.
 */
export function naamInfo(id: unknown, custom: unknown, language: "hi" | "en" = "hi"): NaamInfo {
  const safeId: NaamId = isNaamId(id) ? id : DEFAULT_NAAM;
  const base = NAAMS.find(n => n.id === safeId)!;
  // In English the titles change, but the name inside the mala stays in Devanagari: it is the mantra itself.
  const localize = (n: NaamInfo): NaamInfo => (language === "en" ? {...n, ...n.en, center: n.center, mark: n.mark} : n);
  if (safeId !== "custom") return localize(base);
  const text = cleanCustomNaam(custom);
  if (!text) return localize(NAAMS.find(n => n.id === DEFAULT_NAAM)!);
  const mark = Array.from(text).slice(0, 3).join("");
  return {...base, mark, center: text, title: text + (language === "en" ? " Naam" : " नाम"), tag: language === "en" ? base.en.tag : base.tag};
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

/** Colours for the main jap card, chosen by the name being chanted. */
export type NaamTheme = {
  key: "default" | "bhagwa" | "pitambar";
  /** Card background of the mala hero (flat, Material-style surface). */
  hero: [string, string, string];
  heroDark: [string, string, string];
  /** Main and secondary text on the card, and its dividers. */
  ink: string;
  soft: string;
  /** Text on the tap disc, which is light on the saffron card. */
  discInk: string;
  discSoft: string;
  line: string;
  /** The tap circle in the middle of the mala. */
  disc: string;
  discBorder: string;
  center: string;
  /** The chosen name's colour: active beads, progress and highlights. */
  accent: string;
  /** Beads not yet chanted in the current mala. */
  beadOff: string;
  /** Kept for compatibility; the page background no longer changes with the name. */
  bgLight?: string;
};

type Accent = {key: NaamTheme["key"]; accent: string; accentDark: string; deep: string; hero: [string, string, string]};
const ACCENTS: Record<NaamTheme["key"], Accent> = {
  // Temple saffron for every name without its own colour.
  default: {key: "default", accent: "#D9560B", accentDark: "#FF9B45", deep: "#9A2E08", hero: ["#EE8A2E", "#D9560B", "#9A2E08"]},
  // Bhagwa (saffron) for Ram Naam.
  bhagwa: {key: "bhagwa", accent: "#E8710A", accentDark: "#FFA552", deep: "#A8320A", hero: ["#F59A3C", "#E0600F", "#A8320A"]},
  // Pitambar yellow, as worn by Premanand Ji Maharaj, for Radha naam.
  pitambar: {key: "pitambar", accent: "#E39A12", accentDark: "#FDD663", deep: "#8A5400", hero: ["#E9A82A", "#C9820C", "#8A5400"]}
};

/** Theme for the mala card: a saffron (or pitambar) card with cream text; at night a dark temple-brown card. */
export function naamTheme(id: unknown, dark = false): NaamTheme {
  const a = id === "ram" || id === "sitaram" ? ACCENTS.bhagwa : id === "radha" || id === "radhakrishna" ? ACCENTS.pitambar : ACCENTS.default;
  const night: [string, string, string] = ["#3A1E0F", "#27140A", "#1A0D07"];
  return dark
    ? {key: a.key, hero: night, heroDark: night, ink: "#FBE9D4", soft: "#C9A98C", line: "rgba(255,200,150,0.18)",
       disc: "#2E1A0E", discBorder: a.accentDark, discInk: "#FBE9D4", discSoft: "#C9A98C", center: a.accentDark, accent: a.accentDark, beadOff: "rgba(255,210,170,0.2)"}
    : {key: a.key, hero: a.hero, heroDark: night, ink: "#FFF8EE", soft: "rgba(255,244,228,0.85)", line: "rgba(255,236,210,0.34)",
       disc: "#FFF6E9", discBorder: "#FFD9A0", discInk: "#3A1A0D", discSoft: "#7A5844", center: a.deep, accent: "#FFF1D2", beadOff: "rgba(110,30,0,0.30)"};
}

/** Name without the trailing "नाम" / "Naam", for compact chips. */
export const shortNaam = (id: unknown, language: "hi" | "en") => naamInfo(id, "", language).title.replace(/ (नाम|Naam)$/, "");
