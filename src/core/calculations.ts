export const MALA = 108;
export const CRORE = 10_000_000;
export const TARGET_DATE = "2027-12-31";
export const en = (n:number) => Math.floor(n).toLocaleString("en-IN");
export const dayKey = (d:Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
export function rollDay(previousKey:string, now:Date) { return previousKey === dayKey(now) ? previousKey : dayKey(now); }
export function milestoneCrossings(before:number, after:number) {
  if (after <= before) return [];
  const first = Math.floor(before/100_000)+1, last = Math.floor(after/100_000);
  return Array.from({length:Math.max(0,last-first+1)},(_,i)=>(first+i)*100_000);
}
export function targetStats(total:number, now:Date, dailyGoal:number) {
  const end = new Date(2027,11,31), today = new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const daysLeft = Math.max(0,Math.ceil((end.getTime()-today.getTime())/86400000)+1);
  const remaining = Math.max(0,CRORE-total);
  const neededPerDay = daysLeft ? Math.ceil(remaining/daysLeft) : remaining;
  const projected = total + dailyGoal*MALA*daysLeft;
  return {percent:Math.min(100,total/CRORE*100),remaining,daysLeft,neededPerDay,neededMalasPerDay:Math.ceil(neededPerDay/MALA),projected,shortfall:projected<CRORE};
}
