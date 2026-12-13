import {naamInfo, cleanCustomNaam, centerFontSize, normalizeNaamTotals, mergeNaamTotals, bumpNaam, NAAMS, CUSTOM_MAX, naamTheme, shortNaam} from "./naams";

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

describe("naams in English", () => {
  it("switches every built-in name to English", () => {
    for (const n of NAAMS.filter(n => n.id !== "custom")) {
      const info = naamInfo(n.id, "", "en");
      expect(info.title).not.toMatch(/[\u0900-\u097F]/);
      expect(info.center).toBe(naamInfo(n.id, "", "hi").center);
      expect(info.tag).not.toMatch(/[\u0900-\u097F]/);
    }
    expect(naamInfo("shiv", "", "en").title).toBe("Sambh Sadashiv");
  });
  it("keeps a custom name as typed", () => {
    expect(naamInfo("custom", "साईं", "en").center).toBe("साईं");
    expect(naamInfo("custom", "Sai Ram", "en").title).toBe("Sai Ram Naam");
  });
});

describe("naam themes", () => {
  it("uses bhagwa for Ram, pitambar yellow for Radha, default otherwise", () => {
    expect(naamTheme("ram").key).toBe("bhagwa");
    expect(naamTheme("sitaram").key).toBe("bhagwa");
    expect(naamTheme("radha").key).toBe("pitambar");
    expect(naamTheme("radhakrishna").key).toBe("pitambar");
    expect(naamTheme("shiv").key).toBe("default");
    expect(naamTheme(undefined).key).toBe("default");
    // Light card with dark text in light mode; the name's colour is the accent in both modes.
    expect(naamTheme("ram").hero[0]).toBe("#FFFFFF");
    expect(naamTheme("ram").accent).toBe("#E8710A");
    expect(naamTheme("ram", true).ink).toBe("#E8EAED");
  });
});

describe("shortNaam", () => {
  it("drops the trailing word for chips", () => {
    expect(shortNaam("ram", "hi")).toBe("राम");
    expect(shortNaam("ram", "en")).toBe("Ram");
    expect(shortNaam("mahamantra", "en")).toBe("Hare Krishna Maha Mantra");
  });
});
