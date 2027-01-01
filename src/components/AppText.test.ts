import {familyFor, hasDevanagari} from "./AppText";

describe("familyFor", () => {
  it("maps font weights to Mukta files", () => {
    expect(familyFor(undefined)).toBe("Mukta_400Regular");
    expect(familyFor("normal")).toBe("Mukta_400Regular");
    expect(familyFor("500")).toBe("Mukta_500Medium");
    expect(familyFor("600")).toBe("Mukta_600SemiBold");
    expect(familyFor("bold")).toBe("Mukta_600SemiBold");
    expect(familyFor("800")).toBe("Mukta_700Bold");
  });
});

describe("hasDevanagari", () => {
  it("detects Hindi text in plain and mixed children", () => {
    expect(hasDevanagari("जप के लिए दबाएँ")).toBe(true);
    expect(hasDevanagari(["54", " / ", "माला"])).toBe(true);
    expect(hasDevanagari("Tap to chant")).toBe(false);
    expect(hasDevanagari(42)).toBe(false);
  });
});
