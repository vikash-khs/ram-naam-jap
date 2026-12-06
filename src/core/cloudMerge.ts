import type {AppData, DayRecord, Session} from "./storage";
import {mergeNaamTotals} from "./naams";

function mergeDay(local:DayRecord|undefined,cloud:DayRecord|undefined):DayRecord{
  const source=local||cloud!;
  return {
    ...source,
    jap:Math.max(local?.jap||0,cloud?.jap||0),
    malas:Math.max(local?.malas||0,cloud?.malas||0),
    note:local?.note||cloud?.note||"",
    milestones:[...new Set([...(local?.milestones||[]),...(cloud?.milestones||[])])].sort((a,b)=>a-b)
  };
}

/** Preserve local history, merge cloud days/sessions, and avoid double-counting snapshots. */
export function mergeSadhanaData(local:AppData,cloud:AppData):AppData{
  const dayKeys=new Set([...Object.keys(local.days||{}),...Object.keys(cloud.days||{})]);
  const days:Record<string,DayRecord>={};
  for(const key of dayKeys)days[key]=mergeDay(local.days?.[key],cloud.days?.[key]);

  const sessionMap=new Map<string,Session>();
  for(const session of [...(cloud.sessions||[]),...(local.sessions||[])])if(session?.id)sessionMap.set(session.id,session);
  const sessions=[...sessionMap.values()].sort((a,b)=>b.start-a.start);
  const preferred=local.todayKey>=cloud.todayKey?local:cloud;
  const todayJap=local.todayKey===cloud.todayKey
    ?Math.max(local.todayJap||0,cloud.todayJap||0):(preferred.todayJap||0);
  const malaSize=preferred.malaSize||108;

  const history=new Map<number,{total:number;date:string}>();
  for(const item of [...(cloud.milestoneHistory||[]),...(local.milestoneHistory||[])])if(item?.total)history.set(item.total,item);

  return {
    ...cloud,...local,
    totalJap:Math.max(local.totalJap||0,cloud.totalJap||0),
    todayKey:preferred.todayKey,
    todayJap,
    beadIndex:todayJap%malaSize,
    malasToday:Math.max(preferred.malasToday||0,Math.floor(todayJap/malaSize)),
    streak:Math.max(local.streak||0,cloud.streak||0),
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
    naamTotals:mergeNaamTotals(local.naamTotals,cloud.naamTotals)
  };
}
