import {dayKey,rollDay,milestoneCrossings,targetStats,CRORE} from "./calculations";
describe("date rollover",()=>{
  it("moves to the next local calendar date",()=>expect(rollDay("2026-12-01",new Date(2026,11,2,0,1))).toBe("2026-12-02"));
  it("keeps the same local date",()=>expect(rollDay("2026-12-02",new Date(2026,11,2,23,59))).toBe("2026-12-02"));
  it("formats local day keys",()=>expect(dayKey(new Date(2026,11,2))).toBe("2026-12-02"));
});
describe("lakh milestones",()=>{
  it("returns every crossed lakh",()=>expect(milestoneCrossings(99999,300001)).toEqual([100000,200000,300000]));
  it("ignores a downward change",()=>expect(milestoneCrossings(200000,199999)).toEqual([]));
});
describe("one crore target",()=>{
  it("calculates remaining and projection",()=>{const x=targetStats(0,new Date(2026,11,2),100);expect(x.remaining).toBe(CRORE);expect(x.shortfall).toBe(true);expect(x.neededMalasPerDay).toBeGreaterThan(0)});
  it("caps progress at 100 percent",()=>expect(targetStats(CRORE+10,new Date(2026,11,2),100).percent).toBe(100));
});
