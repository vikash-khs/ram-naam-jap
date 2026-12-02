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
export const initialData=(date:string):AppData=>({
  totalJap:0,todayKey:date,todayJap:0,beadIndex:0,malasToday:0,streak:0,lastActive:"",
  dailyGoal:100,dhyanGoal:60,theme:"system",vibration:true,note:"",days:{},sessions:[],photo:null,maharajPhotoUris:{},dohaIndex:0,milestoneDates:[],milestoneHistory:[]
});
export async function loadData(fallback:AppData):Promise<AppData>{
  try{const raw=await AsyncStorage.getItem(KEY);return raw?({...fallback,...JSON.parse(raw)} as AppData):fallback}catch{return fallback}
}
export async function saveData(data:AppData){await AsyncStorage.setItem(KEY,JSON.stringify(data))}
