import {mergeSadhanaData} from "./cloudMerge";
import type {AppData} from "./storage";

function sample(totalJap:number,todayJap:number):AppData{
  return {
    totalJap,todayKey:"2026-12-03",todayJap,beadIndex:todayJap%108,
    malasToday:Math.floor(todayJap/108),streak:1,lastActive:"2026-12-03",
    dailyGoal:100,dhyanGoal:60,theme:"system",vibration:true,note:"",language:"hi",onboardingComplete:true,malaSize:108,reduceMotion:false,distractionFree:false,highContrast:false,meditationSound:true,
    days:{"2026-12-02":{date:"2026-12-02",jap:120,malas:1,note:"old local",milestones:[]}},
    sessions:[{id:"local-session",start:1,end:2,planned:1,minutes:1}],
    photo:null,maharajPhotoUris:{},dohaIndex:0,milestoneDates:[],milestoneHistory:[],reminderEnabled:false,reminderHour:5,reminderMinute:0,naam:"ram",customNaam:"",lastNaam:"ram",naamTotals:{},keepAwake:false,meditationTone:"temple_bell",malaTone:"off",beadSound:false,alarmRepeat:true,showStreak:true,streakReminder:true,meditateWithMala:true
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
