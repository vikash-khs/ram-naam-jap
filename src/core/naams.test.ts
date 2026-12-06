import {naamInfo, cleanCustomNaam, centerFontSize, normalizeNaamTotals, mergeNaamTotals, bumpNaam, NAAMS, CUSTOM_MAX} from "./naams";

describe("naams", () => {
  it("has unique ids and falls back to Ram for unknown values", () => {
    expect(new Set(NAAMS.map(n => n.id)).size).toBe(NAAMS.length);
    expect(naamInfo("nonsense", "").id).toBe("ram");
    expect(naamInfo(undefined, undefined).title).toBe("राम नाम");
  });
  it("supports a custom name and cleans it", () => {
    expect(cleanCustomNaam("   राधा   रानी  ")).toBe("राधा रानी");
    expect(cleanCustomNaam("x".repeat(40)).length).toBe(CUSTOM_MAX);
    expect(naamInfo("custom", "साईं").center).toBe("साईं");
    expect(naamInfo("custom", "  ").id).toBe("ram");
  });
  it("shrinks long centre text", () => {
    expect(centerFontSize("राम")).toBe(51);
    expect(centerFontSize("सीताराम")).toBeLessThan(51);
    expect(centerFontSize("हरे राम\nहरे कृष्ण")).toBeLessThanOrEqual(30);
  });
  it("normalizes, merges and bumps totals safely", () => {
    expect(normalizeNaamTotals({ram: 5.9, bad: 3, shiv: -1, radha: "x"})).toEqual({ram: 5});
    expect(mergeNaamTotals({ram: 5, shiv: 2}, {ram: 9})).toEqual({ram: 9, shiv: 2});
    expect(bumpNaam({ram: 1}, "ram", -1)).toEqual({});
    expect(bumpNaam({}, "shiv", 1)).toEqual({shiv: 1});
  });
});
