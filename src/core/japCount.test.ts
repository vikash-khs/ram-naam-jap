jest.mock("@react-native-async-storage/async-storage", () => ({__esModule: true, default: {getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn()}}));
import {addJap, reachesGoal} from "./japCount";
import {initialData, type AppData} from "./storage";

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
    const d = addJap({...base(), lastActive: "2026-12-01", totalJap: 4990}, 20, "2026-12-07", note);
    expect(d.streak).toBe(1);
    expect(d.milestoneHistory.map(m => m.total)).toEqual([5000]);
    expect(d.note).toContain("🙏 5000");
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
