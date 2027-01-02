import React, {useMemo, useState} from "react";
import {Pressable, View} from "react-native";
import Svg, {Circle} from "react-native-svg";
import Ionicons from "@expo/vector-icons/Ionicons";
import {Text} from "../components/AppText";
import {en} from "../core/calculations";
import {DHYAN_GOAL_CHOICES, JAP_GOAL_CHOICES, addDays, calendarGrid, compactJap, lastNDays, monthTrend, weekTrend, weeksOfMonth, yearTrend, type DayStat} from "../core/trends";
import {Card, Chip} from "./components";
import Insights from "./Insights";
import {DATA, DISPLAY, useTheme} from "./theme";

/**
 * Trends: today, then insights (long trend, what helps, usual range), the 7-day goals and weekly target, and
 * "My activity" with Day / Week / Month / Year. Saffron = jap, peacock teal = dhyan.
 */
type Props = {
  language: "hi" | "en";
  days: Record<string, {jap: number; note?: string} | undefined>;
  sessions: {start: number; minutes: number}[];
  todayKey: string; todayJap: number; todayNote: string; malaSize: number;
  japGoal: number; dhyanGoal: number;
  setJapGoal: (n: number) => void; setDhyanGoal: (n: number) => void;
  japSessions: {start: number; jap: number}[];
};
type Metric = "dhyan" | "jap";

const parse = (k: string) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));

/** One progress ring: a faint full track and a coloured arc from 12 o'clock, with round ends. */
function Ring({size, stroke, progress, color, track}: {size: number; stroke: number; progress: number; color: string; track: string}) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return <Svg width={size} height={size} style={{position: "absolute"}}>
    <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none"/>
    {p > 0 && <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
      strokeDasharray={`${Math.max(0.001, len * p)} ${len}`} transform={`rotate(-90 ${size / 2} ${size / 2})`}/>}
  </Svg>;
}

/** Google Fit's two rings: dhyan outside, jap inside. */
function DoubleRing({size, dhyan, jap, children}: {size: number; dhyan: number; jap: number; children?: React.ReactNode}) {
  const {dark} = useTheme();
  const stroke = Math.max(3, Math.round(size * 0.055));
  const gap = Math.round(stroke * 0.55);
  const inner = size - 2 * (stroke + gap);
  const teal = dark ? DATA.dhyanDark : DATA.dhyan;
  const blue = dark ? DATA.japDark : DATA.jap;
  return <View style={{width: size, height: size, alignItems: "center", justifyContent: "center"}}>
    <Ring size={size} stroke={stroke} progress={dhyan} color={teal} track={dark ? "rgba(60,200,180,0.16)" : "rgba(15,124,114,0.14)"}/>
    <View style={{position: "absolute", left: stroke + gap, top: stroke + gap}}>
      <Ring size={inner} stroke={stroke} progress={jap} color={blue} track={dark ? "rgba(255,155,69,0.18)" : "rgba(217,86,11,0.14)"}/>
    </View>
    {children}
  </View>;
}

function Pager({title, sub, onPrev, onNext, canNext, prevLabel, nextLabel}: {title: string; sub?: React.ReactNode; onPrev: () => void; onNext: () => void; canNext: boolean; prevLabel: string; nextLabel: string}) {
  const {c} = useTheme();
  return <View style={{flexDirection: "row", alignItems: "center", marginBottom: 14}}>
    <Pressable accessibilityRole="button" accessibilityLabel={prevLabel} onPress={onPrev} hitSlop={12} style={{padding: 6}}><Ionicons name="chevron-back" size={24} color={c.muted}/></Pressable>
    <View style={{flex: 1, alignItems: "center"}}>
      <Text accessibilityRole="header" style={{color: c.ink, fontSize: 20}}>{title}</Text>
      {sub}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={nextLabel} accessibilityState={{disabled: !canNext}} disabled={!canNext} onPress={onNext} hitSlop={12} style={{padding: 6, opacity: canNext ? 1 : 0.25}}><Ionicons name="chevron-forward" size={24} color={c.muted}/></Pressable>
  </View>;
}

