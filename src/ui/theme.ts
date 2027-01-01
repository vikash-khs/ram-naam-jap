import {createContext, useContext} from "react";

/**
 * Design tokens. Colours come from two palettes (light and night); the chosen name can tint the light page
 * background (see core/naams.ts naamTheme). Spacing, radius and type sizes are the scale the screens use.
 */
export type Palette = {
  bg: string; surface: string; surface2: string; ink: string; muted: string; line: string;
  gold: string; accent: string; soft: string; heroText: string; nav: string;
};

/** Accent used on dark/saffron surfaces (brand mark, celebration numbers). */
export const GOLD = "#FFE3A8";

/* "Saffron temple": warm ivory pages, saffron as the primary accent (kept under its old name `gold`), deep maroon ink.
   Night is a dark temple brown with the same saffron, lifted for contrast. */
export const light: Palette = {
  bg: "#FBF4EA", surface: "#FFFCF7", surface2: "#F6EADB", ink: "#3A1A0D", muted: "#7A5844",
  line: "#EEDCC6", gold: "#D9560B", accent: "#9E1B1B", soft: "#FCE7D2", heroText: "#FFF8EE", nav: "#FFFCF7"
};

export const night: Palette = {
  bg: "#140C08", surface: "#21150E", surface2: "#2D1D13", ink: "#F7E8D6", muted: "#C0A48D",
  line: "#3B291D", gold: "#FF9B45", accent: "#F2C14E", soft: "#3A2415", heroText: "#FFF8EE", nav: "#1B110B"
};

/** Data colours: jap in saffron, dhyan in peacock teal, a goal met in leaf green. */
export const DATA = {
  jap: "#D9560B", japDark: "#FF9B45",
  dhyan: "#0F7C72", dhyanDark: "#3CC8B4",
  met: "#2F8F46", metDark: "#6FD08C"
} as const;

/** Display face for headings and big numbers (Rozha One, a high-contrast Devanagari and Latin serif). */
export const DISPLAY = "RozhaOne";

/** Colours for the current settings: night or light, high contrast, and the chosen name's light-mode page tint. */
export function paletteFor(opts: {dark: boolean; highContrast: boolean; tintBg?: string}): Palette {
  const base = opts.dark ? night : light;
  const c0 = opts.highContrast ? {...base, muted: opts.dark ? "#DADCE0" : "#3C4043"} : base;
  // The page stays one warm tone; the chosen name's colour appears on the mala card instead.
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
