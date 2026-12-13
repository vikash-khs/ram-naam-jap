import type {AppData} from "./storage";
import {mergeSadhanaData} from "./cloudMerge";

function sample(totalJap:number,todayJap:number):AppData{
  return {
    totalJap,todayKey:"2026-12-03",todayJap,beadIndex:todayJap%108,
    malasToday:Math.floor(todayJap/108),streak:1,lastActive:"2026-12-03",
    dailyGoal:100,dhyanGoal:60,theme:"system",vibration:true,note:"",language:"hi",onboardingComplete:true,malaSize:108,reduceMotion:false,distractionFree:false,highContrast:false,meditationSound:true,
    days:{"2026-12-02":{date:"2026-12-02",jap:120,malas:1,note:"old local",milestones:[]}},
    sessions:[{id:"local-session",start:1,end:2,planned:1,minutes:1}],
    photo:null,maharajPhotoUris:{},dohaIndex:0,milestoneDates:[],milestoneHistory:[],reminderEnabled:false,reminderHour:5,reminderMinute:0,naam:"ram",customNaam:"",lastNaam:"ram",naamTotals:{},keepAwake:false,meditationTone:"temple_bell",malaTone:"off",beadSound:false,alarmRepeat:true,showStreak:true,streakReminder:true,meditateWithMala:true,chantSecToday:0,lastTapAt:0,weeklySummary:true,hapticStrength:"light",showVerse:true,japSession:null,japSessions:[],mahimaReminders:true,niyam:null,trendJapGoal:10000
  };
}

describe("local-to-cloud sadhana migration",()=>{
  it("preserves the larger local jap total and the local day's history",()=>{
    const merged=mergeSadhanaData(sample(2388,1523),sample(1200,600));
    expect(merged.totalJap).toBe(2388);
    expect(merged.days["2026-12-02"].jap).toBe(120);
    expect(merged.days["2026-12-02"].note).toBe("old local");
  });
  it("merges daily records and sessions by date and stable ID",()=>{
    const local=sample(1200,500),cloud=sample(1300,550);
    cloud.days["2026-12-01"]={date:"2026-12-01",jap:108,malas:1,note:"cloud",milestones:[]};
    cloud.sessions.push({id:"cloud-session",start:3,end:4,planned:1,minutes:1});
    const merged=mergeSadhanaData(local,cloud);
    expect(merged.days["2026-12-01"].jap).toBe(108);
    expect(merged.sessions).toHaveLength(2);
    expect(merged.totalJap).toBe(1300);
  });
});

const base = (todayKey: string): AppData => ({...sample(0, 0), todayKey, days: {}, sessions: []});
describe("merge fixes", () => {
  it("keeps the older device's live day as history", () => {
    const phoneB = {...base("2026-12-08"), todayJap: 500, malasToday: 4, totalJap: 500, lastActive: "2026-12-08"};
    const cloudA = {...base("2026-12-09"), todayJap: 30, totalJap: 530, lastActive: "2026-12-09"};
    const merged = mergeSadhanaData(phoneB, cloudA);
    expect(merged.todayKey).toBe("2026-12-09");
    expect(merged.days["2026-12-08"].jap).toBe(500);
  });
  it("takes the streak from the most recently active copy", () => {
    const stale = {...base("2026-12-09"), streak: 30, lastActive: "2026-12-01"};
    const fresh = {...base("2026-12-09"), streak: 1, lastActive: "2026-12-09"};
    expect(mergeSadhanaData(stale, fresh).streak).toBe(1);
    expect(mergeSadhanaData(fresh, stale).streak).toBe(1);
  });
});

describe("jap sessions across devices", () => {
  it("keeps this phone's running session and joins finished sessions from both", () => {
    const rec = (id: string, start: number) => ({id, start, end: start + 60_000, activeSec: 60, jap: 10, naam: "ram"});
    const running = {id: "run", startedAt: 1, pausedAt: null, pausedMs: 0, jap: 3, naam: "ram"};
    const local = {...base("2026-12-09"), japSession: null, japSessions: [rec("a", 10)]};
    const cloud = {...base("2026-12-09"), japSession: running, japSessions: [rec("a", 10), rec("b", 20)]};
    const merged = mergeSadhanaData(local, cloud);
    expect(merged.japSession).toBeNull();
    expect(merged.japSessions.map(r => r.id)).toEqual(["b", "a"]);
    expect(mergeSadhanaData(cloud, local).japSession).toEqual(running);
  });
});