/** Week bars, Fit style: gridline at the top value, dashed goal line labelled on the right, a tick on every bar that met the goal. */
function WeekBars({values, goal, color, labels, highlight, onPick, a11y}: {values: number[]; goal: number; color: string; labels: string[]; highlight?: number; onPick: (i: number) => void; a11y: string}) {
  const {c} = useTheme();
  const H = 170;
  const top = Math.max(goal, ...values, 1);
  const y = (v: number) => Math.round((v / top) * H);
  const lbl = (v: number) => (v >= 1000 ? compactJap(v) : String(v));
  return <View accessible accessibilityLabel={a11y}>
    <View style={{flexDirection: "row"}}>
      <View style={{flex: 1, height: H + 14, justifyContent: "flex-end"}}>
        <View pointerEvents="none" style={{position: "absolute", left: 0, right: 0, bottom: y(top), borderTopWidth: 1, borderColor: c.line}}/>
        <View pointerEvents="none" style={{position: "absolute", left: 0, right: 0, bottom: y(goal), borderTopWidth: 1.5, borderStyle: "dashed", borderColor: color, opacity: 0.7}}/>
        <View style={{flexDirection: "row", alignItems: "flex-end", height: H, borderBottomWidth: 3, borderColor: c.line}}>
          {values.map((v, i) => <Pressable key={i} onPress={() => onPick(i)} style={{flex: 1, alignItems: "center", justifyContent: "flex-end", height: H}}>
            <View style={{width: 22, height: Math.max(v > 0 ? 3 : 0, y(v)), backgroundColor: color, borderTopLeftRadius: 3, borderTopRightRadius: 3, alignItems: "center"}}>
              {v >= goal && v > 0 && <Ionicons name="checkmark" size={16} color={c.bg} style={{marginTop: 1}}/>}
            </View>
          </Pressable>)}
        </View>
      </View>
      <View style={{width: 42, height: H + 14}}>
        <Text style={{position: "absolute", bottom: y(top) - 8, left: 6, color: c.muted, fontSize: 12}}>{lbl(top)}</Text>
        {Math.abs(y(top) - y(goal)) > 16 && <Text style={{position: "absolute", bottom: y(goal) - 8, left: 6, color, fontSize: 12}}>{lbl(goal)}</Text>}
      </View>
    </View>
    <View style={{flexDirection: "row", marginRight: 42, marginTop: 6}}>
      {labels.map((l, i) => <Text key={i} numberOfLines={1} style={{flex: 1, textAlign: "center", fontSize: 13, color: highlight === i ? c.ink : c.muted}}>{l}</Text>)}
    </View>
  </View>;
}

