import {normalizeHapticStrength, hapticLabel, freshMilestone} from "./haptics";

describe("haptic strength", () => {
  it("migrates the old vibration switch and keeps valid values", () => {
    expect(normalizeHapticStrength(undefined, true)).toBe("light");
    expect(normalizeHapticStrength(undefined, false)).toBe("off");
    expect(normalizeHapticStrength(undefined, undefined)).toBe("light");
    expect(normalizeHapticStrength("strong", false)).toBe("strong");
    expect(normalizeHapticStrength("loud", true)).toBe("light");
  });
  it("labels in both languages", () => {
    expect(hapticLabel("medium", "en")).toBe("Medium");
    expect(hapticLabel("off", "hi")).toBe("बंद");
  });
});

describe("freshMilestone (QA-08)", () => {
  it("celebrates a milestone once even if two taps report it", () => {
    expect(freshMilestone([5000], 0)).toBe(5000);
    expect(freshMilestone([5000], 5000)).toBeNull();
    expect(freshMilestone([], 0)).toBeNull();
    expect(freshMilestone([5000, 10000], 5000)).toBe(10000);
  });
});
