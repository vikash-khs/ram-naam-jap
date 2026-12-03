import AsyncStorage from "@react-native-async-storage/async-storage";
export type DayRecord = {date:string;jap:number;malas:number;note:string;milestones:number[]};
export type Session = {id:string;start:number;end:number;planned:number;minutes:number};
export type AppData = {
  totalJap:number;todayKey:string;todayJap:number;beadIndex:number;malasToday:number;
  streak:number;lastActive:string;dailyGoal:number;dhyanGoal:number;theme:"system"|"light"|"dark";
  vibration:boolean;note:string;days:Record<string,DayRecord>;sessions:Session[];
  photo:string|null;maharajPhotoUris:Record<string,string>;dohaIndex:number;milestoneDates:string[];milestoneHistory:{total:number;date:string}[];
};
const KEY="ram-naam-jap-v1";
const OWNER_KEY=KEY+"-owner-uid";
const userKey=(uid:string)=>KEY+":"+uid;
export const initialData=(date:string):AppData=>({
  totalJap:0,todayKey:date,todayJap:0,beadIndex:0,malasToday:0,streak:0,lastActive:"",
  dailyGoal:100,dhyanGoal:60,theme:"system",vibration:true,note:"",days:{},sessions:[],photo:null,maharajPhotoUris:{},dohaIndex:0,milestoneDates:[],milestoneHistory:[]
});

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
      return raw?({...fallback,...JSON.parse(raw)} as AppData):fallback;
    }
    if(owner!==null)return fallback;
    const raw=await AsyncStorage.getItem(KEY);
    return raw?({...fallback,...JSON.parse(raw)} as AppData):fallback;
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
