import {widgetModel, localDayKey, type WidgetSnapshot} from "./model";

const snap: WidgetSnapshot = {todayKey: "2026-12-08", todayJap: 378, malasToday: 3, goalJap: 540, streak: 12, showStreak: true, naam: "राम नाम", language: "hi"};
describe("widgetModel", () => {
  it("shows today's numbers", () => {
    const m = widgetModel(snap, new Date(2026, 11, 8, 20));
    expect(m.count).toBe("378");
    expect(m.pct).toBe(70);
    expect(m.streak).toBe("🔥 12 दिन");
  });
  it("resets to zero on a new day", () => {
    const m = widgetModel(snap, new Date(2026, 11, 9, 6));
    expect(m.count).toBe("0");
    expect(m.pct).toBe(0);
  });
  it("hides the streak when turned off and speaks English", () => {
    const m = widgetModel({...snap, showStreak: false, language: "en"}, new Date(2026, 11, 8));
    expect(m.streak).toBe("");
    expect(m.goalText).toBe("of 540");
  });
  it("asks to open the app when there is no snapshot", () => {
    expect(widgetModel(null, new Date()).hint).toMatch(/ऐप/);
    expect(localDayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});
