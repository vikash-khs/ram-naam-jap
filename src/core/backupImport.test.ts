import {prepareImport, InvalidBackupError, IMPORT_LIMITS} from "./backupImport";
import {mergeSadhanaData} from "./cloudMerge";
import {initialData} from "./storage";
jest.mock("@react-native-async-storage/async-storage", () => ({__esModule: true, default: {getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn()}}));

const TODAY = "2026-12-09";

describe("prepareImport", () => {
  it("rejects files that are not backups", () => {
    for (const bad of [null, [], "text", 5, {totalJap: "x", days: {}}, {totalJap: 10}, {totalJap: 10, days: []}])
      expect(() => prepareImport(bad, TODAY)).toThrow(InvalidBackupError);
  });
  it("caps impossible numbers so a corrupted backup cannot inflate data (QA-01)", () => {
    const {data, summary} = prepareImport({totalJap: 999999999999, streak: 1e9, todayJap: -40, days: {"2026-12-01": {jap: "abc"}}}, TODAY);
    expect(data.totalJap).toBe(IMPORT_LIMITS.totalJap);
    expect(data.streak).toBe(IMPORT_LIMITS.streak);
    expect(data.todayJap).toBe(0);
    expect(data.days["2026-12-01"].jap).toBe(0);
    expect(summary.capped).toBe(true);
    const merged = mergeSadhanaData({...initialData(TODAY), totalJap: 5000}, data);
    expect(merged.totalJap).toBeLessThanOrEqual(IMPORT_LIMITS.totalJap);
  });
  it("drops malformed and future days, cleans fields", () => {
    const {data} = prepareImport({totalJap: 100, malaSize: 99, naam: "bogus", days: {
      "2026-12-01": {jap: 100, note: 7}, "not-a-date": {jap: 5}, "2027-01-01": {jap: 5}, "2026-12-02": "x"}}, TODAY);
    expect(Object.keys(data.days)).toEqual(["2026-12-01"]);
    expect(data.days["2026-12-01"].note).toBe("");
    expect(data.malaSize).toBe(108);
    expect(data.naam).toBe("ram");
  });
  it("keeps an honest backup intact and migrates the old format", () => {
    const {data, summary} = prepareImport({totalJap: 1200, todayKey: TODAY, todayJap: 216, streak: 5, days: {"2026-12-08": {jap: 540, malas: 5}}}, TODAY);
    expect([data.totalJap, data.todayJap, data.malasToday, data.beadIndex, data.streak]).toEqual([1200, 216, 2, 0, 5]);
    expect(summary).toEqual({totalJap: 1200, days: 1, streak: 5, capped: false});
    const old = prepareImport({totalJap: 300, malas: 2, count: 10, days: {"2026-12-08": {malas: 1, count: 8}}}, TODAY).data;
    expect(old.todayJap).toBe(226);
    expect(old.days["2026-12-08"].jap).toBe(116);
  });
  it("never lets the total be smaller than its days", () => {
    const {data} = prepareImport({totalJap: 10, days: {"2026-12-01": {jap: 500}}}, TODAY);
    expect(data.totalJap).toBe(500);
  });
});
