import {addChantTime, paceJapPerMin, minutesToGoal, formatDuration, weekStartMonday, weekSummary, nextWeeklySummary} from "./pace";

describe("chanting time", () => {
  it("adds short gaps and ignores the first tap and long pauses", () => {
    expect(addChantTime(0, 1000, 0)).toEqual({seconds: 0, lastTapAt: 1000});
    expect(addChantTime(1000, 3000, 0).seconds).toBe(2);
    expect(addChantTime(1000, 1000 + 31000, 10).seconds).toBe(10);
    expect(addChantTime(5000, 4000, 10).seconds).toBe(10);
  });
  it("computes pace and time to goal", () => {
    expect(paceJapPerMin(100, 30)).toBeNull();
    expect(paceJapPerMin(300, 600)).toBe(30);
    expect(minutesToGoal(150, 30)).toBe(5);
    expect(minutesToGoal(0, 30)).toBeNull();
    expect(minutesToGoal(100, null)).toBeNull();
  });
  it("formats durations in both languages", () => {
    expect(formatDuration(20, "en")).toBe("under 1 min");
    expect(formatDuration(18 * 60, "en")).toBe("18 min");
    expect(formatDuration(72 * 60, "en")).toBe("1 h 12 min");
    expect(formatDuration(60 * 60, "hi")).toBe("1 घंटे");
  });
});

describe("weekly summary", () => {
  it("starts the week on Monday", () => {
    expect(weekStartMonday(new Date(2026, 11, 9)).getDate()).toBe(7);
    expect(weekStartMonday(new Date(2026, 11, 13)).getDate()).toBe(7);
    expect(weekStartMonday(new Date(2026, 11, 14)).getDate()).toBe(14);
  });
  it("totals Monday to today using live numbers for today", () => {
    const s = weekSummary({"2026-12-06": {jap: 999}, "2026-12-07": {jap: 108, malas: 1, sec: 300}, "2026-12-08": {jap: 0}}, {key: "2026-12-09", jap: 216, malas: 2, sec: 600}, new Date(2026, 11, 9, 10));
    expect(s).toEqual({jap: 324, malas: 3, sec: 900, active: 2});
  });
  it("schedules the next Sunday 7:30 pm in the future", () => {
    const wed = nextWeeklySummary(new Date(2026, 11, 9, 10));
    expect([wed.getDay(), wed.getDate(), wed.getHours(), wed.getMinutes()]).toEqual([0, 13, 19, 30]);
    const sunLate = nextWeeklySummary(new Date(2026, 11, 13, 20));
    expect(sunLate.getDate()).toBe(20);
    expect(nextWeeklySummary(new Date(2026, 11, 13, 9)).getDate()).toBe(13);
  });
});
