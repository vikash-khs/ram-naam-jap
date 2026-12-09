/** How strongly each jap is felt. "off" also silences success vibrations. */
export type HapticStrength = "off" | "light" | "medium" | "strong";
export const HAPTIC_STRENGTHS: HapticStrength[] = ["off", "light", "medium", "strong"];

/** Older versions had only an on/off vibration switch; "on" maps to the light tap it always used. */
export function normalizeHapticStrength(value: unknown, legacyVibration: unknown): HapticStrength {
  if (value === "off" || value === "light" || value === "medium" || value === "strong") return value;
  return legacyVibration === false ? "off" : "light";
}

export const hapticLabel = (h: HapticStrength, language: "hi" | "en") =>
  language === "en" ? {off: "Off", light: "Light", medium: "Medium", strong: "Strong"}[h] : {off: "बंद", light: "हल्का", medium: "मध्यम", strong: "तेज़"}[h];

/**
 * Highest milestone in `crossed` that has not been celebrated yet, or null.
 * Two taps landing in the same frame both see the old total; this keeps the celebration to one.
 */
export function freshMilestone(crossed: number[], lastCelebrated: number): number | null {
  const top = crossed.length ? crossed[crossed.length - 1] : 0;
  return top > lastCelebrated ? top : null;
}
