import React, {useMemo, useState} from "react";
import {Pressable, View} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import {Text} from "../components/AppText";
import {en} from "../core/calculations";
import {DHYAN_GOAL_CHOICES, JAP_GOAL_CHOICES, calendarGrid, changePct, compactJap, monthTrend, weekTrend, type DayStat} from "../core/trends";
import {Card, Chip, SectionTitle} from "./components";
import {DATA, useTheme} from "./theme";

type Props = {
  language: "hi" | "en";
  days: Record<string, {jap: number; note?: string} | undefined>;
  sessions: {start: number; minutes: number}[];
  todayKey: string; todayJap: number; todayNote: string; malaSize: number;
  japGoal: number; dhyanGoal: number;
  setJapGoal: (n: number) => void; setDhyanGoal: (n: number) => void;
};

const parse = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));

/** Simple bar chart drawn with views: one bar per day, a dashed goal line, goal-met bars in green. */
function Bars({values, goal, color, labels, highlight, height = 120, accessibilityLabel}: {
  values: number[]; goal: number; color: string; labels: string[]; highlight?: number; height?: number; accessibilityLabel: string;
}) {
  const {c, dark} = useTheme();
  const MET_COLOR = dark ? DATA.metDark : DATA.met;
  const max = Math.max(goal * 1.15, ...values, 1);
  const goalY = Math.round((goal / max) * height);
  const thin = values.length > 10;
  return <View accessible accessibilityLabel={accessibilityLabel}>
    <View style={{height, flexDirection: "row", alignItems: "flex-end", gap: thin ? 2 : 8}}>
      <View pointerEvents="none" style={{position: "absolute", left: 0, right: 0, bottom: goalY, borderTopWidth: 1, borderStyle: "dashed", borderColor: c.muted, opacity: 0.6}}/>
      {values.map((v, i) => <View key={i} style={{flex: 1, height: Math.max(v > 0 ? 3 : 0, Math.round((v / max) * height)), borderRadius: thin ? 3 : 999, backgroundColor: v >= goal ? MET_COLOR : color, opacity: 1}}/>)}
    </View>
    <View style={{flexDirection: "row", gap: thin ? 2 : 8, marginTop: 6}}>
      {labels.map((l, i) => <Text key={i} numberOfLines={1} style={{flex: 1, textAlign: "center", fontSize: thin ? 9 : 11, color: highlight === i ? c.ink : c.muted, fontWeight: highlight === i ? "700" : "500"}}>{l}</Text>)}
    </View>
  </View>;
}

function Stat({value, label, sub}: {value: string; label: string; sub?: string}) {
  const {c} = useTheme();
  return <View style={{flex: 1, minWidth: 90}}>
    <Text style={{color: c.ink, fontSize: 20, fontWeight: "700"}}>{value}</Text>
    <Text style={{color: c.muted, fontSize: 12, marginTop: 2}}>{label}</Text>
    {!!sub && <Text style={{color: c.muted, fontSize: 11, marginTop: 1}}>{sub}</Text>}
  </View>;
}

function Pager({title, onPrev, onNext, canNext, prevLabel, nextLabel}: {title: string; onPrev: () => void; onNext: () => void; canNext: boolean; prevLabel: string; nextLabel: string}) {
  const {c} = useTheme();
  return <View style={{flexDirection: "row", alignItems: "center", marginBottom: 12}}>
    <Pressable accessibilityRole="button" accessibilityLabel={prevLabel} onPress={onPrev} hitSlop={12} style={{padding: 6}}><Ionicons name="chevron-back" size={22} color={c.ink}/></Pressable>
    <Text accessibilityRole="header" style={{flex: 1, textAlign: "center", color: c.ink, fontSize: 16, fontWeight: "700"}}>{title}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={nextLabel} accessibilityState={{disabled: !canNext}} disabled={!canNext} onPress={onNext} hitSlop={12} style={{padding: 6, opacity: canNext ? 1 : 0.25}}><Ionicons name="chevron-forward" size={22} color={c.ink}/></Pressable>
  </View>;
}

