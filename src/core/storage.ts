import AsyncStorage from "@react-native-async-storage/async-storage";
import {normalizeReminderTime} from "./calculations";
import {isNaamId, cleanCustomNaam, normalizeNaamTotals} from "./naams";
import {normalizeMeditationTone, normalizeMalaTone, type MeditationTone, type MalaTone} from "./tones";
import {normalizeHapticStrength, type HapticStrength} from "./haptics";
import {normalizeNiyam, type Niyam} from "./mahima";
import {normalizeJapGoal} from "./trends";
import {normalizeJapSessions, normalizeRunningJapSession, type JapSessionRecord, type RunningJapSession} from "./japSession";
import {cleanBase, cleanEntries, cleanStamp, isWriterId, newWriterId, type LedgerBase, type LedgerEntry, type LedgerStamp} from "./ledger";
export type DayRecord = {date:string;jap:number;malas:number;note:string;milestones:number[];sec?:number};
export type Session = {id:string;start:number;end:number;planned:number;minutes:number};
export type AppData = {
  totalJap:number;todayKey:string;todayJap:number;beadIndex:number;malasToday:number;
  streak:number;lastActive:string;dailyGoal:number;dhyanGoal:number;theme:"system"|"light"|"dark";
  vibration:boolean;note:string;language:"hi"|"en";onboardingComplete:boolean;malaSize:27|54|108|216;reduceMotion:boolean;distractionFree:boolean;highContrast:boolean;meditationSound:boolean;days:Record<string,DayRecord>;sessions:Session[];
  photo:string|null;maharajPhotoUris:Record<string,string>;dohaIndex:number;milestoneDates:string[];milestoneHistory:{total:number;date:string}[];
  reminderEnabled:boolean;reminderHour:number;reminderMinute:number;
  naam:string;customNaam:string;lastNaam:string;naamTotals:Record<string,number>;
  keepAwake:boolean;
  meditationTone:MeditationTone;malaTone:MalaTone;beadSound:boolean;alarmRepeat:boolean;
  showStreak:boolean;streakReminder:boolean;meditateWithMala:boolean;
  chantSecToday:number;lastTapAt:number;weeklySummary:boolean;
  hapticStrength:HapticStrength;showVerse:boolean;
  /** Per-install jap ledger used to merge devices without losing jap (see core/ledger.ts). Optional: older copies lack it. */
  /** The jap session running on this phone (never taken from another phone's copy), and finished sessions. */
  japSession:RunningJapSession|null;japSessions:JapSessionRecord[];
  /** Naam-mahima reminders every 2 hours (6 am–10 pm), and the daily niyam (e.g. 10,000 jap for 30 days). */
  mahimaReminders:boolean;niyam:Niyam|null;
  /** Daily jap goal used by Trends (at least 10,000). Dhyan goal is `dhyanGoal`. */
  trendJapGoal:number;
  ledger?:Record<string,LedgerEntry>;ledgerBase?:LedgerBase;ledgerStamp?:LedgerStamp|null;ledgerWriter?:string;
};
const KEY="ram-naam-jap-v1";
const OWNER_KEY=KEY+"-owner-uid";
const userKey=(uid:string)=>KEY+":"+uid;
export const initialData=(date:string):AppData=>({
  totalJap:0,todayKey:date,todayJap:0,beadIndex:0,malasToday:0,streak:0,lastActive:"",
  dailyGoal:100,dhyanGoal:60,theme:"system",vibration:true,note:"",language:"hi",onboardingComplete:false,malaSize:108,reduceMotion:false,distractionFree:false,highContrast:false,meditationSound:true,days:{},sessions:[],photo:null,maharajPhotoUris:{},dohaIndex:0,milestoneDates:[],milestoneHistory:[],reminderEnabled:false,reminderHour:5,reminderMinute:0,
  naam:"ram",customNaam:"",lastNaam:"ram",naamTotals:{},keepAwake:false,
  meditationTone:"temple_bell",malaTone:"off",beadSound:false,alarmRepeat:true,
  showStreak:true,streakReminder:true,meditateWithMala:true,
  chantSecToday:0,lastTapAt:0,weeklySummary:true,
  hapticStrength:"light",showVerse:true,
  japSession:null,japSessions:[],
  mahimaReminders:true,niyam:null,trendJapGoal:10_000,
  ledgerWriter:newWriterId()
});
export function normalizeData(value:unknown,fallback:AppData):AppData{
  if(!value||typeof value!=="object"||Array.isArray(value))return fallback;
  const raw=value as Partial<AppData>;
  const number=(v:unknown,otherwise:number)=>typeof v==="number"&&Number.isFinite(v)?Math.max(0,Math.floor(v)):otherwise;
  const theme=raw.theme==="light"||raw.theme==="dark"||raw.theme==="system"?raw.theme:fallback.theme;
  const malaSize=raw.malaSize===27||raw.malaSize===54||raw.malaSize===108||raw.malaSize===216?raw.malaSize:fallback.malaSize;
  return {
    ...fallback,...raw,
    totalJap:number(raw.totalJap,fallback.totalJap),
    todayJap:number(raw.todayJap,fallback.todayJap),
    beadIndex:Math.min(malaSize-1,number(raw.beadIndex,fallback.beadIndex)),
    malasToday:number(raw.malasToday,fallback.malasToday),
    streak:number(raw.streak,fallback.streak),
    dailyGoal:Math.max(1,number(raw.dailyGoal,fallback.dailyGoal)),
    dhyanGoal:Math.max(5,number(raw.dhyanGoal,fallback.dhyanGoal)),
    theme,
    language:raw.language==="en"||raw.language==="hi"?raw.language:fallback.language,
    onboardingComplete:typeof raw.onboardingComplete==="boolean"?raw.onboardingComplete:typeof raw.totalJap==="number",
    malaSize,
    reduceMotion:typeof raw.reduceMotion==="boolean"?raw.reduceMotion:fallback.reduceMotion,
    distractionFree:typeof raw.distractionFree==="boolean"?raw.distractionFree:fallback.distractionFree,
    highContrast:typeof raw.highContrast==="boolean"?raw.highContrast:fallback.highContrast,
    meditationSound:typeof raw.meditationSound==="boolean"?raw.meditationSound:fallback.meditationSound,
    note:typeof raw.note==="string"?raw.note:fallback.note,
    days:raw.days&&typeof raw.days==="object"&&!Array.isArray(raw.days)?raw.days:fallback.days,
    sessions:Array.isArray(raw.sessions)?raw.sessions.filter(item=>item&&typeof item==="object"&&typeof item.id==="string"&&typeof item.start==="number"&&typeof item.end==="number"&&typeof item.minutes==="number"):fallback.sessions,
    photo:typeof raw.photo==="string"?raw.photo:null,
    maharajPhotoUris:raw.maharajPhotoUris&&typeof raw.maharajPhotoUris==="object"?raw.maharajPhotoUris:{},
    dohaIndex:number(raw.dohaIndex,fallback.dohaIndex),
    milestoneDates:Array.isArray(raw.milestoneDates)?raw.milestoneDates.filter(x=>typeof x==="string"):[],
    milestoneHistory:Array.isArray(raw.milestoneHistory)?raw.milestoneHistory.filter(x=>x&&typeof x.total==="number"&&typeof x.date==="string"):[],
    keepAwake:typeof raw.keepAwake==="boolean"?raw.keepAwake:false,
    meditationTone:normalizeMeditationTone(raw.meditationTone,raw.meditationSound),
    malaTone:normalizeMalaTone(raw.malaTone),
    beadSound:typeof raw.beadSound==="boolean"?raw.beadSound:false,
    alarmRepeat:typeof raw.alarmRepeat==="boolean"?raw.alarmRepeat:true,
    showStreak:typeof raw.showStreak==="boolean"?raw.showStreak:true,
    streakReminder:typeof raw.streakReminder==="boolean"?raw.streakReminder:true,
    meditateWithMala:typeof raw.meditateWithMala==="boolean"?raw.meditateWithMala:true,
    chantSecToday:typeof raw.chantSecToday==="number"&&Number.isFinite(raw.chantSecToday)?Math.max(0,raw.chantSecToday):0,
    lastTapAt:number(raw.lastTapAt,0),
    weeklySummary:typeof raw.weeklySummary==="boolean"?raw.weeklySummary:true,
    showVerse:typeof raw.showVerse==="boolean"?raw.showVerse:true,
    // Vibration on/off follows the haptic strength, so older code paths that read it stay consistent.
    ...(()=>{const h=normalizeHapticStrength(raw.hapticStrength,raw.vibration);return {hapticStrength:h,vibration:h!=="off"};})(),
    naam:isNaamId(raw.naam)?raw.naam:"ram",
    customNaam:cleanCustomNaam(raw.customNaam),
    lastNaam:isNaamId(raw.lastNaam)?raw.lastNaam:"ram",
    // Jap recorded before name selection existed was all Ram Naam.
    naamTotals:(()=>{const t=normalizeNaamTotals(raw.naamTotals);const total=number(raw.totalJap,0);return Object.keys(t).length===0&&total>0?{ram:total}:t;})(),
    reminderEnabled:typeof raw.reminderEnabled==="boolean"?raw.reminderEnabled:false,
    japSession:normalizeRunningJapSession(raw.japSession),
    mahimaReminders:typeof raw.mahimaReminders==="boolean"?raw.mahimaReminders:true,
    niyam:normalizeNiyam(raw.niyam),
    trendJapGoal:normalizeJapGoal(raw.trendJapGoal),
    japSessions:normalizeJapSessions(raw.japSessions),
    // Ledger fields are cleaned but never created here: a copy without a ledger must stay a "floor" when merged.
    ...(raw.ledger!==undefined?{ledger:cleanEntries(raw.ledger)}:{}),
    ...(raw.ledgerBase!==undefined?{ledgerBase:cleanBase(raw.ledgerBase)}:{}),
    ...(raw.ledgerStamp!==undefined?{ledgerStamp:cleanStamp(raw.ledgerStamp)}:{}),
    ledgerWriter:isWriterId(raw.ledgerWriter)?raw.ledgerWriter:isWriterId(fallback.ledgerWriter)?fallback.ledgerWriter:newWriterId(),
    ...(()=>{const r=normalizeReminderTime(raw.reminderHour,raw.reminderMinute);return {reminderHour:r.hour,reminderMinute:r.minute};})()
  };
}

