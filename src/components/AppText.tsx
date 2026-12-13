import React from "react";
import {StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps} from "react-native";

/**
 * App-wide typeface: Google Sans (the family Google Fit and other Google apps use).
 * It covers both Latin and Devanagari, so Hindi and English share one look.
 * Android does not synthesise bold for custom fonts, so each weight maps to its own font file.
 */
export const FONT_FILES = {
  GoogleSans_400Regular: "GoogleSans_400Regular",
  GoogleSans_500Medium: "GoogleSans_500Medium"
} as const;

/**
 * Google Fit sets almost everything in Google Sans Regular, with Medium only for emphasis, which gives its light,
 * airy look. So heavier weights asked for by a style (600–900, "bold") are drawn in Medium, everything else in Regular.
 */
export function familyFor(weight: unknown): string {
  const w = weight === "bold" ? 700 : weight === "normal" || weight == null ? 400 : Number(weight) || 400;
  return w >= 600 ? FONT_FILES.GoogleSans_500Medium : FONT_FILES.GoogleSans_400Regular;
}

/** Styles that set their own fontFamily (e.g. the scripture serif) are left untouched. */
function withFont(style: TextProps["style"]) {
  const flat = StyleSheet.flatten(style) || {};
  if (flat.fontFamily) return style;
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
