import {withTimeout} from "./timeout";
jest.useFakeTimers();
describe("withTimeout",()=>{
  it("returns the value when the promise is fast",async()=>{
    await expect(withTimeout(Promise.resolve(5),1000,null)).resolves.toBe(5);
  });
  it("returns the fallback when the promise is slow",async()=>{
    const slow=new Promise<number>(r=>setTimeout(()=>r(9),60_000));
    const p=withTimeout(slow,2500,null);
    jest.advanceTimersByTime(2500);
    await expect(p).resolves.toBeNull();
  });
  it("passes errors through",async()=>{
    await expect(withTimeout(Promise.reject(new Error("x")),1000,null)).rejects.toThrow("x");
  });
});
