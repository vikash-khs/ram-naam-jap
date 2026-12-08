import React from "react";
import {StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps} from "react-native";

/**
 * App-wide typeface: Google Sans (the family Google Fit and other Google apps use).
 * It covers both Latin and Devanagari, so Hindi and English share one look.
 * Android does not synthesise bold for custom fonts, so each weight maps to its own font file.
 */
export const FONT_FILES = {
  GoogleSans_400Regular: "GoogleSans_400Regular",
  GoogleSans_500Medium: "GoogleSans_500Medium",
  GoogleSans_600SemiBold: "GoogleSans_600SemiBold",
  GoogleSans_700Bold: "GoogleSans_700Bold"
} as const;

export function familyFor(weight: unknown): string {
  const w = weight === "bold" ? 700 : weight === "normal" || weight == null ? 400 : Number(weight) || 400;
  if (w >= 700) return FONT_FILES.GoogleSans_700Bold;
  if (w >= 600) return FONT_FILES.GoogleSans_600SemiBold;
  if (w >= 500) return FONT_FILES.GoogleSans_500Medium;
  return FONT_FILES.GoogleSans_400Regular;
}

/** Styles that set their own fontFamily (e.g. the scripture serif) are left untouched. */
function withFont(style: TextProps["style"]) {
  const flat = StyleSheet.flatten(style) || {};
  if (flat.fontFamily) return style;
  return [style, {fontFamily: familyFor(flat.fontWeight), fontWeight: "normal" as const}];
}

export const Text = React.forwardRef<RNText, TextProps>(function Text({style, ...rest}, ref) {
  return <RNText ref={ref} {...rest} style={withFont(style)} />;
});

export const TextInput = React.forwardRef<RNTextInput, TextInputProps>(function TextInput({style, ...rest}, ref) {
  return <RNTextInput ref={ref} {...rest} style={withFont(style)} />;
});
