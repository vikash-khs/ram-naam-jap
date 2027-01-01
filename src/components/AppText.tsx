import React from "react";
import {StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps} from "react-native";

/**
 * App-wide typeface: Mukta, a warm humanist face drawn for Devanagari and Latin together, so Hindi and English
 * share one look. Headings and big numbers use the Rozha One display serif (see ui/theme DISPLAY).
 * Android does not synthesise bold for custom fonts, so each weight maps to its own font file.
 */
export const FONT_FILES = {
  Mukta_400Regular: "Mukta_400Regular",
  Mukta_500Medium: "Mukta_500Medium",
  Mukta_600SemiBold: "Mukta_600SemiBold",
  Mukta_700Bold: "Mukta_700Bold"
} as const;

/** Style weights map to Mukta files: 800+ Bold, 600–700 SemiBold, 500 Medium, everything else Regular. */
export function familyFor(weight: unknown): string {
  const w = weight === "bold" ? 700 : weight === "normal" || weight == null ? 400 : Number(weight) || 400;
  if (w >= 800) return FONT_FILES.Mukta_700Bold;
  if (w >= 600) return FONT_FILES.Mukta_600SemiBold;
  if (w >= 500) return FONT_FILES.Mukta_500Medium;
  return FONT_FILES.Mukta_400Regular;
}

/** Styles that set their own fontFamily (e.g. the scripture serif) are left untouched. */
function withFont(style: TextProps["style"]) {
  const flat = StyleSheet.flatten(style) || {};
  // A style with its own face (display serif, scripture serif) keeps it; the weight is reset so Android doesn't fake bold.
  if (flat.fontFamily) return flat.fontWeight && flat.fontWeight !== "normal" ? [style, {fontWeight: "normal" as const}] : style;
  return [style, {fontFamily: familyFor(flat.fontWeight), fontWeight: "normal" as const}];
}

const DEVANAGARI = /[\u0900-\u097F]/;
/** True when any plain-text child contains Hindi (Devanagari) letters. */
export function hasDevanagari(children: React.ReactNode): boolean {
  if (typeof children === "string") return DEVANAGARI.test(children);
  if (Array.isArray(children)) return children.some(hasDevanagari);
  return false;
}

/** Letter-spacing pulls apart joined Hindi letters (conjuncts and vowel signs), so it is dropped for Hindi text. */
/** Larger system text is honoured up to 30% so cards, rings and buttons keep their shape. */
export const MAX_FONT_SCALE = 1.3;

export const Text = React.forwardRef<RNText, TextProps>(function Text({style, children, maxFontSizeMultiplier = MAX_FONT_SCALE, ...rest}, ref) {
  const styled = withFont(style);
  return <RNText ref={ref} maxFontSizeMultiplier={maxFontSizeMultiplier} {...rest} style={hasDevanagari(children) ? [styled, {letterSpacing: 0}] : styled}>{children}</RNText>;
});

export const TextInput = React.forwardRef<RNTextInput, TextInputProps>(function TextInput({style, ...rest}, ref) {
  return <RNTextInput ref={ref} maxFontSizeMultiplier={MAX_FONT_SCALE} {...rest} style={withFont(style)} />;
});
