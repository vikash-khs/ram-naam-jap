import {addJap, removeJap} from "./japCount";
import {mergeSadhanaData} from "./cloudMerge";
import {initialData, normalizeData, type AppData} from "./storage";
import {isConsistent, settle, writerFor} from "./ledger";
import {prepareImport} from "./backupImport";
jest.mock("@react-native-async-storage/async-storage", () => ({__esModule: true, default: {getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn()}}));

const DAY = "2026-12-09";
const YDAY = "2026-12-08";
const note = (t: number) => "milestone " + t;
const tap = (d: AppData, n = 1) => addJap(d, n, YDAY, note);
const undo = (d: AppData, n = 1) => removeJap(d, n, d.lastNaam || d.naam, YDAY);

/** A copy of the data as an older app version saved it: no ledger fields at all. */
function legacy(total: number, today: number, extra: Partial<AppData> = {}): AppData {
  const d = {...initialData(DAY), totalJap: total, todayJap: today, lastActive: DAY, streak: 3, onboardingComplete: true, naamTotals: {ram: total}, ...extra};
  delete d.ledgerWriter;
  return d;
}
const device = (d: AppData, writer: string): AppData => ({...d, ledgerWriter: writer});

/** Firestore `setDoc(..., {merge: true})` merges nested maps key by key; model that for the state document. */
function deepMerge(target: unknown, source: unknown): unknown {
  if (!source || typeof source !== "object" || Array.isArray(source)) return source;
  const out: Record<string, unknown> = target && typeof target === "object" && !Array.isArray(target) ? {...(target as Record<string, unknown>)} : {};
  for (const [k, v] of Object.entries(source as Record<string, unknown>)) out[k] = deepMerge(out[k], v);
  return out;
}
const push = (cloud: AppData | null, local: AppData): AppData => deepMerge(cloud, JSON.parse(JSON.stringify(local))) as AppData;
const pull = (local: AppData, cloud: AppData | null) => (cloud ? mergeSadhanaData(local, cloud) : local);

describe("migration of existing data onto the ledger", () => {
  it("keeps every existing count when an updated phone taps for the first time", () => {
    const old = normalizeData(legacy(5000, 250), initialData(DAY));
    const d = tap(device(old, "A.1"));
    expect(d.totalJap).toBe(5001);
    expect(d.todayJap).toBe(251);
    expect(d.naamTotals.ram).toBe(5001);
    expect(isConsistent(d)).toBe(true);
    expect(d.days).toEqual(old.days);
  });
  it("normalizeData never invents a ledger for an old copy (it must stay a floor)", () => {
    const n = normalizeData(legacy(10, 10), initialData(DAY));
    expect(n.ledger).toBeUndefined();
    expect(n.ledgerBase).toBeUndefined();
    expect(n.totalJap).toBe(10);
  });
  it("settle never lowers counts, even with a damaged ledger", () => {
    const damaged = {...legacy(900, 90), ledger: {X: {s: 3, d: {[DAY]: -5}, n: {ram: Infinity}}} as never, ledgerBase: "oops" as never};
    const s = settle(damaged);
    expect(s.totalJap).toBeGreaterThanOrEqual(900);
    expect(s.todayJap).toBeGreaterThanOrEqual(90);
  });
  it("an updated phone merging with an old-version cloud copy keeps the larger counts (old rule)", () => {
    const local = tap(device(normalizeData(legacy(1000, 100), initialData(DAY)), "A.1"), 5);
    const merged = mergeSadhanaData(local, legacy(1200, 150));
    expect(merged.totalJap).toBe(1200);
    expect(merged.todayJap).toBe(150);
    expect(tap(merged).totalJap).toBe(1201);
  });
});

