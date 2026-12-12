import {MAHIMA_HOURS, MAHIMA_MESSAGE_COUNT, MAHIMA_SOURCES, NUDGES, mahimaMessage, niyamMessage, niyamProgress, normalizeNiyam, upcomingMahimaSlots, upcomingNiyamSlots} from "./mahima";

describe("naam mahima sources", () => {
  it("has at least 500 unique messages and no repeated (source, nudge) pair before the sequence wraps", () => {
    expect(MAHIMA_MESSAGE_COUNT).toBeGreaterThanOrEqual(500);
    for (const lang of ["hi", "en"] as const) {
      const seen = new Set<string>();
      for (let i = 0; i < MAHIMA_MESSAGE_COUNT; i++) {
        const m = mahimaMessage(i, lang);
        seen.add(m.title + "\n" + m.body);
      }
      expect(seen.size).toBe(MAHIMA_MESSAGE_COUNT);
    }
    expect(mahimaMessage(MAHIMA_MESSAGE_COUNT + 3, "hi")).toEqual(mahimaMessage(3, "hi"));
  });
  it("every source has a reference and a link, and teachings are labelled as summaries", () => {
    const ids = new Set<string>();
    for (const s of MAHIMA_SOURCES) {
      expect(ids.has(s.id)).toBe(false); ids.add(s.id);
      expect(s.text.trim().length).toBeGreaterThan(10);
      expect(s.source && s.sourceEn).toBeTruthy();
      expect(s.sourceUrl).toMatch(/^https:\/\//);
      if (s.kind === "teaching") { expect(s.source).toContain("भाव-सार"); expect(s.sourceEn).toContain("not a word-for-word quote"); expect(s.textEn).toBeTruthy(); }
      else { expect(s.meaning && s.meaningEn).toBeTruthy(); }
    }
    // Dataset artefact (virama before the vowel sign) must be cleaned.
    expect(MAHIMA_SOURCES.some(s => s.text.includes("्ि"))).toBe(false);
    expect(NUDGES.length).toBe(12);
  });
  it("shows the verse, its reference and the meaning in the chosen language", () => {
    const m = mahimaMessage(0, "en");
    expect(m.body.split("\n").some(l => l.startsWith("— Bhagavad Gita"))).toBe(true);
    expect(mahimaMessage(0, "hi").body).toContain("— श्रीमद्भगवद्गीता");
  });
});

describe("reminder slots", () => {
  it("schedules every 2 hours from 6 am to 10 pm, only in the future, with unique messages", () => {
    const now = new Date(2026, 11, 12, 13, 5);
    const slots = upcomingMahimaSlots(now, 2);
    expect(slots.map(s => s.at.getHours())).toEqual([14, 16, 18, 20, 22, ...MAHIMA_HOURS]);
    expect(new Set(slots.map(s => s.index)).size).toBe(slots.length);
    expect(new Set(slots.map(s => s.id)).size).toBe(slots.length);
    const tomorrow = upcomingMahimaSlots(new Date(2026, 11, 13, 0, 0), 1).map(s => s.index);
    expect(tomorrow).toEqual(slots.slice(5).map(s => s.index));
  });
});

describe("niyam", () => {
  const n = {target: 10_000, days: 30, start: "2026-12-12"};
  it("cleans stored values", () => {
    expect(normalizeNiyam({target: 10_000, days: 30, start: "2026-12-12"})).toEqual(n);
    expect(normalizeNiyam({target: 5, days: 999, start: "2026-12-12"})).toEqual({target: 108, days: 365, start: "2026-12-12"});
    expect(normalizeNiyam(null)).toBeNull();
    expect(normalizeNiyam({start: "bad"})).toBeNull();
  });
  it("counts completed and missed days and today's remaining jap", () => {
    const days = {"2026-12-12": {jap: 10_500}, "2026-12-13": {jap: 4_000}};
    const p = niyamProgress(n, days, "2026-12-14", 6_200);
    expect(p).toMatchObject({day: 3, completedDays: 1, missedDays: 1, remainingToday: 3_800, metToday: false, finished: false, endDate: "2027-01-10"});
    expect(niyamProgress(n, days, "2026-12-14", 10_000).completedDays).toBe(2);
    expect(niyamProgress(n, {}, "2027-01-11", 0).finished).toBe(true);
  });
  it("reminds at 6 pm and 8 pm only while today's target is not met, and only within the niyam", () => {
    const now = new Date(2026, 11, 12, 17, 0);
    const slots = upcomingNiyamSlots(n, now, false, 2);
    expect(slots.map(s => [s.day, s.hour])).toEqual([[1, 18], [1, 20], [2, 18], [2, 20]]);
    expect(upcomingNiyamSlots(n, now, true, 2).map(s => s.day)).toEqual([2, 2]);
    expect(upcomingNiyamSlots(n, new Date(2027, 0, 10, 19, 0), false, 3).map(s => [s.day, s.hour])).toEqual([[30, 20]]);
    expect(niyamMessage(n, 3, 20, "hi").title).toContain("दिन 3/30");
    expect(niyamMessage(n, 3, 18, "en").body).toContain("Bhagavad Gita");
  });
});
