import {achievements, historyMonths} from "./history";

const day = (date: string, jap: number, extra = {}) => ({date, jap, malas: Math.floor(jap / 108), note: "", milestones: [], ...extra});
const at = (iso: string) => new Date(iso + "T07:00:00").getTime();

describe("history", () => {
  it("groups days by month, newest first, with today, notes and session counts", () => {
    const days = {"2026-11-30": day("2026-11-30", 500), "2026-12-01": day("2026-12-01", 0, {note: "fever"}), "2026-12-02": day("2026-12-02", 108, {sec: 600}), "2026-12-03": day("2026-12-03", 0), "2027-01-01": day("2027-01-01", 9)};
    const sessions = [{id: "a", start: at("2026-12-02"), end: 0, activeSec: 60, jap: 50, naam: "ram"}, {id: "b", start: at("2026-12-02"), end: 0, activeSec: 60, jap: 58, naam: "ram"}];
    const months = historyMonths(days, {date: "2026-12-09", jap: 216, malas: 2, sec: 900, note: ""}, sessions);
    expect(months.map(m => m.key)).toEqual(["2026-12", "2026-11"]);
    expect(months[0].days.map(d => d.date)).toEqual(["2026-12-09", "2026-12-02", "2026-12-01"]);
    expect(months[0]).toMatchObject({jap: 324, activeDays: 2});
    expect(months[0].days[1]).toMatchObject({sec: 600, sessions: 2});
    expect(months[0].days[2].note).toBe("fever");
  });
  it("is empty for a new user", () => {
    expect(historyMonths({}, {date: "2026-12-09", jap: 0, malas: 0, sec: 0, note: ""})).toEqual([]);
  });
});

describe("achievements", () => {
  const base = {totalJap: 0, todayKey: "2026-12-09", todayJap: 0, malaSize: 108, streak: 0, days: {}, milestoneHistory: [], japSessions: []};
  const find = (list: ReturnType<typeof achievements>, id: string) => list.find(a => a.id === id)!;
  it("shows progress toward the next goal for a new user", () => {
    const list = achievements({...base, totalJap: 504, todayJap: 504});
    expect(find(list, "total-1008")).toMatchObject({earned: false, value: 504, date: null});
    expect(list.filter(a => a.earned)).toHaveLength(0);
  });
  it("dates total milestones from daily records, using recorded milestones when present", () => {
    const days = {"2026-12-07": day("2026-12-07", 600), "2026-12-08": day("2026-12-08", 600)};
    const list = achievements({...base, totalJap: 11_500, todayJap: 300, days, milestoneHistory: [{total: 10_000, date: "2026-11-01"}]});
    // 10,000 jap before the first record: 1,008 was earned before history began (date unknown).
    expect(find(list, "total-1008")).toMatchObject({earned: true, date: null});
    expect(find(list, "total-10000").date).toBe("2026-11-01");
    const fresh = achievements({...base, totalJap: 1200, todayJap: 0, days});
    expect(find(fresh, "total-1008").date).toBe("2026-12-08");
  });
  it("awards big days, malas in a day and streaks with the first date reached", () => {
    const days: Record<string, ReturnType<typeof day>> = {};
    for (let i = 1; i <= 8; i++) { const k = "2026-12-0" + i; days[k] = day(k, i === 3 ? 12_000 : 108); }
    const list = achievements({...base, totalJap: 20_000, days, todayKey: "2026-12-09", streak: 8});
    expect(find(list, "day-10000")).toMatchObject({earned: true, date: "2026-12-03"});
    expect(find(list, "day-20000").earned).toBe(false);
    expect(find(list, "malas-108")).toMatchObject({earned: true, date: "2026-12-03"});
    expect(find(list, "streak-7")).toMatchObject({earned: true, date: "2026-12-07"});
    expect(find(list, "streak-21")).toMatchObject({earned: false, value: 8});
  });
  it("counts jap sessions", () => {
    const s = (i: number) => ({id: "s" + i, start: at("2026-12-0" + (i + 1)), end: 0, activeSec: 60, jap: 1, naam: "ram"});
    const list = achievements({...base, japSessions: [s(3), s(1), s(2)]});
    expect(find(list, "session-1")).toMatchObject({earned: true, date: "2026-12-02"});
    expect(find(list, "session-10")).toMatchObject({earned: false, value: 3});
  });
});
