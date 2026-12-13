import {createContext, useContext} from "react";

/**
 * Design tokens. Colours come from two palettes (light and night); the chosen name can tint the light page
 * background (see core/naams.ts naamTheme). Spacing, radius and type sizes are the scale the screens use.
 */
export type Palette = {
  bg: string; surface: string; surface2: string; ink: string; muted: string; line: string;
  gold: string; accent: string; soft: string; heroText: string; nav: string;
};

/** Accent used on dark/blue surfaces (brand mark, celebration numbers). */
export const GOLD = "#FFFFFF";

/* Material 3 / Google Fit-style palettes. `gold` is the primary accent (kept under its old name to avoid churn). */
export const light: Palette = {
  bg: "#F6F8FC", surface: "#FFFFFF", surface2: "#F1F3F4", ink: "#1F1F1F", muted: "#5F6368",
  line: "#E8EAED", gold: "#1A73E8", accent: "#E8710A", soft: "#E8F0FE", heroText: "#FFFFFF", nav: "#FFFFFF"
};

export const night: Palette = {
  bg: "#202124", surface: "#2A2B2F", surface2: "#35363A", ink: "#E8EAED", muted: "#9AA0A6",
  line: "#3C4043", gold: "#8AB4F8", accent: "#FCAD70", soft: "#2E3A4E", heroText: "#FFFFFF", nav: "#2A2B2F"
};

/** Data colours, as in Google Fit: jap (blue) and dhyan (teal); a goal met shows green (light) or a teal check (dark, as Fit does). */
export const DATA = {
  jap: "#1A73E8", japDark: "#6E9CF7",
  dhyan: "#12A4AF", dhyanDark: "#00D9B1",
  met: "#1E8E3E", metDark: "#00D9B1"
} as const;

/** Colours for the current settings: night or light, high contrast, and the chosen name's light-mode page tint. */
export function paletteFor(opts: {dark: boolean; highContrast: boolean; tintBg?: string}): Palette {
  const base = opts.dark ? night : light;
  const c0 = opts.highContrast ? {...base, muted: opts.dark ? "#DADCE0" : "#3C4043"} : base;
  // The page stays neutral (Google Fit style); the chosen name's colour appears as an accent on the mala card instead.
  void opts.tintBg;
  return c0;
}

export const space = {xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32} as const;
export const radius = {sm: 12, md: 16, lg: 20, xl: 28, pill: 999} as const;
export const type = {caption: 11, small: 12, body: 14, title: 18, heading: 22, display: 42} as const;
/** Smallest comfortable touch target (Android guidance is 48dp; 40 is used only for icon buttons with hitSlop). */
export const TOUCH = 48;

export type Theme = {c: Palette; dark: boolean};
export const ThemeContext = createContext<Theme>({c: light, dark: false});
export const useTheme = () => useContext(ThemeContext);
