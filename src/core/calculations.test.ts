import {dayKey,rollDay,milestoneCrossings,targetStats,CRORE} from "./calculations";
describe("date rollover",()=>{
  it("moves to the next local calendar date",()=>expect(rollDay("2026-12-01",new Date(2026,11,2,0,1))).toBe("2026-12-02"));
  it("keeps the same local date",()=>expect(rollDay("2026-12-02",new Date(2026,11,2,23,59))).toBe("2026-12-02"));
  it("formats local day keys",()=>expect(dayKey(new Date(2026,11,2))).toBe("2026-12-02"));
});
describe("5,000-jap celebrations",()=>{
  it("returns every crossed 5,000-name mark",()=>expect(milestoneCrossings(4999,15001)).toEqual([5000,10000,15000]));
  it("ignores an undo or downward change",()=>expect(milestoneCrossings(10000,9999)).toEqual([]));
});
describe("one crore target",()=>{
  it("calculates remaining and projection",()=>{const x=targetStats(0,new Date(2026,11,2),100);expect(x.remaining).toBe(CRORE);expect(x.shortfall).toBe(true);expect(x.neededMalasPerDay).toBeGreaterThan(0)});
  it("caps progress at 100 percent",()=>expect(targetStats(CRORE+10,new Date(2026,11,2),100).percent).toBe(100));
});

import {normalizeReminderTime, shiftReminderTime, formatClock} from "./calculations";
describe("reminder time helpers", () => {
  it("normalizes invalid values to safe defaults", () => {
    expect(normalizeReminderTime(NaN, "x")).toEqual({hour: 5, minute: 0});
    expect(normalizeReminderTime(99, -4)).toEqual({hour: 23, minute: 0});
  });
  it("shifts in 30-minute steps and wraps around midnight", () => {
    expect(shiftReminderTime(5, 0, 30)).toEqual({hour: 5, minute: 30});
    expect(shiftReminderTime(0, 0, -30)).toEqual({hour: 23, minute: 30});
    expect(shiftReminderTime(23, 30, 30)).toEqual({hour: 0, minute: 0});
  });
  it("formats the clock with padding", () => {
    expect(formatClock(5, 0)).toBe("05:00");
  });
});

import {lastNDays, heatLevel} from "./calculations";
describe("heatmap helpers", () => {
  it("returns n days oldest first and uses live todayJap for today", () => {
    const now = new Date(2026, 11, 6);
    const out = lastNDays({"2026-12-05": {jap: 50}, "2026-12-06": {jap: 10}}, 3, now, 40);
    expect(out.map(d => d.key)).toEqual(["2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(out.map(d => d.jap)).toEqual([0, 50, 40]);
  });
  it("buckets progress against the goal", () => {
    expect(heatLevel(0, 100)).toBe(0);
    expect(heatLevel(10, 100)).toBe(1);
    expect(heatLevel(60, 100)).toBe(2);
    expect(heatLevel(100, 100)).toBe(3);
  });
});

import {longestStreak, averageActive} from "./calculations";
describe("streak helpers", () => {
  it("finds the longest consecutive run including today", () => {
    const days = {"2026-12-01": {jap: 5}, "2026-12-02": {jap: 5}, "2026-12-03": {jap: 0}, "2026-12-04": {jap: 9}, "2026-12-05": {jap: 9}};
    expect(longestStreak(days, "2026-12-06", 1)).toBe(3);
    expect(longestStreak({}, "2026-12-06", 0)).toBe(0);
  });
  it("averages only active days", () => {
    expect(averageActive([{jap: 0}, {jap: 100}, {jap: 200}])).toBe(150);
    expect(averageActive([{jap: 0}])).toBe(0);
  });
});

import {clampGoal, malasRemaining, GOAL_PRESETS} from "./calculations";
describe("goal helpers", () => {
  it("clamps goals to 1..1000 so beginners can choose small goals", () => {
    expect(clampGoal(0)).toBe(1);
    expect(clampGoal(-5)).toBe(1);
    expect(clampGoal(5000)).toBe(1000);
    expect(clampGoal(10.4)).toBe(10);
    expect(GOAL_PRESETS[0]).toBe(1);
  });
  it("computes remaining malas", () => {
    expect(malasRemaining(0, 5, 108)).toBe(5);
    expect(malasRemaining(110, 5, 108)).toBe(4);
    expect(malasRemaining(540, 5, 108)).toBe(0);
    expect(malasRemaining(1000, 5, 108)).toBe(0);
  });
});

import {dayBadgeCounts, newDayBadges, nextDayBadge, badgeLabel, nextStreakReminder} from "./calculations";
describe("big day badges", () => {
  it("counts days reaching each threshold, including today live", () => {
    const counts = dayBadgeCounts({"2026-12-01": {jap: 12000}, "2026-12-02": {jap: 31000}, "2026-12-08": {jap: 100}}, "2026-12-08", 52000);
    expect(counts[10000]).toBe(3);
    expect(counts[30000]).toBe(2);
    expect(counts[50000]).toBe(1);
  });
  it("detects newly earned badges, including several at once", () => {
    expect(newDayBadges(9990, 10010)).toEqual([10000]);
    expect(newDayBadges(9000, 21000)).toEqual([10000, 20000]);
    expect(newDayBadges(10010, 10020)).toEqual([]);
  });
  it("reports the next badge and labels", () => {
    expect(nextDayBadge(4000)).toEqual({threshold: 10000, remaining: 6000});
    expect(nextDayBadge(50000)).toBeNull();
    expect(badgeLabel(20000)).toBe("20K");
  });
});
describe("streak reminder timing", () => {
  it("fires this evening only when nothing is chanted yet", () => {
    const morning = new Date(2026, 11, 8, 9, 0);
    expect(nextStreakReminder(morning, 0).getDate()).toBe(8);
    expect(nextStreakReminder(morning, 5).getDate()).toBe(9);
    const late = new Date(2026, 11, 8, 21, 0);
    expect(nextStreakReminder(late, 0).getDate()).toBe(9);
    expect(nextStreakReminder(late, 0).getHours()).toBe(20);
  });
});
