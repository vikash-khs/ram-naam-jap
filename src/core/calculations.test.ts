import {dayKey,rollDay,milestoneCrossings,targetStats,CRORE} from "./calculations";
describe("date rollover",()=>{
  it("moves to the next local calendar date",()=>expect(rollDay("2026-12-01",new Date(2026,11,2,0,1))).toBe("2026-12-02"));
  it("keeps the same local date",()=>expect(rollDay("2026-12-02",new Date(2026,11,2,23,59))).toBe("2026-12-02"));
  it("formats local day keys",()=>expect(dayKey(new Date(2026,11,2))).toBe("2026-12-02"));
});
describe("5,000-jap celebrations",()=>{
  it("returns every crossed 5,000-name mark",()=>expect(milestoneCrossings(4999,15001)).toEqual([5000,10000,15000]));
  it("ignores an undo or downward change",()=>expect(milestoneCrossings(10000,9999)).toEqual([]));
});
describe("one crore target",()=>{
  it("calculates remaining and projection",()=>{const x=targetStats(0,new Date(2026,11,2),100);expect(x.remaining).toBe(CRORE);expect(x.shortfall).toBe(true);expect(x.neededMalasPerDay).toBeGreaterThan(0)});
  it("caps progress at 100 percent",()=>expect(targetStats(CRORE+10,new Date(2026,11,2),100).percent).toBe(100));
});
