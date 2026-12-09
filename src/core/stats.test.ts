import {dayTotals, monthSummary, monthTotals, personalRecords} from "./stats";

const days = {
  "2026-11-02": {jap: 1080, malas: 10},
  "2026-11-03": {jap: 540, malas: 5},
  "2026-12-01": {jap: 540, malas: 5},
  "2026-12-02": {jap: 108, malas: 1},
  "2026-12-08": {jap: 2160, malas: 20},
  "2026-12-09": {jap: 0, malas: 0},
  "2026-12-10": {jap: 50, malas: 0}
};
const today = {key: "2026-12-10", jap: 216, malas: 2};
const now = new Date(2026, 11, 10, 12);

describe("statistics", () => {
  it("uses today's live count and ignores empty days", () => {
    const t = dayTotals(days, today);
    expect(t.get("2026-12-10")).toEqual({jap: 216, malas: 2});
    expect(t.has("2026-12-09")).toBe(false);
    expect(dayTotals(days, {key: "2026-12-10", jap: 0, malas: 0}).has("2026-12-10")).toBe(false);
  });
  it("summarises the month with goal completion against elapsed days", () => {
    const m = monthSummary(days, today, now, 540);
    expect([m.jap, m.malas, m.active, m.elapsed, m.goalDays, m.goalPct, m.avgPerDay, m.lastMonth]).toEqual([3024, 28, 4, 10, 2, 20, 302, 1620]);
  });
  it("totals the last 6 months oldest first", () => {
    const mt = monthTotals(days, today, now);
    expect(mt.map(x => x.ym)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(mt.map(x => x.jap)).toEqual([0, 0, 0, 0, 1620, 3024]);
  });
  it("finds personal records", () => {
    const r = personalRecords(days, today, 1);
    expect(r.bestDay).toEqual({key: "2026-12-08", jap: 2160});
    expect(r.mostMalas).toEqual({key: "2026-12-08", malas: 20});
    expect(r.bestWeek).toEqual({start: "2026-12-07", jap: 2376});
    expect(r.bestMonth).toEqual({ym: "2026-12", jap: 3024});
    expect(r.longestStreak).toBe(2);
    expect(r.activeDays).toBe(6);
  });
  it("handles a brand-new user with no history", () => {
    const r = personalRecords({}, {key: "2026-12-10", jap: 0, malas: 0}, 0);
    expect([r.bestDay.jap, r.bestWeek.jap, r.longestStreak, r.activeDays]).toEqual([0, 0, 0, 0]);
    expect(monthSummary({}, {key: "2026-12-10", jap: 0, malas: 0}, now, 540).goalPct).toBe(0);
  });
});