export default function TrendsScreen(p: Props) {
  const {c, dark} = useTheme();
  const TEAL = dark ? DATA.dhyanDark : DATA.dhyan;
  const BLUE = dark ? DATA.japDark : DATA.jap;
  const MET = dark ? DATA.metDark : DATA.met;
  const hi = p.language === "hi";
  const L = (h: string, e: string) => (hi ? h : e);
  const locale = hi ? "hi-IN" : "en-IN";
  const [view, setView] = useState<"day" | "week" | "month" | "year">("week");
  const [yearOffset, setYearOffset] = useState(0);
  const [metric, setMetric] = useState<Metric>("dhyan");
  const [dayKey, setDayKey] = useState(p.todayKey);
  const [weekOffset, setWeekOffset] = useState(0);
  const [monthOffset, setMonthOffset] = useState(0);
  const [editGoals, setEditGoals] = useState(false);
  const goals = useMemo(() => ({jap: p.japGoal, dhyan: p.dhyanGoal}), [p.japGoal, p.dhyanGoal]);
  const inp = useMemo(() => ({days: p.days, sessions: p.sessions, todayKey: p.todayKey, todayJap: p.todayJap, todayNote: p.todayNote}), [p.days, p.sessions, p.todayKey, p.todayJap, p.todayNote]);
  const week = useMemo(() => weekTrend(inp, goals, weekOffset), [inp, goals, weekOffset]);
  const thisWeek = useMemo(() => weekTrend(inp, goals, 0), [inp, goals]);
  const month = useMemo(() => monthTrend(inp, goals, monthOffset), [inp, goals, monthOffset]);
  const last90 = useMemo(() => lastNDays(inp, goals, 90), [inp, goals]);
  const last7 = useMemo(() => last90.slice(-7), [last90]);
  const today = last7[6];

  const fmt = (k: string, o: Intl.DateTimeFormatOptions) => parse(k).toLocaleDateString(locale, o);
  const range = (a: string, b: string) => fmt(a, {day: "numeric"}) + "–" + fmt(b, {day: "numeric", month: "long"});
  const mins = (m: number) => en(m) + L(" मिनट", " min");
  const val = (d: DayStat) => (metric === "dhyan" ? d.minutes : d.jap);
  const goalOf = metric === "dhyan" ? p.dhyanGoal : p.japGoal;
  const color = metric === "dhyan" ? TEAL : BLUE;
  const metLabel = (d: DayStat) => (metric === "dhyan" ? d.dhyanMet : d.japMet);
  const valueText = (v: number) => (metric === "dhyan" ? mins(v) + L(" ध्यान", " dhyan") : en(v) + L(" जाप", " jap"));
  const openDay = (k: string) => {setDayKey(k); setView("day");};

  /* ---------- Summary (Fit home) ---------- */
  const summary = <>
    <Card>
      <Text accessibilityRole="header" style={{color: c.ink, fontFamily: DISPLAY, fontSize: 20}}>{L("आज", "Today")}</Text>
      {([[L("जाप", "Jap"), today.jap, p.japGoal, BLUE, en(today.jap), L(" / ", " of ") + compactJap(p.japGoal)],
        [L("ध्यान", "Dhyan"), today.minutes, p.dhyanGoal, TEAL, mins(today.minutes), L(" / ", " of ") + p.dhyanGoal]] as const).map(([label, have, want, col, big, of]) =>
        <View key={label} accessible accessibilityLabel={label + ": " + big + of} style={{marginTop: 14}}>
          <View style={{flexDirection: "row", alignItems: "baseline"}}>
            <Text style={{flex: 1, color: c.muted, fontSize: 14}}>{label}</Text>
            <Text style={{color: col, fontFamily: DISPLAY, fontSize: 24}}>{big}</Text>
            <Text style={{color: c.muted, fontSize: 13}}>{of}</Text>
            {have >= want && <Ionicons name="checkmark-circle" size={18} color={MET} style={{marginLeft: 6}}/>}
          </View>
          <View style={{height: 10, borderRadius: 5, backgroundColor: c.surface2, overflow: "hidden", marginTop: 6}}>
            <View style={{width: `${Math.min(100, (have / Math.max(1, want)) * 100)}%`, height: 10, borderRadius: 5, backgroundColor: col}}/>
          </View>
        </View>)}
      <View style={{flexDirection: "row", marginTop: 16, borderTopWidth: 1, borderColor: c.line, paddingTop: 12}}>
        {[[en(Math.floor(today.jap / Math.max(1, p.malaSize))), L("माला", "Malas")], [String(today.sessions), L("ध्यान सत्र", "Dhyan sessions")], [compactJap(thisWeek.totalJap), L("इस सप्ताह जाप", "Jap this week")]].map(([v, l]) =>
          <View key={l} style={{flex: 1, alignItems: "center"}}>
            <Text style={{color: c.ink, fontFamily: DISPLAY, fontSize: 22}}>{v}</Text>
            <Text style={{color: c.muted, fontSize: 12}}>{l}</Text>
          </View>)}
      </View>
    </Card>

    <Insights language={p.language} days={last90} japSessions={p.japSessions}/>

    <Card>
      <Pressable accessibilityRole="button" onPress={() => setView("week")}>
        <View style={{flexDirection: "row", alignItems: "center"}}>
          <Text style={{flex: 1, color: c.ink, fontFamily: DISPLAY, fontSize: 20}}>{L("आपके रोज़ के लक्ष्य", "Your daily goals")}</Text>
          <Ionicons name="chevron-forward" size={22} color={c.ink}/>
        </View>
        <Text style={{color: c.muted, fontSize: 15, marginTop: 4}}>{L("पिछले 7 दिन", "Last 7 days")}</Text>
        <View style={{flexDirection: "row", alignItems: "flex-end", marginTop: 16}}>
          <View style={{marginRight: 10}}>
            <Text style={{color: BLUE, fontFamily: DISPLAY, fontSize: 30}}>{last7.filter(d => d.japMet && d.dhyanMet).length}/7</Text>
            <Text style={{color: BLUE, fontSize: 15}}>{L("पूरे", "Achieved")}</Text>
          </View>
          <View style={{flex: 1, flexDirection: "row", justifyContent: "space-between"}}>
            {last7.map(d => <View key={d.date} style={{alignItems: "center"}}>
              <Ionicons name="checkmark" size={16} color={d.japMet && d.dhyanMet ? BLUE : "transparent"}/>
              <DoubleRing size={34} dhyan={d.minutes / p.dhyanGoal} jap={d.jap / p.japGoal}/>
              <Text style={{color: d.date === p.todayKey ? c.ink : c.muted, fontSize: 13, marginTop: 4}}>{fmt(d.date, {weekday: "narrow"})}</Text>
            </View>)}
          </View>
        </View>
      </Pressable>
    </Card>

    <Card>
      <View style={{flexDirection: "row", alignItems: "center"}}>
        <Text style={{flex: 1, color: c.ink, fontFamily: DISPLAY, fontSize: 20}}>{L("आपका साप्ताहिक लक्ष्य", "Your weekly target")}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={L("लक्ष्य बदलें", "Change goals")} onPress={() => setEditGoals(e => !e)} hitSlop={10}><Ionicons name={editGoals ? "chevron-up" : "create-outline"} size={22} color={c.ink}/></Pressable>
      </View>
      <Text style={{color: c.muted, fontSize: 15, marginTop: 4}}>{range(thisWeek.start, thisWeek.end)}</Text>
      {([["jap", thisWeek.totalJap, p.japGoal * 7, BLUE, en], ["dhyan", thisWeek.totalMinutes, p.dhyanGoal * 7, TEAL, en]] as const).map(([k, have, want, col, f]) =>
        <View key={k} style={{flexDirection: "row", alignItems: "center", marginTop: 14, gap: 14}}>
          <Text style={{color: col, fontFamily: DISPLAY, fontSize: 24, minWidth: 130}}>{f(have)}<Text style={{color: col, fontSize: 13}}>{L(" / ", " of ")}</Text>{compactJap(want)}</Text>
          <View style={{flex: 1, height: 10, borderRadius: 5, backgroundColor: c.surface2, overflow: "hidden"}}>
            <View style={{width: `${Math.min(100, (have / want) * 100)}%`, height: 10, borderRadius: 5, backgroundColor: col}}/>
          </View>
          {have >= want && <Ionicons name="checkmark-circle" size={20} color={col}/>}
        </View>)}
      <Text style={{color: c.muted, fontSize: 15, lineHeight: 22, marginTop: 14}}>{L(
        "रोज़ " + en(p.japGoal) + " जाप और " + p.dhyanGoal + " मिनट ध्यान — सप्ताह में " + compactJap(p.japGoal * 7) + " जाप और " + mins(p.dhyanGoal * 7) + "।",
        en(p.japGoal) + " jap and " + p.dhyanGoal + " min dhyan a day makes " + compactJap(p.japGoal * 7) + " jap and " + mins(p.dhyanGoal * 7) + " a week.")}</Text>
      {editGoals && <View style={{marginTop: 14}}>
        <Text style={{color: c.ink, marginBottom: 8}}>{L("ध्यान (रोज़)", "Dhyan (daily)")}</Text>
        <View style={{flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14}}>
          {DHYAN_GOAL_CHOICES.map(m => <Chip key={m} label={m + L(" मिनट", " min")} active={p.dhyanGoal === m} onPress={() => p.setDhyanGoal(m)}/>)}
        </View>
        <Text style={{color: c.ink, marginBottom: 8}}>{L("जाप (रोज़, कम से कम 10,000)", "Jap (daily, at least 10,000)")}</Text>
        <View style={{flexDirection: "row", flexWrap: "wrap", gap: 8}}>
          {JAP_GOAL_CHOICES.map(n => <Chip key={n} label={en(n)} active={p.japGoal === n} onPress={() => p.setJapGoal(n)}/>)}
        </View>
      </View>}
    </Card>
  </>;

  /* ---------- My activity ---------- */
  const tabs = <View style={{flexDirection: "row", borderBottomWidth: 1, borderColor: c.line, marginBottom: 18}}>
    {([["day", L("दिन", "Day")], ["week", L("सप्ताह", "Week")], ["month", L("महीना", "Month")], ["year", L("वर्ष", "Year")]] as const).map(([k, label]) =>
      <Pressable key={k} accessibilityRole="tab" accessibilityState={{selected: view === k}} onPress={() => setView(k)} style={{flex: 1, alignItems: "center", paddingVertical: 12}}>
        <Text style={{color: view === k ? c.ink : c.muted, fontSize: 18}}>{label}</Text>
        {view === k && <View style={{position: "absolute", bottom: -1, width: 40, height: 4, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: c.ink}}/>}
      </Pressable>)}
  </View>;

  const metricToggle = <View style={{flexDirection: "row", justifyContent: "center", gap: 12, marginVertical: 18}}>
    {([["dhyan", L("ध्यान मिनट", "Dhyan min")], ["jap", L("जाप", "Jap")]] as const).map(([k, label]) =>
      <Pressable key={k} accessibilityRole="button" accessibilityState={{selected: metric === k}} onPress={() => setMetric(k)}
        style={{paddingHorizontal: 22, paddingVertical: 10, borderRadius: 12, borderWidth: 1.5, borderColor: metric === k ? c.gold : c.line, backgroundColor: metric === k ? c.soft : "transparent"}}>
        <Text style={{color: metric === k ? c.gold : c.ink, fontSize: 16}}>{label}</Text>
      </Pressable>)}
  </View>;

  // Day
  const dayStat = useMemo(() => {
    const k = dayKey > p.todayKey ? p.todayKey : dayKey;
    const isToday = k === p.todayKey;
    return lastNDays({...inp, todayKey: k, todayJap: isToday ? p.todayJap : 0, todayNote: isToday ? p.todayNote : p.days[k]?.note}, goals, 1)[0];
  }, [dayKey, inp, goals, p.todayKey, p.todayJap, p.todayNote, p.days]);
  const dayView = <>
    <Pager title={dayStat.date === p.todayKey ? L("आज", "Today") : fmt(dayStat.date, {weekday: "long", day: "numeric", month: "long"})}
      onPrev={() => setDayKey(addDays(dayStat.date, -1))} onNext={() => setDayKey(addDays(dayStat.date, 1))} canNext={dayStat.date < p.todayKey}
      prevLabel={L("पिछला दिन", "Previous day")} nextLabel={L("अगला दिन", "Next day")}/>
    <View style={{alignItems: "center"}}>
      <DoubleRing size={170} dhyan={dayStat.minutes / p.dhyanGoal} jap={dayStat.jap / p.japGoal}>
        <Text style={{color: TEAL, fontFamily: DISPLAY, fontSize: 40, lineHeight: 46}}>{dayStat.minutes}</Text>
        <Text style={{color: BLUE, fontSize: 22}}>{en(dayStat.jap)}</Text>
      </DoubleRing>
    </View>
    <View style={{flexDirection: "row", marginTop: 20}}>
      {[[mins(dayStat.minutes), L("ध्यान", "Dhyan"), dayStat.sessions + L(" सत्र", " sessions"), dayStat.dhyanMet, TEAL],
        [en(dayStat.jap), L("जाप", "Jap"), en(Math.floor(dayStat.jap / Math.max(1, p.malaSize))) + L(" माला", " malas"), dayStat.japMet, BLUE]].map(([v, l, sub, met, col]) =>
        <View key={String(l)} style={{flex: 1, alignItems: "center"}}>
          <Text style={{color: col as string, fontFamily: DISPLAY, fontSize: 24}}>{v as string}</Text>
          <Text style={{color: c.ink, fontSize: 15, marginTop: 2}}>{l as string}{met ? " ✓" : ""}</Text>
          <Text style={{color: c.muted, fontSize: 13, marginTop: 2}}>{sub as string}</Text>
        </View>)}
    </View>
    {!!dayStat.note && <Text style={{color: c.muted, marginTop: 16, textAlign: "center"}}>✎ {dayStat.note}</Text>}
  </>;

  // Week
  const weekLabels = week.days.map(d => fmt(d.date, {weekday: "short"}));
  const todayIndex = week.days.findIndex(d => d.date === p.todayKey);
  const weekTotal = metric === "dhyan" ? mins(week.totalMinutes) : en(week.totalJap) + L(" जाप", " jap");
  const weekView = <>
    <Pager title={range(week.start, week.end)}
      sub={<View style={{flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4}}><Ionicons name={metric === "dhyan" ? "timer-outline" : "ellipse-outline"} size={16} color={color}/><Text style={{color: c.muted, fontSize: 15}}>{weekTotal}</Text></View>}
      onPrev={() => setWeekOffset(o => o - 1)} onNext={() => setWeekOffset(o => Math.min(0, o + 1))} canNext={weekOffset < 0}
      prevLabel={L("पिछला सप्ताह", "Previous week")} nextLabel={L("अगला सप्ताह", "Next week")}/>
    <WeekBars values={week.days.map(val)} goal={goalOf} color={color} labels={weekLabels} highlight={todayIndex >= 0 ? todayIndex : undefined}
      onPick={i => !week.days[i].future && openDay(week.days[i].date)}
      a11y={(metric === "dhyan" ? L("सप्ताह का ध्यान: ", "Dhyan this week: ") : L("सप्ताह का जाप: ", "Jap this week: ")) + week.days.map(d => fmt(d.date, {weekday: "short"}) + " " + en(val(d))).join(", ")}/>
    {metricToggle}
    <View style={{borderTopWidth: 1, borderColor: c.line}}>
      {week.days.filter(d => !d.future).map(d => <Pressable key={d.date} accessibilityRole="button" onPress={() => openDay(d.date)}
        style={{flexDirection: "row", alignItems: "center", paddingVertical: 16}}>
        <View style={{flex: 1}}>
          <Text style={{color: c.muted, fontSize: 15}}>{fmt(d.date, {weekday: "long", day: "numeric", month: "long"})}</Text>
          <Text style={{color: c.ink, fontSize: 20, marginTop: 4}}>{valueText(val(d))}</Text>
          {val(d) >= goalOf * 2 && <Text style={{color: color, fontSize: 14, marginTop: 2}}>{L("लक्ष्य से दोगुना", "Twice the goal")}</Text>}
        </View>
        {metLabel(d) && <View style={{width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: dark ? "rgba(111,208,140,0.14)" : "#E6F2E3"}}>
          <Ionicons name="checkmark" size={28} color={metric === "dhyan" ? TEAL : dark ? BLUE : MET}/>
        </View>}
      </Pressable>)}
    </View>
  </>;

  // Month: bubble calendar sized by the day's value
  const monthTitle = new Date(month.year, month.month, 1).toLocaleDateString(locale, {month: "long", year: "numeric"});
  const monthMax = Math.max(goalOf, ...month.days.map(val), 1);
  const monthTotal = metric === "dhyan" ? mins(month.totalMinutes) : en(month.totalJap) + L(" जाप", " jap");
  const weekdayNames = Array.from({length: 7}, (_, i) => new Date(2026, 11, 7 + i).toLocaleDateString(locale, {weekday: "short"}));
  const todayCol = (parse(p.todayKey).getDay() + 6) % 7;
  const bubble = (d: DayStat | null, i: number) => {
    if (!d) return <View key={i} style={{flex: 1, height: 50}}/>;
    const v = d.future ? 0 : val(d);
    const size = v > 0 ? Math.round(18 + 30 * Math.sqrt(v / monthMax)) : 0;
    const met = metLabel(d);
    return <Pressable key={d.date} accessibilityRole="button" disabled={d.future}
      accessibilityLabel={fmt(d.date, {day: "numeric", month: "long"}) + ": " + en(d.jap) + L(" जाप, ", " jap, ") + d.minutes + L(" मिनट ध्यान", " min dhyan")}
      onPress={() => openDay(d.date)} style={{flex: 1, height: 50, alignItems: "center", justifyContent: "center"}}>
      {size > 0 && <View style={{position: "absolute", width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: met ? 0.85 : 0.35}}/>}
      <Text style={{color: d.future ? c.muted : size > 0 ? (dark ? "#FFFFFF" : met ? "#FFFFFF" : c.ink) : c.ink, fontSize: 16, opacity: d.future ? 0.6 : 1}}>{Number(d.date.slice(8, 10))}</Text>
    </Pressable>;
  };
  const monthView = <>
    <Pager title={monthTitle}
      sub={<View style={{flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4}}><Ionicons name={metric === "dhyan" ? "timer-outline" : "ellipse-outline"} size={16} color={color}/><Text style={{color: c.muted, fontSize: 15}}>{monthTotal}</Text></View>}
      onPrev={() => setMonthOffset(o => o - 1)} onNext={() => setMonthOffset(o => Math.min(0, o + 1))} canNext={monthOffset < 0}
      prevLabel={L("पिछला महीना", "Previous month")} nextLabel={L("अगला महीना", "Next month")}/>
    {calendarGrid(month.days).map((row, r) => <View key={r} style={{flexDirection: "row", marginBottom: 6}}>{row.map((d, i) => bubble(d, i))}</View>)}
    <View style={{flexDirection: "row", marginTop: 10}}>
      {weekdayNames.map((w, i) => <Text key={i} numberOfLines={1} style={{flex: 1, textAlign: "center", color: monthOffset === 0 && i === todayCol ? c.ink : c.muted, fontSize: 14}}>{w}</Text>)}
    </View>
    {metricToggle}
    <View style={{borderTopWidth: 1, borderColor: c.line}}>
      {weeksOfMonth(month.days).map(w => {
        const v = metric === "dhyan" ? w.minutes : w.jap;
        const target = goalOf * 7;
        return <View key={w.start} style={{paddingVertical: 16}}>
          <Text style={{color: c.muted, fontSize: 15}}>{fmt(w.start, {day: "numeric", month: "long"}) + " – " + fmt(w.end, {day: "numeric", month: "long"})}</Text>
          <Text style={{color: c.ink, fontSize: 20, marginTop: 4}}>{valueText(v)}</Text>
          {v >= target && <Text style={{color, fontSize: 14, marginTop: 2}}>{L("साप्ताहिक लक्ष्य पूरा", "Weekly target met")}</Text>}
        </View>;
      })}
    </View>
  </>;

  // Year: twelve monthly bars (tap one to open that month) and a month-by-month list
  const yearData = yearTrend(inp, goals, yearOffset);
  const nowMonth = parse(p.todayKey);
  const monthLabels = yearData.months.map(m => new Date(yearData.year, m.month, 1).toLocaleDateString(locale, {month: "narrow"}));
  const yearVal = (m: {jap: number; minutes: number}) => (metric === "dhyan" ? m.minutes : m.jap);
  const yearTotal = metric === "dhyan" ? mins(yearData.totalMinutes) : en(yearData.totalJap) + L(" जाप", " jap");
  const openMonth = (m: number) => {setMonthOffset((yearData.year - nowMonth.getFullYear()) * 12 + (m - nowMonth.getMonth())); setView("month");};
  const yearView = <>
    <Pager title={String(yearData.year)}
      sub={<View style={{flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4}}><Ionicons name={metric === "dhyan" ? "timer-outline" : "ellipse-outline"} size={16} color={color}/><Text style={{color: c.muted, fontSize: 15}}>{yearTotal}</Text></View>}
      onPrev={() => setYearOffset(o => o - 1)} onNext={() => setYearOffset(o => Math.min(0, o + 1))} canNext={yearOffset < 0}
      prevLabel={L("पिछला वर्ष", "Previous year")} nextLabel={L("अगला वर्ष", "Next year")}/>
    <WeekBars values={yearData.months.map(yearVal)} goal={goalOf * 30} color={color} labels={monthLabels}
      highlight={yearOffset === 0 ? nowMonth.getMonth() : undefined}
      onPick={i => !yearData.months[i].future && openMonth(i)}
      a11y={(metric === "dhyan" ? L("वर्ष का ध्यान: ", "Dhyan this year: ") : L("वर्ष का जाप: ", "Jap this year: ")) + yearData.months.filter(m => !m.future).map(m => new Date(yearData.year, m.month, 1).toLocaleDateString(locale, {month: "short"}) + " " + en(yearVal(m))).join(", ")}/>
    {metricToggle}
    <View style={{flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 8}}>
      <View style={{flex: 1, minWidth: 120}}><Text style={{color: c.ink, fontSize: 20}}>{(metric === "dhyan" ? yearData.dhyanMetDays : yearData.japMetDays) + " / " + yearData.countedDays}</Text><Text style={{color: c.muted, fontSize: 13}}>{L("दिन लक्ष्य पूरा", "days goal met")}</Text></View>
      {yearData.bestMonth && <View style={{flex: 1, minWidth: 120}}><Text style={{color: c.ink, fontSize: 20}}>{new Date(yearData.year, yearData.bestMonth.month, 1).toLocaleDateString(locale, {month: "long"})}</Text><Text style={{color: c.muted, fontSize: 13}}>{L("सबसे अच्छा महीना (जाप)", "best month (jap)")}</Text></View>}
    </View>
    <View style={{borderTopWidth: 1, borderColor: c.line}}>
      {yearData.months.filter(m => !m.future && (m.jap > 0 || m.minutes > 0)).reverse().map(m => <Pressable key={m.key} accessibilityRole="button" onPress={() => openMonth(m.month)} style={{paddingVertical: 14}}>
        <Text style={{color: c.muted, fontSize: 15}}>{new Date(yearData.year, m.month, 1).toLocaleDateString(locale, {month: "long", year: "numeric"})}</Text>
        <Text style={{color: c.ink, fontSize: 20, marginTop: 4}}>{valueText(yearVal(m))}</Text>
        <Text style={{color, fontSize: 13, marginTop: 2}}>{(metric === "dhyan" ? m.dhyanMetDays : m.japMetDays) + L(" दिन लक्ष्य पूरा", " days goal met")}</Text>
      </Pressable>)}
    </View>
  </>;

  return <>
    {summary}
    <Text accessibilityRole="header" style={{color: c.ink, fontFamily: DISPLAY, fontSize: 22, marginTop: 10, marginBottom: 6}}>{L("मेरी साधना", "My activity")}</Text>
    {tabs}
    {view === "day" ? dayView : view === "week" ? weekView : view === "month" ? monthView : yearView}
  </>;
}
