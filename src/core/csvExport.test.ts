import {historyCsv} from "./csvExport";

describe("historyCsv", () => {
  it("writes one row per day with jap, malas, chanting time, dhyan and quoted notes", () => {
    const at = new Date(2026, 11, 13, 7).getTime();
    const csv = historyCsv(
      {"2026-12-12": {jap: 10_800, malas: 100, sec: 3600, note: 'ekadashi, "vrat"'}, "2026-12-14": {jap: 5, malas: 0}},
      {date: "2026-12-13", jap: 216, malas: 2, sec: 120, note: "राम"},
      [{start: at, minutes: 24}]
    );
    const lines = csv.replace("﻿", "").trim().split("\r\n");
    expect(lines[0]).toBe("date,jap,malas,chanting_minutes,dhyan_minutes,dhyan_sessions,note");
    expect(lines[1]).toBe('2026-12-12,10800,100,60,0,0,"ekadashi, ""vrat"""');
    expect(lines[2]).toBe("2026-12-13,216,2,2,24,1,राम");
    expect(lines).toHaveLength(3); // future dates are left out
    expect(csv.startsWith("﻿")).toBe(true);
  });
});