/**
 * Before the first account signs in, load the legacy local copy.
 * Once it is claimed, never expose that copy to a different Google account.
 */
export async function loadData(fallback:AppData,uid?:string):Promise<AppData>{
  try{
    const owner=await AsyncStorage.getItem(OWNER_KEY);
    if(uid){
      const key=owner===uid?userKey(uid):owner===null?KEY:userKey(uid);
      const raw=await AsyncStorage.getItem(key);
      return raw?normalizeData(JSON.parse(raw),fallback):fallback;
    }
    if(owner!==null)return fallback;
    const raw=await AsyncStorage.getItem(KEY);
    return raw?normalizeData(JSON.parse(raw),fallback):fallback;
  }catch{return fallback}
}

export async function saveData(data:AppData,uid?:string){
  if(uid){
    await AsyncStorage.setItem(userKey(uid),JSON.stringify(data));
    await AsyncStorage.setItem(OWNER_KEY,uid);
    await AsyncStorage.removeItem(KEY);
    return;
  }
  // Never save a signed-out user's in-memory state into a shared legacy key.
  const owner=await AsyncStorage.getItem(OWNER_KEY);
  if(owner!==null)return;
  await AsyncStorage.setItem(KEY,JSON.stringify(data));
}

export async function clearData(uid?:string){
  if(uid){
    await AsyncStorage.removeItem(userKey(uid));
    const owner=await AsyncStorage.getItem(OWNER_KEY);
    if(owner===uid)await AsyncStorage.removeItem(OWNER_KEY);
    return;
  }
  await AsyncStorage.removeItem(KEY);
  await AsyncStorage.removeItem(OWNER_KEY);
}
