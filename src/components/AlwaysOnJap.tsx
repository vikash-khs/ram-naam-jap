import React, {useEffect, useRef, useState} from "react";
import {BackHandler, DeviceEventEmitter, Pressable, StyleSheet, Text, View} from "react-native";
import {StatusBar} from "expo-status-bar";
import {activateKeepAwakeAsync, deactivateKeepAwake} from "expo-keep-awake";
import * as Brightness from "expo-brightness";
import * as Haptics from "expo-haptics";
import {en} from "../core/calculations";

type Props = {
  bead: number;
  malaSize: number;
  todayJap: number;
  malasToday: number;
  goalJap: number;
  vibration?: boolean;
  hapticStyle?: "light" | "medium" | "strong";
  naamLabel?: string;
  language?: "hi" | "en";
  onTap: () => void;
  onClose: () => void;
};

const TAG = "always-on-jap";
const DEEP_DIM_MS = 10_000;          // after 10s idle, fade to an even dimmer look
const AUTO_EXIT_MS = 30 * 60_000;    // after 30 min idle, leave AOD mode to save battery
const DAYS = ["रवि", "सोम", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];
const DAYS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const dateText = (language: "hi" | "en") => {
  const d = new Date();
  return (language === "en" ? DAYS_EN : DAYS)[d.getDay()] + " • " + String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0");
};
const timeText = () => {
  const d = new Date();
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
};

/**
 * Pure-black, very dim full-screen jap counter, modelled on an Always-On Display.
 * - Screen is kept awake while visible; on OLED screens black pixels are switched off.
 * - Content drifts slightly every minute to avoid burn-in.
 * - Tap anywhere (or press a volume key while the phone is locked) to count.
 * - Brightens briefly after each count, then fades back to dim.
 */
export default function AlwaysOnJap({bead, malaSize, todayJap, malasToday, goalJap, vibration = true, hapticStyle = "light", naamLabel = "राम", language = "hi", onTap, onClose}: Props) {
  const [clock, setClock] = useState(timeText());
  const [offset, setOffset] = useState({x: 0, y: 0});
  const [lit, setLit] = useState(false);
  const [deep, setDeep] = useState(false);
  const idleRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const lastBead = useRef(bead);
  const litTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vibRef = useRef(vibration);
  vibRef.current = vibration;
  const styleRef = useRef(hapticStyle);
  styleRef.current = hapticStyle;
  const tapRef = useRef(onTap);
  tapRef.current = onTap;

  const armIdle = () => {
    setDeep(false);
    if (idleRef.current) clearTimeout(idleRef.current);
    if (exitRef.current) clearTimeout(exitRef.current);
    idleRef.current = setTimeout(() => setDeep(true), DEEP_DIM_MS);
    exitRef.current = setTimeout(() => closeRef.current(), AUTO_EXIT_MS);
  };

  const count = () => {
    tapRef.current();
    const impact = {light: Haptics.ImpactFeedbackStyle.Light, medium: Haptics.ImpactFeedbackStyle.Medium, strong: Haptics.ImpactFeedbackStyle.Heavy}[styleRef.current];
    if (vibRef.current) void Haptics.impactAsync(impact).catch(() => {});
    armIdle();
    setLit(true);
    if (litTimer.current) clearTimeout(litTimer.current);
    litTimer.current = setTimeout(() => setLit(false), 1200);
  };

  useEffect(() => {
    void activateKeepAwakeAsync(TAG);
    // Lowest app-window brightness (no special permission needed); restored on exit.
    void Brightness.setBrightnessAsync(0.01).catch(() => {});
    armIdle();
    const clockId = setInterval(() => setClock(timeText()), 15000);
    const driftId = setInterval(
      () => setOffset({x: Math.round((Math.random() - 0.5) * 60), y: Math.round((Math.random() - 0.5) * 120)}),
      60000
    );
    const back = BackHandler.addEventListener("hardwareBackPress", () => { onClose(); return true; });
    // Emitted by plugins/withLockScreenJap.js when a volume key is pressed while the phone is locked.
    const vol = DeviceEventEmitter.addListener("volumeKeyJap", count);
    return () => {
      void deactivateKeepAwake(TAG);
      void Brightness.restoreSystemBrightnessAsync().catch(() => {});
      if (idleRef.current) clearTimeout(idleRef.current);
      if (exitRef.current) clearTimeout(exitRef.current);
      clearInterval(clockId);
      clearInterval(driftId);
      back.remove();
      vol.remove();
      if (litTimer.current) clearTimeout(litTimer.current);
    };
  }, []);

  useEffect(() => {
    if (vibRef.current && lastBead.current !== bead && bead === 0 && lastBead.current === malaSize - 1) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    lastBead.current = bead;
  }, [bead, malaSize]);

  const main = lit ? "#E8A35C" : deep ? "#4A2F15" : "#6E4620";
  const soft = lit ? "#9C6B3A" : deep ? "#2A1C0E" : "#3E2A15";
  const pct = Math.min(100, Math.round((todayJap / Math.max(1, goalJap)) * 100));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={language === "en" ? "Count jap. Currently " + bead + " of " + malaSize : "जप गिनें। अभी " + bead + " में से " + malaSize}
      onPress={count}
      style={styles.root}
    >
      <StatusBar hidden />
      <View style={[styles.center, {transform: [{translateX: offset.x}, {translateY: offset.y}]}]}>
        <Text style={[styles.clock, {color: soft}]}>{clock}</Text>
        <Text style={[styles.date, {color: soft}]}>{dateText(language)}</Text>
        <Text style={[styles.ram, {color: main, textAlign: "center"}]}>{naamLabel}</Text>
        <Text style={[styles.count, {color: main}]}>{bead}</Text>
        <Text style={[styles.sub, {color: soft}]}>/ {malaSize}</Text>
        <Text style={[styles.meta, {color: soft}]}>
          माला {en(malasToday)}  •  आज {en(todayJap)}  •  {pct}%
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={language === "en" ? "Close screen-off jap mode" : "एओडी जप मोड बंद करें"}
        onLongPress={onClose}
        delayLongPress={700}
        hitSlop={12}
        style={styles.close}
      >
        <Text style={{color: "#2B1D0E", fontSize: 12}}>{language === "en" ? "Long-press to close" : "बंद करने के लिए देर तक दबाएँ"}</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {...StyleSheet.absoluteFillObject, backgroundColor: "#000000", zIndex: 999, elevation: 999},
  center: {flex: 1, alignItems: "center", justifyContent: "center"},
  clock: {fontSize: 54, fontWeight: "200", letterSpacing: 2},
  date: {fontSize: 14, marginTop: 4},
  ram: {fontSize: 34, marginTop: 18},
  count: {fontSize: 96, fontWeight: "200", lineHeight: 104},
  sub: {fontSize: 16, marginTop: 2},
  meta: {fontSize: 14, marginTop: 22},
  close: {position: "absolute", bottom: 28, alignSelf: "center", padding: 8}
});