describe("two phones on the same account", () => {
  const start = () => {
    const synced = tap(device(normalizeData(legacy(1000, 100), initialData(DAY)), "A.1"), 0);
    let cloud = push(null, settle(device(synced, "A.1")));
    const a = pull(device(synced, "A.1"), cloud);
    const b = pull(device(initialData(DAY), "B.1"), cloud);
    cloud = push(cloud, a);
    return {a, b, cloud};
  };

  it("adds up jap chanted offline on both phones on the same day (QA-02)", () => {
    const s = start();
    expect(s.b.totalJap).toBe(1000);
    const a = tap(s.a, 30), b = tap(s.b, 50);
    let cloud = push(s.cloud, a);
    const b2 = pull(b, cloud);
    expect(b2.totalJap).toBe(1080);
    expect(b2.todayJap).toBe(180);
    cloud = push(cloud, b2);
    const a2 = pull(a, cloud);
    expect(a2.totalJap).toBe(1080);
    expect(a2.todayJap).toBe(180);
    expect(a2.naamTotals.ram).toBe(1080);
  });
  it("merging is idempotent and order-independent", () => {
    const s = start();
    const a = tap(s.a, 7), b = tap(s.b, 11);
    const ab = mergeSadhanaData(a, b), ba = mergeSadhanaData(b, a);
    expect(ab.totalJap).toBe(1018);
    expect(ba.totalJap).toBe(1018);
    expect(mergeSadhanaData(ab, b).totalJap).toBe(1018);
    expect(mergeSadhanaData(mergeSadhanaData(ab, ba), a).totalJap).toBe(1018);
  });
  it("Undo is respected even when an older cloud copy still has the larger count", () => {
    const s = start();
    const a = tap(s.a, 10);
    const cloud = push(s.cloud, a);
    const undone = undo(a, 3);
    expect(undone.todayJap).toBe(107);
    expect(pull(undone, cloud).totalJap).toBe(1007);
  });
  it("the other phone sees the Undo after syncing", () => {
    const s = start();
    const a = tap(s.a, 10);
    let cloud = push(s.cloud, a);
    const b = pull(s.b, cloud);
    expect(b.totalJap).toBe(1010);
    const a2 = undo(a, 4);
    cloud = push(cloud, a2);
    expect(pull(b, cloud).totalJap).toBe(1006);
  });
  it("Undo cannot take back jap that the other phone chanted", () => {
    const s = start();
    const b = tap(s.b, 5);
    const a = pull(s.a, push(s.cloud, b));
    expect(a.todayJap).toBe(105);
    const tried = undo(a, 500);
    // Only this phone's share of today (here the 100 from before the update) can be undone.
    expect(tried.todayJap).toBe(5);
    expect(tried.totalJap).toBe(905);
    // ...and that Undo survives syncing with the older cloud copy.
    const cloud = push(push(s.cloud, b), tried);
    expect(pull(tried, cloud).todayJap).toBe(5);
    // Phone B cannot take back the same pre-update jap a second time.
    const b2 = undo(pull(b, cloud), 500);
    expect(b2.todayJap).toBe(0);
    expect(b2.totalJap).toBe(900);
  });
  it("jap chanted on another phone on an earlier day shows up in that day's history", () => {
    const s = start();
    const b = tap({...s.b, todayKey: YDAY, todayJap: 0, lastActive: YDAY}, 40);
    const a = pull(s.a, push(s.cloud, b));
    expect(a.todayKey).toBe(DAY);
    expect(a.days[YDAY].jap).toBe(40);
    expect(a.totalJap).toBe(1040);
  });
  it("an old app version that kept stale ledger fields is used only as a floor (no double counting)", () => {
    const s = start();
    const a = tap(s.a, 200);
    const cloud = push(s.cloud, a);
    // The old app copies the cloud document (including ledger fields it does not understand) and chants 50 more.
    const oldApp = {...pull(s.b, cloud), ledgerWriter: undefined, totalJap: 1250, todayJap: 350};
    const merged = pull(a, push(cloud, oldApp));
    expect(merged.totalJap).toBe(1250);
    expect(tap(merged, 10).totalJap).toBe(1260);
    expect(pull(tap(merged, 10), push(cloud, oldApp)).totalJap).toBe(1260);
  });
  it("a restored backup on a new phone gets its own writer", () => {
    expect(writerFor("installA")).not.toBe(writerFor("installB"));
    expect(writerFor("installA").startsWith("installA.")).toBe(true);
  });
  it("each copy keeps its own writer after merging", () => {
    const s = start();
    expect(s.a.ledgerWriter).toBe("A.1");
    expect(s.b.ledgerWriter).toBe("B.1");
  });

  it("random taps, undos and syncs on two phones always converge to the true count", () => {
    let seed = 42;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let round = 0; round < 40; round++) {
      const s = start();
      const phones = [s.a, s.b];
      let cloud: AppData | null = s.cloud;
      let expected = 1000;
      for (let step = 0; step < 60; step++) {
        const i = rnd() < 0.5 ? 0 : 1;
        const r = rnd();
        if (r < 0.5) {
          const n = 1 + Math.floor(rnd() * 20);
          phones[i] = tap(phones[i], n);
          expected += n;
        } else if (r < 0.65) {
          const before = phones[i].totalJap;
          phones[i] = undo(phones[i], 1 + Math.floor(rnd() * 5));
          expected -= before - phones[i].totalJap;
        } else if (r < 0.82) {
          phones[i] = pull(phones[i], cloud);
        } else {
          phones[i] = pull(phones[i], cloud);
          cloud = push(cloud, phones[i]);
        }
      }
      phones[0] = pull(phones[0], cloud); cloud = push(cloud, phones[0]);
      phones[1] = pull(phones[1], cloud); cloud = push(cloud, phones[1]);
      phones[0] = pull(phones[0], cloud);
      expect(phones[0].totalJap).toBe(expected);
      expect(phones[1].totalJap).toBe(expected);
      expect(phones[0].todayJap).toBe(expected - 900);
    }
  });
});

describe("backup import", () => {
  it("re-importing an older backup of this account never doubles the count", () => {
    const d = tap(device(normalizeData(legacy(1000, 100), initialData(DAY)), "A.1"), 20);
    const backup = prepareImport(JSON.parse(JSON.stringify(d)), DAY).data;
    const later = tap(d, 5);
    expect(mergeSadhanaData(later, backup).totalJap).toBe(1025);
  });
});
