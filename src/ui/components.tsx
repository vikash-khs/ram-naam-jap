import React from "react";
import {Pressable, View} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {Text} from "../components/AppText";
import {en} from "../core/calculations";
import {s} from "./styles";
import {useTheme} from "./theme";

/** Shared building blocks. Each reads the current palette from ThemeContext, so screens don't pass colours around. */

export function Card({children, style}: {children: React.ReactNode; style?: any}) {
  const {c} = useTheme();
  return <View style={[s.card, {backgroundColor: c.surface, borderColor: c.line}, style]}>{children}</View>;
}

export function SectionTitle({title, sub}: {title: string; sub?: string}) {
  const {c} = useTheme();
  return <View style={{marginBottom: 14}}>
    <Text style={[s.sectionTitle, {color: c.ink}]}>{title}</Text>
    {!!sub && <Text style={[s.sectionSub, {color: c.muted}]}>{sub}</Text>}
  </View>;
}

export function Button({label, onPress, small = false, quiet = false}: {label: string; onPress: () => void; small?: boolean; quiet?: boolean}) {
  const {c} = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({pressed}) => [s.button, {backgroundColor: c.gold}, small && s.buttonSmall, quiet && {backgroundColor: c.soft}, pressed && s.pressed]}>
    <Text style={[s.buttonText, {color: quiet ? c.ink : "#FFFFFF"}, small && {fontSize: 13}]}>{label}</Text>
  </Pressable>;
}

/** Visual on/off switch used at the end of setting rows (the whole row is the tap target). */
export function Toggle({on}: {on: boolean}) {
  const {c, dark} = useTheme();
  return <View importantForAccessibility="no-hide-descendants" style={{width: 44, height: 26, borderRadius: 13, padding: 3, backgroundColor: on ? c.gold : (dark ? "#5F6368" : "#C4C7C5"), justifyContent: "center"}}>
    <View style={{width: 20, height: 20, borderRadius: 10, backgroundColor: "#FFFFFF", alignSelf: on ? "flex-end" : "flex-start", shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 2, shadowOffset: {width: 0, height: 1}, elevation: 2}}/>
  </View>;
}

/** Title bar for full-screen views, with a close button. */
export function ModalHeader({title, closeLabel, onClose}: {title: string; closeLabel: string; onClose: () => void}) {
  const {c} = useTheme();
  return <View style={[s.modalHeader, {borderColor: c.line}]}>
    <Text accessibilityRole="header" style={[s.sectionTitle, {color: c.ink, flex: 1}]}>{title}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} hitSlop={10} style={({pressed}) => [s.sessionBtn, {borderColor: c.line}, pressed && s.pressed]}><Ionicons name="close" size={20} color={c.ink}/></Pressable>
  </View>;
}

export function Chip({label, active, onPress}: {label: string; active?: boolean; onPress: () => void}) {
  const {c, dark} = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected: !!active}} onPress={onPress} style={({pressed}) => [s.chip, {backgroundColor: active ? c.soft : "transparent", borderColor: active ? c.soft : c.line}, pressed && s.pressed]}>
    <Text style={{color: active ? (dark ? "#D2E3FC" : "#0B57D0") : c.ink, fontSize: 13, fontWeight: "700"}}>{label}</Text>
  </Pressable>;
}

/** Progress ring: 36 dots on a thin track. Everything is centred on one box with no border, so dots and track line up on every phone. */
const RING = 140, RING_R = 60, DOT = 7;
export function ActivityRing({label, value, goal, color, unit}: {label: string; value: number; goal: number; color: string; unit: string}) {
  const {c} = useTheme();
  const progress = Math.min(1, value / Math.max(1, goal));
  const lit = Math.round(progress * 36);
  return <View accessible accessibilityLabel={label + ": " + Math.round(progress * 100) + "%, " + en(value) + " " + unit} style={{width: RING, height: RING, alignItems: "center", justifyContent: "center"}}>
    <View style={{position: "absolute", left: RING / 2 - RING_R, top: RING / 2 - RING_R, width: RING_R * 2, height: RING_R * 2, borderRadius: RING_R, borderWidth: 1.5, borderColor: c.line}}/>
    {Array.from({length: 36}, (_, i) => {
      const angle = (i / 36) * Math.PI * 2 - Math.PI / 2, x = RING / 2 + Math.cos(angle) * RING_R, y = RING / 2 + Math.sin(angle) * RING_R;
      return <View key={i} style={{position: "absolute", left: x - DOT / 2, top: y - DOT / 2, width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: i < lit ? color : c.line}}/>;
    })}
    <View style={{width: RING_R * 2 - 26, alignItems: "center"}}>
      <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={[s.activityPct, {color: c.ink}]}>{Math.min(100, Math.round(progress * 100))}%</Text>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[s.activityLabel, {color: c.muted}]}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={[s.activityValue, {color: c.ink}]}>{en(value)} {unit}</Text>
    </View>
  </View>;
}
