import React, {useMemo, useState} from "react";
import {View} from "react-native";
import Svg, {Circle, Line, Polyline, Rect} from "react-native-svg";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import {Text} from "../components/AppText";
import {dayKey, en} from "../core/calculations";
import {habitImpacts, longTrend, usualRange, type Impact, type LongTrend, type Measure} from "../core/insights";
import {compactJap, type DayStat} from "../core/trends";
import {Card, Chip} from "./components";
import {DATA, DISPLAY, useTheme} from "./theme";

type Props = {
  language: "hi" | "en";
  /** Last 90 days ending today, oldest first. */
  days: DayStat[];
  japSessions: {start: number; jap: number}[];
};

const WEEKDAYS_HI = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function Sparkline({values, color, width = 120, height = 34}: {values: number[]; color: string; width?: number; height?: number}) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * (width - 6) + 3},${height - 4 - (v / max) * (height - 8)}`).join(" ");
  const last = pts.split(" ").pop()!.split(",").map(Number);
  return <Svg width={width} height={height}>
    <Polyline points={pts} fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round"/>
    <Circle cx={last[0]} cy={last[1]} r={3.5} fill={color}/>
  </Svg>;
}

/**
 * Insights at the top of Trends: long-term trend (K), what helps your sadhana (J), your usual range (L).
 * Everything comes from the user's own history on the phone; each block says "still learning" until it has enough days.
 */
export default function Insights(p: Props) {
  const {c, dark} = useTheme();
  const hi = p.language === "hi";
  const L = (h: string, e: string) => (hi ? h : e);
  const JAP = dark ? DATA.japDark : DATA.jap;
  const DHYAN = dark ? DATA.dhyanDark : DATA.dhyan;
  const MET = dark ? DATA.metDark : DATA.met;
  const [rangeOf, setRangeOf] = useState<Measure>("jap");

  const japTrend = useMemo(() => longTrend(p.days, "jap"), [p.days]);
  const dhyanTrend = useMemo(() => longTrend(p.days, "minutes"), [p.days]);
  const impacts = useMemo(() => habitImpacts(p.days, p.japSessions, t => dayKey(new Date(t))), [p.days, p.japSessions]);
  const range = useMemo(() => usualRange(p.days, rangeOf), [p.days, rangeOf]);

  const amount = (m: Measure, v: number) => (m === "jap" ? en(Math.round(v)) + L(" जाप", " jap") : Math.round(v) + L(" मिनट", " min"));

  /* ---------- K: long trends ---------- */
  const trendRow = (m: Measure, t: LongTrend, color: string) => {
    const name = m === "jap" ? L("रोज़ का जाप", "Daily jap") : L("रोज़ का ध्यान", "Daily dhyan");
    const icon = t.direction === "up" ? "trending-up" : t.direction === "down" ? "trending-down" : t.direction === "steady" ? "trending-neutral" : "progress-clock";
    const headline = t.direction === "learning" ? L("अभी सीख रहे हैं", "Still learning")
      : t.direction === "up" ? L("बढ़ रहा है", "is rising") : t.direction === "down" ? L("थोड़ा कम हुआ है", "has eased off") : L("स्थिर है", "is steady");
    const detail = t.direction === "learning"
      ? L("3 सप्ताह की साधना के बाद यहाँ आपका रुझान दिखेगा।", "Your trend appears after 3 weeks of sadhana.")
      : t.earlierAvg > 0 && t.direction !== "steady"
        ? amount(m, t.earlierAvg) + " → " + amount(m, t.recentAvg) + L(" औसत प्रतिदिन", " a day on average")
        : L("लगभग ", "About ") + amount(m, t.recentAvg) + L(" प्रतिदिन", " a day");
    return <View key={m} accessible accessibilityLabel={name + " " + headline + ". " + detail} style={{flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12}}>
      <View style={{width: 40, height: 40, borderRadius: 20, backgroundColor: c.soft, alignItems: "center", justifyContent: "center"}}>
        <MaterialCommunityIcons name={icon} size={22} color={color}/>
      </View>
      <View style={{flex: 1}}>
        <Text style={{color: c.ink, fontSize: 16, fontWeight: "600"}}>{t.direction === "learning" ? name + " · " + headline : name + " " + headline}</Text>
        <Text style={{color: c.muted, fontSize: 13, marginTop: 1}}>{detail}</Text>
      </View>
      {t.direction !== "learning" && <Sparkline values={t.weekly} color={color} width={92}/>}
    </View>;
  };
  const trends = <Card>
    <Text accessibilityRole="header" style={{color: c.ink, fontFamily: DISPLAY, fontSize: 20}}>{L("रुझान", "Trends")}</Text>
    <Text style={{color: c.muted, fontSize: 13}}>{L("पिछले 30 दिन, उससे पहले के 30 दिनों की तुलना में", "Last 30 days compared with the 30 before")}</Text>
    {trendRow("jap", japTrend, JAP)}
    <View style={{height: 1, backgroundColor: c.line}}/>
    {trendRow("minutes", dhyanTrend, DHYAN)}
  </Card>;

  /* ---------- J: what helps ---------- */
  const impactText = (x: Impact): {title: string; big: string; good: boolean; sub: string} => {
    switch (x.kind) {
      case "dhyanFirst": return x.liftPct > 0
        ? {title: L("जिन दिनों आप ध्यान करते हैं, उस दिन जाप", "On days you also meditate, you chant"), big: "+" + x.liftPct + "%", good: true, sub: amount("jap", x.withAvg) + L(" बनाम ", " vs ") + amount("jap", x.withoutAvg)}
        : {title: L("ध्यान वाले दिनों में जाप कम रहता है", "On meditation days you chant less"), big: x.liftPct + "%", good: false, sub: L("दोनों के लिए समय बाँटकर देखें", "Try setting aside time for both")};
      case "earlyStart": return x.diff > 0
        ? {title: L("सुबह 7 बजे से पहले शुरू करने पर", "Starting before 7 am"), big: "+" + compactJap(x.diff) + L(" जाप", " jap"), good: true, sub: amount("jap", x.earlyAvg) + L(" बनाम ", " vs ") + amount("jap", x.lateAvg)}
        : {title: L("देर से शुरू करने वाले दिन अधिक जाप", "Later starts go with more jap"), big: "+" + compactJap(-x.diff) + L(" जाप", " jap"), good: true, sub: L("आपकी लय दिन में बाद में बनती है", "Your rhythm builds later in the day")};
      case "bestWeekday": return {title: L("आपका सबसे अच्छा दिन", "Your strongest day"), big: (hi ? WEEKDAYS_HI : WEEKDAYS_EN)[x.weekday], good: true, sub: "+" + x.liftPct + L("% आपके औसत से", "% above your average")};
      case "weakWeekday": return {title: L("यहाँ थोड़ा और हो सकता है", "Room to grow"), big: (hi ? WEEKDAYS_HI : WEEKDAYS_EN)[x.weekday], good: false, sub: x.liftPct + L("% आपके औसत से — एक छोटा लक्ष्य रखें", "% below your average — try a small goal")};
      case "goalStreak": return {title: L("लक्ष्य पूरा होने के अगले दिन जाप", "The day after you meet your goal, you chant"), big: "+" + x.liftPct + "%", good: true, sub: L("एक अच्छा दिन अगले को आसान बनाता है", "One good day makes the next one easier")};
    }
  };
  const helps = <Card>
    <Text accessibilityRole="header" style={{color: c.ink, fontFamily: DISPLAY, fontSize: 20}}>{L("आपकी साधना में क्या मदद करता है", "What helps your sadhana")}</Text>
    <Text style={{color: c.muted, fontSize: 13}}>{L("आपके अपने पिछले 90 दिनों से", "From your own last 90 days")}</Text>
    {impacts.length === 0
      ? <View style={{flexDirection: "row", gap: 12, alignItems: "center", marginTop: 14}}>
        <MaterialCommunityIcons name="lightbulb-on-outline" size={24} color={c.gold}/>
        <Text style={{flex: 1, color: c.muted, fontSize: 14, lineHeight: 21}}>{L(
          "कम से कम 2 सप्ताह की साधना के बाद यहाँ आपकी आदतों के पैटर्न दिखेंगे — जैसे ध्यान या सुबह जल्दी शुरू करने का असर।",
          "After about 2 weeks of sadhana, patterns from your habits appear here — such as how meditation or an early start affects your jap.")}</Text>
      </View>
      : impacts.slice(0, 3).map((x, i) => {
        const t = impactText(x);
        return <View key={x.kind} accessible accessibilityLabel={t.title + " " + t.big + ". " + t.sub}
          style={{marginTop: i === 0 ? 14 : 10, padding: 14, borderRadius: 16, backgroundColor: c.surface2}}>
          <Text style={{color: c.ink, fontSize: 14}}>{t.title}</Text>
          <Text style={{color: t.good ? MET : c.gold, fontFamily: DISPLAY, fontSize: 26, marginTop: 2}}>{t.big}</Text>
          <Text style={{color: c.muted, fontSize: 13}}>{t.sub}</Text>
        </View>;
      })}
    {impacts.length > 0 && <Text style={{color: c.muted, fontSize: 12, marginTop: 10}}>{L("ये आपके अपने आँकड़ों के पैटर्न हैं, पक्के कारण नहीं।", "These are patterns in your own data, not proven causes.")}</Text>}
  </Card>;

  /* ---------- L: usual range ---------- */
  const W = 300, H = 120, top = 10, bottom = 22;
  const color = rangeOf === "jap" ? JAP : DHYAN;
  const maxV = Math.max(range.high * 1.25, ...range.recent.map(r => r.value), 1);
  const y = (v: number) => top + (1 - v / maxV) * (H - top - bottom);
  const step = (W - 20) / Math.max(1, range.recent.length - 1);
  const rangeSentence = !range.ready
    ? L("लगभग एक सप्ताह की साधना के बाद आपकी सामान्य सीमा यहाँ दिखेगी।", "Your usual range appears after about a week of sadhana.")
    : range.todayPosition === "above" ? L("आज आप अपनी सामान्य सीमा से ऊपर हैं। सुंदर!", "Today you're above your usual range. Beautiful!")
      : range.todayPosition === "within" ? L("आज आप अपनी सामान्य सीमा में हैं — स्थिर और सहज।", "Today you're within your usual range — steady and easy.")
        : range.todayPosition === "below" ? L("आज अब तक हल्का दिन है, और यह ठीक है। थोड़ा-सा भी नाम गिना जाता है।", "A lighter day so far, and that's okay. Even a little naam counts.")
          : L("आज अभी शुरू नहीं हुआ — जब मन हो, एक माला से शुरू करें।", "Today hasn't started yet — begin with one mala whenever you're ready.");
  const usual = <Card>
    <Text accessibilityRole="header" style={{color: c.ink, fontFamily: DISPLAY, fontSize: 20}}>{L("आपकी सामान्य सीमा", "Your usual range")}</Text>
    <Text style={{color: c.muted, fontSize: 13}}>{range.ready ? L("सामान्य: ", "Usual: ") + amount(rangeOf, range.low) + " – " + amount(rangeOf, range.high) : L("पिछले 14 दिन", "Last 14 days")}</Text>
    <View style={{flexDirection: "row", gap: 8, marginTop: 12}}>
      <Chip label={L("जाप", "Jap")} active={rangeOf === "jap"} onPress={() => setRangeOf("jap")}/>
      <Chip label={L("ध्यान", "Dhyan")} active={rangeOf === "minutes"} onPress={() => setRangeOf("minutes")}/>
    </View>
    <View accessible accessibilityLabel={rangeSentence} style={{alignItems: "center", marginTop: 10}}>
      <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
        {range.ready && <Rect x={0} y={y(range.high)} width={W} height={Math.max(4, y(range.low) - y(range.high))} rx={8} fill={color} opacity={0.14}/>}
        <Line x1={0} x2={W} y1={H - bottom} y2={H - bottom} stroke={c.line} strokeWidth={1}/>
        {range.recent.map((r, i) => {
          const isToday = i === range.recent.length - 1;
          const above = range.ready && r.value > range.high;
          const below = range.ready && r.value > 0 && r.value < range.low;
          const fill = r.value <= 0 ? c.line : above ? MET : below ? c.muted : color;
          return <Circle key={r.date} cx={10 + i * step} cy={r.value > 0 ? y(r.value) : H - bottom} r={isToday ? 7 : 4.5} fill={fill} stroke={isToday ? c.surface : "none"} strokeWidth={2}/>;
        })}
      </Svg>
    </View>
    <Text style={{color: c.ink, fontSize: 15, lineHeight: 22, marginTop: 4}}>{rangeSentence}</Text>
  </Card>;

  return <>{trends}{helps}{usual}</>;
}
