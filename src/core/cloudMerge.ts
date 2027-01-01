import type {AppData, DayRecord, Session} from "./storage";
import {mergeNaamTotals} from "./naams";
import {mergeJapSessions} from "./japSession";
import {ledgerDays, mergeLedgers, newWriterId} from "./ledger";

function mergeDay(local:DayRecord|undefined,cloud:DayRecord|undefined):DayRecord{
  const source=local||cloud!;
  return {
    ...source,
    jap:Math.max(local?.jap||0,cloud?.jap||0),
    malas:Math.max(local?.malas||0,cloud?.malas||0),
    ...((local?.sec||cloud?.sec)?{sec:Math.max(local?.sec||0,cloud?.sec||0)}:{}),
    note:local?.note||cloud?.note||"",
    milestones:[...new Set([...(local?.milestones||[]),...(cloud?.milestones||[])])].sort((a,b)=>a-b)
  };
}

/** Preserve local history, merge cloud days/sessions, and avoid double-counting snapshots. */
export function mergeSadhanaData(local:AppData,cloud:AppData):AppData{
  const dayKeys=new Set([...Object.keys(local.days||{}),...Object.keys(cloud.days||{})]);
  const days:Record<string,DayRecord>={};
  for(const key of dayKeys)days[key]=mergeDay(local.days?.[key],cloud.days?.[key]);
  // When the two copies are on different days, the older copy's live day must become history, not be dropped.
  if(local.todayKey!==cloud.todayKey){
    const older=local.todayKey<cloud.todayKey?local:cloud;
    if((older.todayJap||0)>0){
      const live:DayRecord={date:older.todayKey,jap:older.todayJap,malas:older.malasToday||0,note:older.note||"",milestones:[],...(older.chantSecToday>0?{sec:Math.round(older.chantSecToday)}:{})};
      days[older.todayKey]=mergeDay(days[older.todayKey],live);
    }
  }

  const sessionMap=new Map<string,Session>();
  for(const session of [...(cloud.sessions||[]),...(local.sessions||[])])if(session?.id)sessionMap.set(session.id,session);
  const sessions=[...sessionMap.values()].sort((a,b)=>b.start-a.start);
  const preferred=local.todayKey>=cloud.todayKey?local:cloud;
  const malaSize=preferred.malaSize||108;
  // Totals come from the per-install ledgers: two phones chanting on the same day add up (see ledger.ts).
  // Copies from older app versions act as floors, which is the previous "keep the larger" rule.
  const counted=mergeLedgers(local,cloud,{
    totalJap:Math.max(local.totalJap||0,cloud.totalJap||0),
    todayKey:preferred.todayKey,
    todayJap:local.todayKey===cloud.todayKey?Math.max(local.todayJap||0,cloud.todayJap||0):(preferred.todayJap||0),
    naamTotals:mergeNaamTotals(local.naamTotals,cloud.naamTotals)
  });
  const todayJap=counted.todayJap;
  // History days: never lower than either copy's record, and at least what the ledgers say was chanted that day.
  for(const [key,jap] of Object.entries(ledgerDays(counted.ledgerBase,counted.ledger))){
    if(key===counted.todayKey||jap<=0)continue;
    const rec=days[key];
    if(!rec)days[key]={date:key,jap,malas:Math.floor(jap/malaSize),note:"",milestones:[]};
    else if(jap>rec.jap)days[key]={...rec,jap,malas:Math.max(rec.malas,Math.floor(jap/malaSize))};
  }

  const history=new Map<number,{total:number;date:string}>();
  for(const item of [...(cloud.milestoneHistory||[]),...(local.milestoneHistory||[])])if(item?.total)history.set(item.total,item);

  return {
    ...cloud,...local,
    totalJap:counted.totalJap,
    todayKey:preferred.todayKey,
    todayJap,
    ledger:counted.ledger,ledgerBase:counted.ledgerBase,ledgerStamp:counted.ledgerStamp,
    // Each install keeps its own writer; never adopt the other copy's.
    ledgerWriter:local.ledgerWriter||newWriterId(),
    chantSecToday:local.todayKey===cloud.todayKey?Math.max(local.chantSecToday||0,cloud.chantSecToday||0):(preferred.chantSecToday||0),
    beadIndex:todayJap%malaSize,
    malasToday:Math.max(preferred.malasToday||0,Math.floor(todayJap/malaSize)),
    // The streak belongs to whichever copy chanted most recently; a stale device must not revive a broken streak.
    streak:local.lastActive===cloud.lastActive?Math.max(local.streak||0,cloud.streak||0):(local.lastActive>cloud.lastActive?local.streak:cloud.streak)||0,
    lastActive:local.lastActive>cloud.lastActive?local.lastActive:cloud.lastActive,
    note:preferred.note||(local.todayKey===cloud.todayKey?(local.note||cloud.note):""),
    days,sessions,
    dailyGoal:local.dailyGoal||cloud.dailyGoal,
    dhyanGoal:local.dhyanGoal||cloud.dhyanGoal,
    theme:local.theme||cloud.theme,
    vibration:local.vibration,
    photo:local.photo,
    maharajPhotoUris:local.maharajPhotoUris||{},
    dohaIndex:Math.max(local.dohaIndex||0,cloud.dohaIndex||0),
    milestoneDates:[...new Set([...(local.milestoneDates||[]),...(cloud.milestoneDates||[])])],
    milestoneHistory:[...history.values()].sort((a,b)=>a.total-b.total),
    naamTotals:counted.naamTotals,
    // A running jap session belongs to the phone it runs on.
    japSession:local.japSession??null,
    japSessions:mergeJapSessions(local.japSessions,cloud.japSessions)
  };
}

/** What sync cares about. Two copies with the same signature need no write, which stops two phones echoing each other. */
export function syncSignature(d:AppData):string{
  const days=Object.keys(d.days||{}).sort().map(k=>{const r=d.days[k];return k+":"+(r?.jap||0)+":"+(r?.sec||0)+":"+(r?.note||"")+":"+(r?.milestones||[]).length;});
  return JSON.stringify([
    d.totalJap,d.todayKey,d.todayJap,d.malasToday,d.chantSecToday,d.streak,d.lastActive,d.note,
    d.ledger||{},d.ledgerBase||null,days,(d.sessions||[]).map(s=>s.id).sort(),
    (d.japSessions||[]).length,d.naamTotals||{},(d.milestoneHistory||[]).length,(d.milestoneDates||[]).length
  ]);
}

/** Merge the cloud copy in, but hand back the same object when nothing new arrived. */
export function mergeIfChanged(local:AppData,cloud:AppData):AppData{
  const merged=mergeSadhanaData(local,cloud);
  return syncSignature(merged)===syncSignature(local)?local:merged;
}
