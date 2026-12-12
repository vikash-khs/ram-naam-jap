import {addJap, reachesGoal, removeJap} from "./japCount";
import {initialData, type AppData} from "./storage";
jest.mock("@react-native-async-storage/async-storage", () => ({__esModule: true, default: {getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn()}}));

const base = (): AppData => ({...initialData("2026-12-08"), todayKey: "2026-12-08", lastActive: "2026-12-07", streak: 4, malaSize: 108, naam: "ram"});
const note = (t: number) => "🙏 " + t;

describe("addJap", () => {
  it("adds a single tap like before", () => {
    const d = addJap(base(), 1, "2026-12-07", note);
    expect(d.totalJap).toBe(1);
    expect(d.beadIndex).toBe(1);
    expect(d.streak).toBe(5);
    expect(d.naamTotals).toEqual({ram: 1});
  });
  it("logs whole malas and wraps the bead", () => {
    const start = {...base(), beadIndex: 100, todayJap: 100, totalJap: 100};
    const d = addJap(start, 108 * 2, "2026-12-07", note);
    expect(d.todayJap).toBe(316);
    expect(d.malasToday).toBe(2);
    expect(d.beadIndex).toBe(100);
  });
  it("resets the streak after a missed day and records milestones", () => {
    const d = addJap({...base(), lastActive: "2026-12-01", totalJap: 99_990}, 20, "2026-12-07", note);
    expect(d.streak).toBe(1);
    expect(d.milestoneHistory.map(m => m.total)).toEqual([100000]);
    expect(d.note).toContain("🙏 100000");
  });
  it("ignores zero or negative counts", () => {
    const b = base();
    expect(addJap(b, 0, "2026-12-07", note)).toBe(b);
    expect(addJap(b, -3, "2026-12-07", note)).toBe(b);
  });
  it("detects the goal being reached", () => {
    expect(reachesGoal(10, 108, 108)).toBe(true);
    expect(reachesGoal(108, 109, 108)).toBe(false);
    expect(reachesGoal(0, 5, 0)).toBe(false);
  });
});

describe("removeJap", () => {
  it("does nothing when today has no jap (no negative counts after midnight)", () => {
    const b = {...base(), totalJap: 500, todayJap: 0};
    expect(removeJap(b, 1, "ram", "2026-12-07")).toBe(b);
  });
  it("takes back only what was added, keeping later taps", () => {
    let d = addJap(base(), 108, "2026-12-07", note);
    d = addJap(d, 20, "2026-12-07", note);
    const undone = removeJap(d, 108, "ram", "2026-12-07");
    expect(undone.todayJap).toBe(20);
    expect(undone.malasToday).toBe(0);
    expect(undone.beadIndex).toBe(20);
    expect(undone.naamTotals).toEqual({ram: 20});
  });
  it("restores the streak when today's only jap is undone", () => {
    const withYesterday = {...base(), days: {"2026-12-07": {date: "2026-12-07", jap: 50, malas: 0, note: "", milestones: []}}};
    const d = addJap(withYesterday, 1, "2026-12-07", note);
    expect(d.streak).toBe(5);
    const undone = removeJap(d, 1, "ram", "2026-12-07");
    expect(undone.streak).toBe(4);
    expect(undone.lastActive).toBe("2026-12-07");
    const fresh = removeJap(addJap({...base(), lastActive: "2026-12-01", streak: 0}, 1, "2026-12-07", note), 1, "ram", "2026-12-07");
    expect(fresh.streak).toBe(0);
    expect(fresh.lastActive).toBe("");
  });
});
