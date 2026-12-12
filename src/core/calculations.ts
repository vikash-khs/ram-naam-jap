export const MALA = 108;
export const CRORE = 10_000_000;
export const TARGET_DATE = "2027-12-31";
export const en = (n:number) => Math.floor(n).toLocaleString("en-IN");
export const dayKey = (d:Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
export function rollDay(previousKey:string, now:Date) { return previousKey === dayKey(now) ? previousKey : dayKey(now); }
/** Total-jap celebrations come every 1 lakh (1,00,000). Older 5,000-step entries stay in history untouched. */
export const MILESTONE_STEP = 1_00_000;
export const isLakhMilestone = (total:number) => total > 0 && total % MILESTONE_STEP === 0;
export function milestoneCrossings(before:number, after:number) {
  if (after <= before) return [];
  const first = Math.floor(before/MILESTONE_STEP)+1, last = Math.floor(after/MILESTONE_STEP);
  return Array.from({length:Math.max(0,last-first+1)},(_,i)=>(first+i)*MILESTONE_STEP);
}
export function targetStats(total:number, now:Date, dailyGoal:number) {
  const end = new Date(2027,11,31), today = new Date(now.getFullYear(),now.getMonth(),now.getDate());
  const daysLeft = Math.max(0,Math.ceil((end.getTime()-today.getTime())/86400000)+1);
  const remaining = Math.max(0,CRORE-total);
  const neededPerDay = daysLeft ? Math.ceil(remaining/daysLeft) : remaining;
  const projected = total + dailyGoal*MALA*daysLeft;
  return {percent:Math.min(100,total/CRORE*100),remaining,daysLeft,neededPerDay,neededMalasPerDay:Math.ceil(neededPerDay/MALA),projected,shortfall:projected<CRORE};
}

/** Normalise a reminder time to a valid hour/minute (30-minute steps are applied by the UI). */
export function normalizeReminderTime(hour:unknown,minute:unknown,fallback={hour:5,minute:0}){
  const h=typeof hour==="number"&&Number.isFinite(hour)?Math.floor(hour):fallback.hour;
  const m=typeof minute==="number"&&Number.isFinite(minute)?Math.floor(minute):fallback.minute;
  return {hour:Math.min(23,Math.max(0,h)),minute:Math.min(59,Math.max(0,m))};
}
/** Shift a reminder time by delta minutes, wrapping around midnight. */
export function shiftReminderTime(hour:number,minute:number,deltaMinutes:number){
  const total=((hour*60+minute+deltaMinutes)%1440+1440)%1440;
  return {hour:Math.floor(total/60),minute:total%60};
}
export const formatClock=(hour:number,minute:number)=>String(hour).padStart(2,"0")+":"+String(minute).padStart(2,"0");

/** The last n days ending today (oldest first) with jap counts, for consistency heatmaps. */
export function lastNDays(days:Record<string,{jap:number}|undefined>,n:number,now:Date,todayJap:number){
  const out:{key:string;jap:number;weekday:number}[]=[];
  for(let i=n-1;i>=0;i--){
    const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-i);
    const key=dayKey(d);
    const stored=days[key]?.jap||0;
    out.push({key,jap:i===0?Math.max(stored,todayJap):stored,weekday:d.getDay()});
  }
  return out;
}
/** 0 = none, 1 = under half the goal, 2 = under the goal, 3 = goal reached. */
export function heatLevel(jap:number,goalJap:number){
  if(jap<=0)return 0;
  const r=jap/Math.max(1,goalJap);
  return r>=1?3:r>=0.5?2:1;
}
export const WEEKDAY_HI=["र","सो","मं","बु","गु","शु","श"];
export const WEEKDAY_EN=["S","M","T","W","T","F","S"];

/** Longest run of consecutive days with any jap, across all recorded days (plus live todayJap). */
export function longestStreak(days:Record<string,{jap:number}|undefined>,todayKey:string,todayJap:number){
  const keys=new Set(Object.keys(days).filter(k=>(days[k]?.jap||0)>0));
  if(todayJap>0)keys.add(todayKey);
  const sorted=[...keys].sort();
  let best=0,run=0,prev:Date|null=null;
  for(const k of sorted){
    const [y,m,d]=k.split("-").map(Number);
    const cur=new Date(y,m-1,d);
    run=prev&&Math.round((cur.getTime()-prev.getTime())/86400000)===1?run+1:1;
    best=Math.max(best,run);
    prev=cur;
  }
  return best;
}
/** Average jap per active day over the last n days (0 if none). */
export function averageActive(cells:{jap:number}[]){
  const active=cells.filter(c=>c.jap>0);
  return active.length?Math.round(active.reduce((t,c)=>t+c.jap,0)/active.length):0;
}

export const GOAL_PRESETS=[1,3,5,11,21,51,108] as const;
export const clampGoal=(n:number)=>Math.min(1000,Math.max(1,Math.round(n)));
/** Malas left to reach today's goal (0 when reached). */
export function malasRemaining(todayJap:number,goalMalas:number,malaSize:number){
  const left=Math.max(0,goalMalas*malaSize-todayJap);
  return Math.ceil(left/Math.max(1,malaSize));
}

/** "Big day" badges: total jap chanted within a single day. */
export const DAY_BADGES = [10000, 20000, 30000, 40000, 50000] as const;
export const badgeLabel = (threshold: number) => threshold / 1000 + "K";

/** How many days have reached each badge (today counted with its live total). */
export function dayBadgeCounts(days: Record<string, {jap: number} | undefined>, todayKey: string, todayJap: number) {
  const totals: Record<string, number> = {};
  for (const [key, rec] of Object.entries(days)) totals[key] = rec?.jap || 0;
  totals[todayKey] = Math.max(totals[todayKey] || 0, todayJap);
  const counts: Record<number, number> = {};
  for (const t of DAY_BADGES) counts[t] = Object.values(totals).filter(j => j >= t).length;
  return counts;
}

/** Badges newly earned when today's count moves from `before` to `after`. */
export const newDayBadges = (before: number, after: number) => DAY_BADGES.filter(t => before < t && after >= t);

/** The next badge today and how many jap are still needed for it (null once 50K is reached). */
export function nextDayBadge(todayJap: number) {
  const next = DAY_BADGES.find(t => todayJap < t);
  return next ? {threshold: next, remaining: next - todayJap} : null;
}

/** Streak lengths worth celebrating. */
export const STREAK_MILESTONES = [7, 21, 40, 108, 365] as const;

/**
 * When the evening "keep your streak" reminder should next fire:
 * today at the given hour if nothing is chanted yet and that time is still ahead, otherwise tomorrow.
 */
export function nextStreakReminder(now: Date, todayJap: number, hour = 20) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, 0, 0, 0);
  if (todayJap === 0 && today.getTime() > now.getTime()) return today;
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hour, 0, 0, 0);
}
