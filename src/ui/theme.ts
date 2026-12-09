import {createContext, useContext} from "react";

/**
 * Design tokens. Colours come from two palettes (light and night); the chosen name can tint the light page
 * background (see core/naams.ts naamTheme). Spacing, radius and type sizes are the scale the screens use.
 */
export type Palette = {
  bg: string; surface: string; surface2: string; ink: string; muted: string; line: string;
  gold: string; accent: string; soft: string; heroText: string; nav: string;
};

export const GOLD = "#F6C879";

export const light: Palette = {
  bg: "#F4F0E9", surface: "#FFFFFF", surface2: "#F8F3EC", ink: "#201B42", muted: "#817D8A",
  line: "#E8E0D5", gold: "#D69C42", accent: "#D96E28", soft: "#F7EBDD", heroText: "#FFF8ED", nav: "#FFFCF7"
};

export const night: Palette = {
  bg: "#090F20", surface: "#121B31", surface2: "#17233D", ink: "#F8F2E8", muted: "#9BA8C0",
  line: "#273652", gold: "#F6C879", accent: "#F28A43", soft: "#29334D", heroText: "#FFF8ED", nav: "#10192B"
};

/** Colours for the current settings: night or light, high contrast, and the chosen name's light-mode page tint. */
export function paletteFor(opts: {dark: boolean; highContrast: boolean; tintBg?: string}): Palette {
  const base = opts.dark ? night : light;
  const c0 = opts.highContrast ? {...base, muted: opts.dark ? "#D6DFEE" : "#514B58"} : base;
  return !opts.dark && !opts.highContrast && opts.tintBg ? {...c0, bg: opts.tintBg} : c0;
}

export const space = {xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32} as const;
export const radius = {sm: 12, md: 16, lg: 20, xl: 28, pill: 999} as const;
export const type = {caption: 11, small: 12, body: 14, title: 18, heading: 22, display: 42} as const;
/** Smallest comfortable touch target (Android guidance is 48dp; 40 is used only for icon buttons with hitSlop). */
export const TOUCH = 48;

export type Theme = {c: Palette; dark: boolean};
export const ThemeContext = createContext<Theme>({c: light, dark: false});
export const useTheme = () => useContext(ThemeContext);
