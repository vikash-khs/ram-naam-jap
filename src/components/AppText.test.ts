import {familyFor} from "./AppText";
describe("familyFor", () => {
  it("maps font weights to Google Sans files", () => {
    expect(familyFor(undefined)).toBe("GoogleSans_400Regular");
    expect(familyFor("normal")).toBe("GoogleSans_400Regular");
    expect(familyFor("500")).toBe("GoogleSans_500Medium");
    expect(familyFor("600")).toBe("GoogleSans_600SemiBold");
    expect(familyFor("800")).toBe("GoogleSans_700Bold");
    expect(familyFor("bold")).toBe("GoogleSans_700Bold");
  });
});
