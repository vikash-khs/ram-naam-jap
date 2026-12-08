import React from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {requestWidgetUpdate, type WidgetTaskHandlerProps} from "react-native-android-widget";
import {JapWidget} from "./JapWidget";
import {WIDGET_NAME, WIDGET_STORAGE_KEY, type WidgetSnapshot} from "./model";

async function loadSnapshot(): Promise<WidgetSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(WIDGET_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as WidgetSnapshot) : null;
  } catch {
    return null;
  }
}

const render = (snapshot: WidgetSnapshot | null) => ({
  light: <JapWidget snapshot={snapshot} dark={false} />,
  dark: <JapWidget snapshot={snapshot} dark />
});

/** Runs in the background when Android adds, refreshes (every 30 min) or resizes the widget. */
export async function widgetTaskHandler(props: WidgetTaskHandlerProps) {
  if (props.widgetAction === "WIDGET_DELETED" || props.widgetAction === "WIDGET_CLICK") return;
  props.renderWidget(render(await loadSnapshot()));
}

/** Called by the app after the counts change. Saves the snapshot and redraws any widgets on the home screen. */
export async function updateJapWidget(snapshot: WidgetSnapshot) {
  try {
    await AsyncStorage.setItem(WIDGET_STORAGE_KEY, JSON.stringify(snapshot));
    await requestWidgetUpdate({widgetName: WIDGET_NAME, renderWidget: () => render(snapshot)});
  } catch {
    // No widget on the home screen, or not Android: nothing to redraw.
  }
}
