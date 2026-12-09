import {countInJapSession, finishJapSession, japSessionElapsedMs, mergeJapSessions, normalizeJapSessions, normalizeRunningJapSession, pauseJapSession, resumeJapSession, startJapSession, summarizeJapSession, JAP_SESSION_LIMIT} from "./japSession";

const T = 1_765_000_000_000;
describe("jap sessions", () => {
  it("measures only active time across pause and resume", () => {
    let s = startJapSession(T, "ram");
    s = pauseJapSession(s, T + 60_000);
    expect(japSessionElapsedMs(s, T + 600_000)).toBe(60_000);
    s = resumeJapSession(s, T + 120_000);
    expect(japSessionElapsedMs(s, T + 180_000)).toBe(120_000);
    expect(pauseJapSession(pauseJapSession(s, T + 200_000), T + 900_000).pausedAt).toBe(T + 200_000);
    expect(resumeJapSession(s, T + 999_999)).toBe(s);
  });
  it("counts jap and undo, never below zero", () => {
    let s = startJapSession(T, "radha");
    s = countInJapSession(countInJapSession(s, 108), -3);
    expect(s.jap).toBe(105);
    expect(countInJapSession(s, -500).jap).toBe(0);
  });
  it("summarises a finished session", () => {
    const s = countInJapSession(startJapSession(T, "ram"), 216);
    const r = finishJapSession(s, T + 20 * 60_000)!;
    expect(r).toMatchObject({start: T, end: T + 1_200_000, activeSec: 1200, jap: 216, naam: "ram"});
    expect(summarizeJapSession(r, 108)).toEqual({jap: 216, malas: 2, activeSec: 1200, perMin: 10.8});
  });
  it("ends a paused session at the pause, and drops empty very short sessions", () => {
    const paused = pauseJapSession(countInJapSession(startJapSession(T, "ram"), 5), T + 30_000);
    expect(finishJapSession(paused, T + 3_600_000)!.end).toBe(T + 30_000);
    expect(finishJapSession(startJapSession(T, "ram"), T + 5_000)).toBeNull();
    expect(finishJapSession(startJapSession(T, "ram"), T + 60_000)!.jap).toBe(0);
  });
  it("cleans stored data and merges devices by ID", () => {
    const a = {id: "a", start: 2, end: 3, activeSec: 1, jap: 9, naam: "ram"};
    const b = {id: "b", start: 5, end: 6, activeSec: 1, jap: 4, naam: "ram"};
    expect(normalizeJapSessions([a, {id: 3}, null, {...b, jap: -1}])).toEqual([a]);
    expect(mergeJapSessions([a], [a, b]).map(r => r.id)).toEqual(["b", "a"]);
    const many = Array.from({length: JAP_SESSION_LIMIT + 20}, (_, i) => ({...a, id: "x" + i, start: i}));
    expect(mergeJapSessions(many, [])).toHaveLength(JAP_SESSION_LIMIT);
    expect(normalizeRunningJapSession({id: "r", startedAt: 1, pausedAt: "x", pausedMs: 0, jap: 3, naam: "ram"})).toEqual({id: "r", startedAt: 1, pausedAt: null, pausedMs: 0, jap: 3, naam: "ram"});
    expect(normalizeRunningJapSession({id: "r"})).toBeNull();
  });
});
