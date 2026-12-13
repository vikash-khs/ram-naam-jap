import {familyFor, hasDevanagari} from "./AppText";

describe("familyFor", () => {
  it("maps font weights to Google Sans files", () => {
    expect(familyFor(undefined)).toBe("GoogleSans_400Regular");
    expect(familyFor("normal")).toBe("GoogleSans_400Regular");
    expect(familyFor("500")).toBe("GoogleSans_400Regular");
    expect(familyFor("600")).toBe("GoogleSans_500Medium");
    expect(familyFor("800")).toBe("GoogleSans_500Medium");
    expect(familyFor("bold")).toBe("GoogleSans_500Medium");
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