export default function TrendsScreen(p: Props) {
  const {c, dark} = useTheme();
  const JAP_COLOR = dark ? DATA.japDark : DATA.jap;
  const DHYAN_COLOR = dark ? DATA.dhyanDark : DATA.dhyan;
  const MET_COLOR = dark ? DATA.metDark : DATA.met;
  const hi = p.language === "hi";
  const L = (h: string, e: string) => (hi ? h : e);
  const locale = hi ? "hi-IN" : "en-IN";
  const [view, setView] = useState<"week" | "month" | "calendar">("week");
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const goals = useMemo(() => ({jap: p.japGoal, dhyan: p.dhyanGoal}), [p.japGoal, p.dhyanGoal]);
  const inp = useMemo(() => ({days: p.days, sessions: p.sessions, todayKey: p.todayKey, todayJap: p.todayJap, todayNote: p.todayNote}), [p.days, p.sessions, p.todayKey, p.todayJap, p.todayNote]);
  const week = useMemo(() => weekTrend(inp, goals, weekOffset), [inp, goals, weekOffset]);
  const month = useMemo(() => monthTrend(inp, goals, monthOffset), [inp, goals, monthOffset]);

  const fmtDay = (k: string, opts: Intl.DateTimeFormatOptions) => parse(k).toLocaleDateString(locale, opts);
  const change = (now: number, before: number) => {
    const pct = changePct(now, before);
    return pct === null ? undefined : (pct >= 0 ? "▲ " : "▼ ") + Math.abs(pct) + "% " + L("पिछली बार से", "vs previous");
  };
  const minLabel = (m: number) => (m >= 60 ? Math.floor(m / 60) + L(" घं ", "h ") + (m % 60 ? (m % 60) + L(" मि", "m") : "") : m + L(" मिनट", " min")).trim();

  const goalsCard = <Card>
    <SectionTitle title={L("आपके रोज़ के लक्ष्य", "Your daily goals")} sub={L("ट्रेंड्स इन्हीं से तुलना करते हैं", "Trends compare every day with these")}/>
    <Text style={{color: c.ink, fontWeight: "700", marginBottom: 8}}>{L("ध्यान", "Dhyan (meditation)")}</Text>
    <View style={{flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14}}>
      {DHYAN_GOAL_CHOICES.map(m => <Chip key={m} label={m + L(" मिनट", " min")} active={p.dhyanGoal === m} onPress={() => p.setDhyanGoal(m)}/>)}
    </View>
    <Text style={{color: c.ink, fontWeight: "700", marginBottom: 8}}>{L("जाप (कम से कम 10,000)", "Jap (at least 10,000)")}</Text>
    <View style={{flexDirection: "row", flexWrap: "wrap", gap: 8}}>
      {JAP_GOAL_CHOICES.map(n => <Chip key={n} label={en(n)} active={p.japGoal === n} onPress={() => p.setJapGoal(n)}/>)}
    </View>
  </Card>;

  const weekLabels = week.days.map(d => fmtDay(d.date, {weekday: "narrow"}));
  const todayIndex = week.days.findIndex(d => d.date === p.todayKey);
  const weekView = <>
    <Card>
      <Pager title={weekOffset === 0 ? L("यह सप्ताह", "This week") : fmtDay(week.start, {day: "numeric", month: "short"}) + " – " + fmtDay(week.end, {day: "numeric", month: "short"})}
        onPrev={() => setWeekOffset(o => o - 1)} onNext={() => setWeekOffset(o => Math.min(0, o + 1))} canNext={weekOffset < 0}
        prevLabel={L("पिछला सप्ताह", "Previous week")} nextLabel={L("अगला सप्ताह", "Next week")}/>
      <Text style={{color: c.ink, fontWeight: "700", marginBottom: 10}}>📿 {L("जाप", "Jap")} <Text style={{color: c.muted, fontWeight: "500"}}>· {L("लक्ष्य ", "goal ") + en(p.japGoal)}</Text></Text>
      <Bars values={week.days.map(d => d.jap)} goal={p.japGoal} color={JAP_COLOR} labels={weekLabels} highlight={todayIndex >= 0 ? todayIndex : undefined}
        accessibilityLabel={L("सप्ताह का जाप: ", "Jap this week: ") + week.days.map(d => fmtDay(d.date, {weekday: "short"}) + " " + en(d.jap)).join(", ")}/>
      <View style={{flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 14}}>
        <Stat value={en(week.totalJap)} label={L("कुल जाप", "Total jap")} sub={change(week.totalJap, week.previous.totalJap)}/>
        <Stat value={en(week.avgJap)} label={L("रोज़ औसत", "Daily average")}/>
        <Stat value={week.japMetDays + "/" + week.countedDays} label={L("दिन लक्ष्य पूरा", "Days goal met")}/>
      </View>
    </Card>
    <Card>
      <Text style={{color: c.ink, fontWeight: "700", marginBottom: 10}}>☾ {L("ध्यान", "Dhyan")} <Text style={{color: c.muted, fontWeight: "500"}}>· {L("लक्ष्य ", "goal ") + p.dhyanGoal + L(" मिनट", " min")}</Text></Text>
      <Bars values={week.days.map(d => d.minutes)} goal={p.dhyanGoal} color={DHYAN_COLOR} labels={weekLabels} highlight={todayIndex >= 0 ? todayIndex : undefined}
        accessibilityLabel={L("सप्ताह का ध्यान: ", "Dhyan this week: ") + week.days.map(d => fmtDay(d.date, {weekday: "short"}) + " " + d.minutes + L(" मिनट", " min")).join(", ")}/>
      <View style={{flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 14}}>
        <Stat value={minLabel(week.totalMinutes)} label={L("कुल ध्यान", "Total dhyan")} sub={change(week.totalMinutes, week.previous.totalMinutes)}/>
        <Stat value={minLabel(week.avgMinutes)} label={L("रोज़ औसत", "Daily average")}/>
        <Stat value={week.dhyanMetDays + "/" + week.countedDays} label={L("दिन लक्ष्य पूरा", "Days goal met")}/>
      </View>
    </Card>
  </>;

  const monthTitle = new Date(month.year, month.month, 1).toLocaleDateString(locale, {month: "long", year: "numeric"});
  const monthLabels = month.days.map((d, i) => (i === 0 || (i + 1) % 5 === 0 ? String(i + 1) : ""));
  const monthPager = <Pager title={monthTitle} onPrev={() => {setMonthOffset(o => o - 1); setPicked(null);}} onNext={() => {setMonthOffset(o => Math.min(0, o + 1)); setPicked(null);}} canNext={monthOffset < 0}
    prevLabel={L("पिछला महीना", "Previous month")} nextLabel={L("अगला महीना", "Next month")}/>;
  const monthView = <>
    <Card>
      {monthPager}
      <Text style={{color: c.ink, fontWeight: "700", marginBottom: 10}}>📿 {L("जाप", "Jap")}</Text>
      <Bars values={month.days.map(d => d.jap)} goal={p.japGoal} color={JAP_COLOR} labels={monthLabels} height={110}
        accessibilityLabel={L("महीने का जाप, कुल ", "Jap this month, total ") + en(month.totalJap)}/>
      <View style={{flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 14}}>
        <Stat value={en(month.totalJap)} label={L("कुल जाप", "Total jap")} sub={change(month.totalJap, month.previous.totalJap)}/>
        <Stat value={en(month.avgJap)} label={L("रोज़ औसत", "Daily average")}/>
        <Stat value={month.japMetDays + "/" + month.countedDays} label={L("दिन लक्ष्य पूरा", "Days goal met")}/>
      </View>
      {month.bestJapDay && <Text style={{color: c.muted, fontSize: 12, marginTop: 10}}>{L("सबसे अच्छा दिन: ", "Best day: ") + fmtDay(month.bestJapDay.date, {day: "numeric", month: "short"}) + " · " + en(month.bestJapDay.jap) + L(" जाप", " jap")}</Text>}
    </Card>
    <Card>
      <Text style={{color: c.ink, fontWeight: "700", marginBottom: 10}}>☾ {L("ध्यान", "Dhyan")}</Text>
      <Bars values={month.days.map(d => d.minutes)} goal={p.dhyanGoal} color={DHYAN_COLOR} labels={monthLabels} height={110}
        accessibilityLabel={L("महीने का ध्यान, कुल ", "Dhyan this month, total ") + month.totalMinutes + L(" मिनट", " min")}/>
      <View style={{flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 14}}>
        <Stat value={minLabel(month.totalMinutes)} label={L("कुल ध्यान", "Total dhyan")} sub={change(month.totalMinutes, month.previous.totalMinutes)}/>
        <Stat value={minLabel(month.avgMinutes)} label={L("रोज़ औसत", "Daily average")}/>
        <Stat value={month.dhyanMetDays + "/" + month.countedDays} label={L("दिन लक्ष्य पूरा", "Days goal met")}/>
      </View>
    </Card>
  </>;

  const grid = calendarGrid(month.days);
  const weekdayNames = Array.from({length: 7}, (_, i) => new Date(2026, 11, 7 + i).toLocaleDateString(locale, {weekday: "narrow"}));
  const pickedDay: DayStat | undefined = month.days.find(d => d.date === (picked || p.todayKey));
  const cell = (d: DayStat | null, i: number) => {
    if (!d) return <View key={i} style={{flex: 1, height: 62}}/>;
    const sel = d.date === (picked || p.todayKey);
    const isToday = d.date === p.todayKey;
    const both = d.japMet && d.dhyanMet;
    return <Pressable key={d.date} accessibilityRole="button" disabled={d.future}
      accessibilityLabel={fmtDay(d.date, {day: "numeric", month: "long"}) + ": " + en(d.jap) + L(" जाप, ", " jap, ") + d.minutes + L(" मिनट ध्यान", " min dhyan")}
      onPress={() => setPicked(d.date)}
      style={{flex: 1, height: 62, borderRadius: 14, paddingTop: 6, alignItems: "center", borderWidth: sel ? 2 : 0, borderColor: c.gold,
        backgroundColor: both ? (dark ? "rgba(129,201,149,0.16)" : "#E6F4EA") : isToday ? c.soft : "transparent", opacity: d.future ? 0.35 : 1}}>
      <Text style={{color: isToday ? c.gold : c.ink, fontSize: 14, fontWeight: isToday ? "800" : "600"}}>{Number(d.date.slice(8, 10))}</Text>
      {!d.future && d.jap > 0 && <Text numberOfLines={1} style={{color: d.japMet ? MET_COLOR : JAP_COLOR, fontSize: 10, fontWeight: "700", marginTop: 2}}>{compactJap(d.jap)}</Text>}
      {!d.future && d.minutes > 0 && <Text numberOfLines={1} style={{color: d.dhyanMet ? MET_COLOR : DHYAN_COLOR, fontSize: 10, fontWeight: "700"}}>{d.minutes + L("मि", "m")}</Text>}
    </Pressable>;
  };
  const calendarView = <>
    <Card>
      {monthPager}
      <View style={{flexDirection: "row", marginBottom: 6}}>{weekdayNames.map((w, i) => <Text key={i} style={{flex: 1, textAlign: "center", color: c.muted, fontSize: 11, fontWeight: "700"}}>{w}</Text>)}</View>
      {grid.map((row, r) => <View key={r} style={{flexDirection: "row", gap: 4, marginBottom: 6}}>{row.map((d, i) => cell(d, i))}</View>)}
      <View style={{flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 8}}>
        <Text style={{color: JAP_COLOR, fontSize: 11, fontWeight: "700"}}>{L("ऊपर: जाप", "Top: jap")}</Text>
        <Text style={{color: DHYAN_COLOR, fontSize: 11, fontWeight: "700"}}>{L("नीचे: ध्यान (मिनट)", "Bottom: dhyan (min)")}</Text>
        <Text style={{color: MET_COLOR, fontSize: 11, fontWeight: "700"}}>{L("हरा: लक्ष्य पूरा", "Green: goal met")}</Text>
      </View>
    </Card>
    {pickedDay && <Card>
      <Text accessibilityRole="header" style={{color: c.ink, fontSize: 17, fontWeight: "700"}}>{fmtDay(pickedDay.date, {weekday: "long", day: "numeric", month: "long"})}</Text>
      <View style={{flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 12}}>
        <Stat value={en(pickedDay.jap)} label={L("जाप", "Jap")} sub={en(Math.floor(pickedDay.jap / Math.max(1, p.malaSize))) + L(" माला", " malas") + (pickedDay.japMet ? " ✓" : "")}/>
        <Stat value={minLabel(pickedDay.minutes)} label={L("ध्यान", "Dhyan")} sub={pickedDay.sessions + L(" सत्र", " sessions") + (pickedDay.dhyanMet ? " ✓" : "")}/>
      </View>
      {!!pickedDay.note && <Text style={{color: c.muted, marginTop: 10}}>✎ {pickedDay.note}</Text>}
    </Card>}
  </>;

  return <>
    <SectionTitle title={L("ट्रेंड्स", "Trends")} sub={L("हर सप्ताह और महीने में आपका जाप और ध्यान", "Your jap and dhyan, week by week and month by month")}/>
    <View style={{flexDirection: "row", backgroundColor: c.surface2, borderRadius: 999, padding: 4, marginBottom: 14}}>
      {([["week", L("सप्ताह", "Week")], ["month", L("महीना", "Month")], ["calendar", L("कैलेंडर", "Calendar")]] as const).map(([k, label]) =>
        <Pressable key={k} accessibilityRole="tab" accessibilityState={{selected: view === k}} onPress={() => setView(k)} style={{flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: "center", backgroundColor: view === k ? (dark ? "#28344A" : "#D3E3FD") : "transparent"}}>
          <Text style={{color: view === k ? (dark ? "#D2E3FC" : "#0B57D0") : c.muted, fontWeight: view === k ? "800" : "600"}}>{label}</Text>
        </Pressable>)}
    </View>
    {view === "week" ? weekView : view === "month" ? monthView : calendarView}
    {goalsCard}
  </>;
}
