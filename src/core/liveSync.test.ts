import {addJap} from "./japCount";
import {mergeIfChanged, syncSignature} from "./cloudMerge";
import {initialData, type AppData} from "./storage";
jest.mock("@react-native-async-storage/async-storage", () => ({__esModule: true, default: {getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn()}}));

const DAY = "2027-01-01";
const tap = (d: AppData, n = 1) => addJap(d, n, "2026-12-31", t => "m" + t);
function deepMerge(target: unknown, source: unknown): unknown {
  if (!source || typeof source !== "object" || Array.isArray(source)) return source;
  const out: Record<string, unknown> = target && typeof target === "object" && !Array.isArray(target) ? {...(target as Record<string, unknown>)} : {};
  for (const [k, v] of Object.entries(source as Record<string, unknown>)) out[k] = deepMerge(out[k], v);
  return out;
}
/** Cloud write as performCloudSync does it: state doc merged key by key. */
const push = (cloud: AppData | null, local: AppData): AppData => deepMerge(cloud, JSON.parse(JSON.stringify(local))) as AppData;
const phone = (w: string): AppData => ({...initialData(DAY), onboardingComplete: true, ledgerWriter: w});

describe("two phones on one Google account", () => {
  it("each phone sees the other's jap and the total adds up", () => {
    let a = phone("A.1"), b = phone("B.1"), cloud: AppData | null = null;
    a = tap(a, 500); cloud = push(cloud, a);
    b = mergeIfChanged(b, cloud); // B opens: gets A's 500
    expect(b.todayJap).toBe(500);
    b = tap(b, 300); cloud = push(cloud, b);
    a = mergeIfChanged(a, cloud); // A's live listener fires
    expect(a.todayJap).toBe(800);
    expect(a.totalJap).toBe(800);
    a = tap(a, 8); cloud = push(cloud, a);
    b = mergeIfChanged(b, cloud);
    expect(b.totalJap).toBe(808);
    expect(a.totalJap).toBe(808);
  });

  it("stops echoing: a pull that brings nothing new returns the same object", () => {
    let a = phone("A.1"), b = phone("B.1"), cloud: AppData | null = null;
    a = tap(a, 108); cloud = push(cloud, a);
    b = mergeIfChanged(b, cloud); b = tap(b, 5); cloud = push(cloud, b);
    const a2 = mergeIfChanged(a, cloud); cloud = push(cloud, a2);
    // B already holds everything A now has: no state change, so no write back and no loop.
    expect(mergeIfChanged(b, cloud)).toBe(b);
    expect(mergeIfChanged(a2, cloud)).toBe(a2);
    expect(syncSignature(a2)).toBe(syncSignature(mergeIfChanged(a2, push(cloud, a2))));
  });

  it("never lowers or duplicates when both phones chant between syncs", () => {
    let a = phone("A.1"), b = phone("B.1"), cloud: AppData | null = null;
    a = tap(a, 200); b = tap(b, 100);
    cloud = push(cloud, a); b = mergeIfChanged(b, cloud); cloud = push(cloud, b);
    a = mergeIfChanged(a, cloud);
    for (let i = 0; i < 3; i++) { cloud = push(cloud, a); b = mergeIfChanged(b, cloud); cloud = push(cloud, b); a = mergeIfChanged(a, cloud); }
    expect(a.totalJap).toBe(300);
    expect(b.totalJap).toBe(300);
  });
});
