import {beforeEach,describe,expect,it,jest} from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {initialData,loadData,saveData,clearData} from "./storage";

type GetItem = (key:string)=>Promise<string|null>;
type SetItem = (key:string,value:string)=>Promise<void>;
type RemoveItem = (key:string)=>Promise<void>;

jest.mock("@react-native-async-storage/async-storage",()=>({
  __esModule:true,
  default:{
    getItem:jest.fn<GetItem>(async()=>null),
    setItem:jest.fn<SetItem>(async()=>undefined),
    removeItem:jest.fn<RemoveItem>(async()=>undefined)
  }
}));
const store=AsyncStorage as unknown as {
  getItem:jest.MockedFunction<GetItem>;
  setItem:jest.MockedFunction<SetItem>;
  removeItem:jest.MockedFunction<RemoveItem>;
};
beforeEach(()=>{jest.clearAllMocks();store.getItem.mockResolvedValue(null);});

describe("account-scoped local storage",()=>{
  it("loads unclaimed legacy data into the first account",async()=>{
    const legacy=initialData("2026-12-04");legacy.totalJap=108;
    store.getItem.mockImplementation(async(key:string)=>key==="ram-naam-jap-v1"?JSON.stringify(legacy):null);
    expect((await loadData(initialData("2026-12-04"),"user-a")).totalJap).toBe(108);
  });
  it("does not expose another account's legacy record",async()=>{
    store.getItem.mockImplementation(async(key:string)=>key==="ram-naam-jap-v1-owner-uid"?"user-a":null);
    expect((await loadData(initialData("2026-12-04"),"user-b")).totalJap).toBe(0);
  });
  it("repairs malformed JSON to safe defaults",async()=>{
    store.getItem.mockImplementation(async(key:string)=>key==="ram-naam-jap-v1"?"{invalid":null);
    const loaded=await loadData(initialData("2026-12-04"),"user-a");
    expect(loaded.totalJap).toBe(0);
    expect(loaded.beadIndex).toBe(0);
  });
  it("normalizes unsafe counts and malformed arrays",async()=>{
    const invalid={...initialData("2026-12-04"),totalJap:-12,beadIndex:108,dailyGoal:0,sessions:"bad",milestoneDates:"bad"};
    store.getItem.mockImplementation(async(key:string)=>key==="ram-naam-jap-v1"?JSON.stringify(invalid):null);
    const loaded=await loadData(initialData("2026-12-04"),"user-a");
    expect(loaded.totalJap).toBe(0);
    expect(loaded.beadIndex).toBe(107);
    expect(loaded.dailyGoal).toBeGreaterThan(0);
    expect(loaded.sessions).toEqual([]);
    expect(loaded.milestoneDates).toEqual([]);
  });

  it("clamps the saved bead index to the selected mala size",async()=>{
    const invalid={...initialData("2026-12-04"),malaSize:27 as const,beadIndex:107};
    store.getItem.mockImplementation(async(key:string)=>key==="ram-naam-jap-v1"?JSON.stringify(invalid):null);
    const loaded=await loadData(initialData("2026-12-04"),"user-a");
    expect(loaded.malaSize).toBe(27);
    expect(loaded.beadIndex).toBe(26);
  });
  it("keeps existing profiles out of first-run onboarding",async()=>{
    const existing={...initialData("2026-12-04"),totalJap:0};
    delete (existing as Partial<typeof existing>).onboardingComplete;
    store.getItem.mockImplementation(async(key:string)=>key==="ram-naam-jap-v1"?JSON.stringify(existing):null);
    expect((await loadData(initialData("2026-12-04"),"user-a")).onboardingComplete).toBe(true);
  });
  it("does not write signed-out data after an account has claimed the device",async()=>{
    store.getItem.mockResolvedValue("user-a");
    await saveData(initialData("2026-12-04"));
    expect(store.setItem).not.toHaveBeenCalled();
  });
  it("clears only the requested account's local key",async()=>{
    store.getItem.mockResolvedValue("user-a");
    await clearData("user-b");
    expect(store.removeItem).toHaveBeenCalledWith("ram-naam-jap-v1:user-b");
  });
});

describe("naam selection storage", () => {
  it("treats pre-existing jap as Ram Naam and keeps a valid selection", async () => {
    store.getItem.mockImplementation(async (key: string) => key === "ram-naam-jap-v1"
      ? JSON.stringify({totalJap: 500, naam: "shiv", customNaam: "  Sai  "}) : null);
    const loaded = await loadData(initialData("2026-12-06"));
    expect(loaded.naamTotals).toEqual({ram: 500});
    expect(loaded.naam).toBe("shiv");
    expect(loaded.customNaam).toBe("Sai");
  });
  it("rejects an unknown naam id", async () => {
    store.getItem.mockImplementation(async (key: string) => key === "ram-naam-jap-v1"
      ? JSON.stringify({totalJap: 1, naam: "bogus"}) : null);
    expect((await loadData(initialData("2026-12-06"))).naam).toBe("ram");
  });
});

describe("haptic strength migration", () => {
  it("turns the old vibration switch into a strength and keeps them in step", async () => {
    store.getItem.mockImplementation(async (key: string) => key === "ram-naam-jap-v1" ? JSON.stringify({totalJap: 10, vibration: false}) : null);
    const off = await loadData(initialData("2026-12-10"));
    expect([off.hapticStrength, off.vibration]).toEqual(["off", false]);
    store.getItem.mockImplementation(async (key: string) => key === "ram-naam-jap-v1" ? JSON.stringify({totalJap: 10, vibration: true, hapticStrength: "strong"}) : null);
    const strong = await loadData(initialData("2026-12-10"));
    expect([strong.hapticStrength, strong.vibration, strong.showVerse]).toEqual(["strong", true, true]);
  });
});
