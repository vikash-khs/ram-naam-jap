import {habitImpacts, longTrend, sinceStart, usualRange} from "./insights";
import {addDays, type DayStat} from "./trends";

const TODAY = "2027-01-02";
/** n days ending today; f(i) gives [jap, minutes] for day i (0 = oldest). */
function days(n: number, f: (i: number, date: string) => [number, number], goal = 10000): DayStat[] {
  return Array.from({length: n}, (_, i) => {
    const date = addDays(TODAY, i - n + 1);
    const [jap, minutes] = f(i, date);
    return {date, jap, minutes, sessions: minutes > 0 ? 1 : 0, note: "", japMet: jap >= goal, dhyanMet: minutes >= 24, future: false};
  });
}
const key = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

describe("sinceStart", () => {
  it("drops the empty days before the first jap or dhyan", () => {
    expect(sinceStart(days(10, i => [i >= 6 ? 100 : 0, 0]))).toHaveLength(4);
    expect(sinceStart(days(5, () => [0, 0]))).toEqual([]);
  });
});

describe("longTrend", () => {
  it("is learning with under 3 weeks of history", () => {
    expect(longTrend(days(90, i => [i >= 80 ? 5000 : 0, 0]), "jap").direction).toBe("learning");
  });
  it("sees jap rising: last 30 days vs the 30 before", () => {
    const t = longTrend(days(90, i => [i < 59 ? 6000 : 9000, 0]), "jap");
    expect(t.direction).toBe("up");
    expect(Math.round(t.earlierAvg)).toBe(6000);
    expect(Math.round(t.recentAvg)).toBe(9000);
    expect(t.changePct).toBe(50);
    expect(t.weekly.length).toBe(13);
  });
  it("calls a small change steady and a drop 'down'", () => {
    expect(longTrend(days(90, i => [i < 59 ? 10000 : 10500, 0]), "jap").direction).toBe("steady");
    expect(longTrend(days(90, i => [0, i < 59 ? 40 : 20]), "minutes").direction).toBe("down");
  });
  it("ignores today, which is still in progress", () => {
    const t = longTrend(days(90, (i) => [i === 89 ? 0 : 8000, 0]), "jap");
    expect(t.direction).toBe("steady");
  });
});

describe("usualRange", () => {
  it("needs a week of active days", () => {
    expect(usualRange(days(30, i => [i > 25 ? 1000 : 0, 0]), "jap").ready).toBe(false);
  });
  it("finds the middle half and places today", () => {
    const base = days(31, i => [i === 30 ? 20000 : 8000 + (i % 5) * 1000, 0]);
    const r = usualRange(base, "jap");
    expect(r.ready).toBe(true);
    expect(r.low).toBe(9000);
    expect(r.high).toBe(11000);
    expect(r.todayPosition).toBe("above");
    expect(r.recent).toHaveLength(14);
    expect(usualRange(days(31, i => [i === 30 ? 3000 : 10000, 0]), "jap").todayPosition).toBe("below");
    expect(usualRange(days(31, i => [i === 30 ? 0 : 10000, 0]), "jap").todayPosition).toBe("none");
  });
});

describe("habitImpacts", () => {
  it("says nothing with under 2 weeks", () => {
    expect(habitImpacts(days(10, () => [10000, 20]), [], key)).toEqual([]);
  });
  it("finds that meditation days go with more jap", () => {
    const d = days(40, i => (i % 2 ? [12000, 24] : [8000, 0]));
    const x = habitImpacts(d, [], key).find(k => k.kind === "dhyanFirst");
    expect(x).toBeDefined();
    if (x?.kind === "dhyanFirst") expect(x.liftPct).toBe(50);
  });
  it("finds the early-start effect from jap session start times", () => {
    const d = days(30, i => [i % 2 ? 12000 : 9000, 0]);
    const sessions = d.slice(0, -1).map((s, i) => {
      const [y, m, dd] = s.date.split("-").map(Number);
      return {start: new Date(y, m - 1, dd, i % 2 ? 5 : 9, 30).getTime(), jap: s.jap};
    });
    const x = habitImpacts(d, sessions, key).find(k => k.kind === "earlyStart");
    expect(x?.kind === "earlyStart" && x.diff).toBe(3000);
  });
  it("names a strongest weekday and never shows small differences", () => {
    const d = days(43, (_, date) => [new Date(date).getDay() === 6 ? 20000 : 10000, 0]);
    const kinds = habitImpacts(d, [], key).map(k => k.kind);
    expect(kinds).toContain("bestWeekday");
    expect(habitImpacts(days(43, i => [10000 + (i % 2) * 300, 0]), [], key)).toEqual([]);
  });
});
