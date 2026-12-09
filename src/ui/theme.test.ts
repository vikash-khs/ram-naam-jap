import {light, night, paletteFor} from "./theme";

describe("paletteFor", () => {
  it("uses the night palette in dark mode and ignores the name tint there", () => {
    expect(paletteFor({dark: true, highContrast: false, tintBg: "#FFF"})).toEqual(night);
  });
  it("tints the light page background with the chosen name's colour", () => {
    expect(paletteFor({dark: false, highContrast: false, tintBg: "#FDF3D8"})).toEqual({...light, bg: "#FDF3D8"});
    expect(paletteFor({dark: false, highContrast: false})).toEqual(light);
  });
  it("high contrast darkens secondary text and drops the tint", () => {
    const p = paletteFor({dark: false, highContrast: true, tintBg: "#FDF3D8"});
    expect(p.bg).toBe(light.bg);
    expect(p.muted).toBe("#514B58");
    expect(paletteFor({dark: true, highContrast: true}).muted).toBe("#D6DFEE");
  });
});
