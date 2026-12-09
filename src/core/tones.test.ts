import * as fs from "fs";
import * as path from "path";
import {normalizeMeditationTone, normalizeMalaTone, toneChannelId, toneNotificationSound, toneLabel, TONES} from "./tones";

describe("tones", () => {
  it("migrates the old on/off completion switch", () => {
    expect(normalizeMeditationTone(undefined, false)).toBe("vibrate");
    expect(normalizeMeditationTone(undefined, true)).toBe("temple_bell");
    expect(normalizeMeditationTone("gong", false)).toBe("gong");
    expect(normalizeMeditationTone("nonsense", true)).toBe("temple_bell");
  });
  it("defaults the mala tone to off", () => {
    expect(normalizeMalaTone(undefined)).toBe("off");
    expect(normalizeMalaTone("shankh")).toBe("shankh");
  });
  it("maps tones to Android channels and sounds", () => {
    expect(toneChannelId("default")).toBe("meditation-sound");
    expect(toneChannelId("vibrate")).toBe("meditation-silent");
    expect(toneChannelId("gong")).toBe("med-tone-gong");
    expect(toneNotificationSound("vibrate")).toBe(false);
    expect(toneNotificationSound("gong")).toBe("gong.wav");
  });
  it("labels tones in both languages", () => {
    expect(toneLabel("temple_bell", "en")).toBe("Temple bell");
    expect(toneLabel("temple_bell", "hi")).toBe("मंदिर की घंटी");
    expect(toneLabel("off", "en")).toBe("Off");
  });
  it("has a bundled, Android-safe sound file for every tone", () => {
    for (const t of TONES) {
      expect(t.id).toMatch(/^[a-z0-9_]+$/);
      expect(fs.existsSync(path.join(__dirname, "../../assets/sounds", t.id + ".wav"))).toBe(true);
    }
  });
});
