import React from "react";
import {FlexWidget, TextWidget} from "react-native-android-widget";
import {widgetModel, type WidgetSnapshot} from "./model";

/** Home-screen widget: today's jap like a step counter. Tapping anywhere opens the app. */
export function JapWidget({snapshot, dark}: {snapshot: WidgetSnapshot | null; dark: boolean}) {
  const m = widgetModel(snapshot, new Date());
  const ink = dark ? "#FFF8ED" : "#FFF8ED";
  const soft = "rgba(255, 248, 237, 0.72)" as const;
  const filled = Math.max(m.pct, 0.5);
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        height: "match_parent",
        width: "match_parent",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 14,
        borderRadius: 24,
        backgroundGradient: {from: "#24214D", to: dark ? "#3E2B4F" : "#7C4A3E", orientation: "TL_BR"}
      }}
    >
      <FlexWidget style={{flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "match_parent"}}>
        <TextWidget text={m.title} style={{fontSize: 13, color: "#F6C879", fontWeight: "700"}} maxLines={1} />
        <TextWidget text={m.streak} style={{fontSize: 12, color: soft}} />
      </FlexWidget>
      <FlexWidget style={{flexDirection: "row", alignItems: "flex-end", width: "match_parent"}}>
        <TextWidget text={m.count} style={{fontSize: 34, color: ink, fontWeight: "700"}} />
        <TextWidget text={"  " + m.goalText} style={{fontSize: 12, color: soft, marginBottom: 6}} />
      </FlexWidget>
      <FlexWidget style={{flexDirection: "column", width: "match_parent"}}>
        <FlexWidget style={{flexDirection: "row", width: "match_parent", height: 8, borderRadius: 4, backgroundColor: "rgba(255, 248, 237, 0.18)"}}>
          <FlexWidget style={{flex: filled, height: 8, borderRadius: 4, backgroundGradient: {from: "#E99A4E", to: "#F6CF83", orientation: "LEFT_RIGHT"}}} />
          <FlexWidget style={{flex: Math.max(100 - filled, 0.01), height: 8}} />
        </FlexWidget>
        <FlexWidget style={{flexDirection: "row", justifyContent: "space-between", width: "match_parent", marginTop: 6}}>
          <TextWidget text={m.malas + " · " + m.pct + "%"} style={{fontSize: 11, color: soft}} />
          <TextWidget text={m.hint} style={{fontSize: 11, color: soft}} maxLines={1} />
        </FlexWidget>
      </FlexWidget>
    </FlexWidget>
  );
}
