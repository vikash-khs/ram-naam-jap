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
  hero: [string, string, string];
  heroDark: [string, string, string];
  /** Main and secondary text on the card. */
  ink: string;
  soft: string;
  line: string;
  /** The tap circle in the middle of the mala. */
  disc: string;
  discBorder: string;
  center: string;
  /** Light-mode page background tint (undefined keeps the normal background). */
  bgLight?: string;
};

const DEFAULT_THEME: NaamTheme = {
  key: "default",
  hero: ["#24214D", "#3E3567", "#815044"],
  heroDark: ["#182341", "#262957", "#53345E"],
  ink: "#FFF8ED", soft: "rgba(255,248,237,0.68)", line: "rgba(255,248,237,0.22)",
  disc: "rgba(13,20,48,0.72)", discBorder: "rgba(246,200,121,0.42)", center: "#F8CE86"
};
/** Bhagwa (saffron) for Ram Naam. */
const BHAGWA: NaamTheme = {
  key: "bhagwa",
  hero: ["#8E2A03", "#C2440A", "#E66A1C"],
  heroDark: ["#4A1803", "#7A2A06", "#A8420F"],
  ink: "#FFF6EA", soft: "rgba(255,244,230,0.80)", line: "rgba(255,240,220,0.30)",
  disc: "rgba(90,24,0,0.55)", discBorder: "rgba(255,214,150,0.55)", center: "#FFE2B0",
  bgLight: "#FBEFE6"
};
/** Pitambar yellow, as worn by Premanand Ji Maharaj, for Radha naam. */
const PITAMBAR: NaamTheme = {
  key: "pitambar",
  hero: ["#F9D84A", "#F3BC0C", "#E39A00"],
  heroDark: ["#E9C22A", "#DDA406", "#C98A00"],
  ink: "#3B2300", soft: "rgba(59,35,0,0.74)", line: "rgba(59,35,0,0.20)",
  disc: "rgba(255,248,220,0.66)", discBorder: "rgba(140,90,0,0.45)", center: "#8A3B00",
  bgLight: "#FBF5E1"
};

export function naamTheme(id: unknown): NaamTheme {
  if (id === "ram" || id === "sitaram") return BHAGWA;
  if (id === "radha" || id === "radhakrishna") return PITAMBAR;
  return DEFAULT_THEME;
}

/** Name without the trailing "नाम" / "Naam", for compact chips. */
export const shortNaam = (id: unknown, language: "hi" | "en") => naamInfo(id, "", language).title.replace(/ (नाम|Naam)$/, "");
