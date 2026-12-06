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
