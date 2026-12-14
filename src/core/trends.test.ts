import {yearTrend, lastNDays, weeksOfMonth, calendarGrid, changePct, compactJap, minutesByDay, monthTrend, normalizeJapGoal, weekStart, weekTrend} from "./trends";

const at = (k: string, h = 7) => new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)), h).getTime();
const rec = (date: string, jap: number, note = "") => ({date, jap, malas: 0, note, milestones: []});
const goals = {jap: 10_000, dhyan: 24};
// Sunday 13 Dec 2026 is "today".
const inp = {
  todayKey: "2026-12-13", todayJap: 4_000, todayNote: "aaj",
  days: {"2026-12-07": rec("2026-12-07", 10_800), "2026-12-08": rec("2026-12-08", 9_999), "2026-12-12": rec("2026-12-12", 21_600, "ekadashi"), "2026-11-30": rec("2026-11-30", 5_000), "2026-11-12": rec("2026-11-12", 3_000)},
  sessions: [{start: at("2026-12-07"), minutes: 24}, {start: at("2026-12-07", 19), minutes: 12}, {start: at("2026-12-12"), minutes: 60}, {start: at("2026-12-13"), minutes: 12}, {start: at("2026-12-01"), minutes: -5}]
};

describe("trends", () => {
  it("finds the Monday of a week", () => {
    expect(weekStart("2026-12-13")).toBe("2026-12-07");
    expect(weekStart("2026-12-07")).toBe("2026-12-07");
  });
  it("adds meditation minutes per day and ignores bad sessions", () => {
    const m = minutesByDay(inp.sessions);
    expect(m.get("2026-12-07")).toEqual({minutes: 36, sessions: 2});
    expect(m.has("2026-12-01")).toBe(false);
  });
  it("summarises this week against the goals, including today's live count", () => {
    const w = weekTrend(inp, goals, 0);
    expect(w.start).toBe("2026-12-07");
    expect(w.days.map(d => d.jap)).toEqual([10_800, 9_999, 0, 0, 0, 21_600, 4_000]);
    expect(w.totalJap).toBe(46_399);
    expect(w.japMetDays).toBe(2);
    expect(w.dhyanMetDays).toBe(2);
    expect(w.totalMinutes).toBe(108);
    expect(w.bestJapDay?.date).toBe("2026-12-12");
    expect(w.days[6].note).toBe("aaj");
    expect(w.previous.totalJap).toBe(5_000);
  });
  it("does not count future days in averages", () => {
    const next = weekTrend({...inp, todayKey: "2026-12-09", todayJap: 0}, goals, 0);
    expect(next.countedDays).toBe(3);
    expect(next.days[6].future).toBe(true);
  });
  it("summarises a month and the month before", () => {
    const m = monthTrend(inp, goals, 0);
    expect(m.key).toBe("2026-12");
    expect(m.days).toHaveLength(31);
    expect(m.countedDays).toBe(13);
    expect(m.totalJap).toBe(46_399);
    expect(m.previous.totalJap).toBe(8_000);
    expect(monthTrend(inp, goals, -1).key).toBe("2026-11");
  });
  it("lays a month out as Monday-first calendar weeks", () => {
    const grid = calendarGrid(monthTrend(inp, goals, 0).days);
    expect(grid[0].slice(0, 2)).toEqual([null, expect.objectContaining({date: "2026-12-01"})]);
    expect(grid.every(w => w.length === 7)).toBe(true);
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
  });
  it("formats and compares numbers", () => {
    expect(changePct(150, 100)).toBe(50);
    expect(changePct(5, 0)).toBeNull();
    expect([950, 1_250, 10_800, 1_05_000].map(compactJap)).toEqual(["950", "1.2k", "10k", "1L"]);
    expect(normalizeJapGoal(500)).toBe(10_000);
    expect(normalizeJapGoal(21_600)).toBe(21_600);
  });
  it("lists the last 7 days ending today", () => {
    const d = lastNDays(inp, goals, 7);
    expect(d.map(x => x.date)).toEqual(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
    expect(d[0].japMet && d[0].dhyanMet).toBe(true);
    expect(d[6].jap).toBe(4_000);
  });
  it("sums a month's days by week, newest first, skipping future days", () => {
    const w = weeksOfMonth(monthTrend(inp, goals, 0).days);
    expect(w[0]).toEqual({start: "2026-12-07", end: "2026-12-13", jap: 46_399, minutes: 108});
    expect(w[1].start).toBe("2026-11-30");
    expect(w.length).toBe(2);
  });
});

describe("year trend", () => {
  it("adds up each month of the year and skips future months", () => {
    const y = yearTrend(inp, goals, 0);
    expect(y.year).toBe(2026);
    expect(y.months[11]).toMatchObject({key: "2026-12", jap: 46_399, japMetDays: 2, countedDays: 13});
    expect(y.months[10].jap).toBe(8_000);
    expect(y.totalJap).toBe(54_399);
    expect(y.bestMonth?.key).toBe("2026-12");
    expect(yearTrend(inp, goals, 1).months.every(m => m.future)).toBe(true);
    // Counting starts at the first active day (12 Nov), not 1 Jan.
    expect(y.countedDays).toBe(19 + 13);
    expect(y.months[0].countedDays).toBe(0);
  });
});
