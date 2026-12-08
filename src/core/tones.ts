/** Alarm / completion tones bundled with the app (files live in assets/sounds). */
export type ToneId = "temple_bell" | "singing_bowl" | "shankh" | "wind_chimes" | "gong" | "soft_chime";
/** "default" = the phone's own notification sound, "vibrate" = vibration only. */
export type MeditationTone = ToneId | "default" | "vibrate";
export type MalaTone = ToneId | "off";

export const TONES: {id: ToneId; hi: string; en: string}[] = [
  {id: "temple_bell", hi: "मंदिर की घंटी", en: "Temple bell"},
  {id: "singing_bowl", hi: "ध्यान कटोरा", en: "Singing bowl"},
  {id: "shankh", hi: "शंख", en: "Shankh (conch)"},
  {id: "wind_chimes", hi: "पवन घंटियाँ", en: "Wind chimes"},
  {id: "gong", hi: "गोंग", en: "Gong"},
  {id: "soft_chime", hi: "मधुर स्वर", en: "Soft chime"}
];

const TONE_IDS = new Set<string>(TONES.map(t => t.id));
export const isToneId = (v: unknown): v is ToneId => typeof v === "string" && TONE_IDS.has(v);

export function normalizeMeditationTone(v: unknown, legacySoundOn: unknown): MeditationTone {
  if (isToneId(v) || v === "default" || v === "vibrate") return v;
  // Older versions only had an on/off switch for the completion sound.
  return legacySoundOn === false ? "vibrate" : "temple_bell";
}
export const normalizeMalaTone = (v: unknown): MalaTone => (isToneId(v) ? v : "off");

/** Android notification channel for a tone. Channel sound is fixed once created, so each tone gets its own channel. */
export function toneChannelId(tone: MeditationTone): string {
  if (tone === "default") return "meditation-sound";
  if (tone === "vibrate") return "meditation-silent";
  return "med-tone-" + tone;
}
/** Sound value for a notification's content. */
export function toneNotificationSound(tone: MeditationTone): string | false {
  if (tone === "vibrate") return false;
  if (tone === "default") return "default";
  return tone + ".wav";
}
export function toneLabel(tone: MeditationTone | MalaTone, language: "hi" | "en"): string {
  if (tone === "default") return language === "en" ? "Phone default" : "फ़ोन की ध्वनि";
  if (tone === "vibrate") return language === "en" ? "Vibrate only" : "केवल कंपन";
  if (tone === "off") return language === "en" ? "Off" : "बंद";
  const t = TONES.find(x => x.id === tone);
  return t ? (language === "en" ? t.en : t.hi) : tone;
}
