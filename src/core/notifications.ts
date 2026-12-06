import * as Notifications from "expo-notifications";
import {Platform} from "react-native";
export async function prepareNotifications(){
  Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowAlert:true,shouldPlaySound:true,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})});
  const p=await Notifications.requestPermissionsAsync();
  if(p.granted&&Platform.OS==="android"){
    await Notifications.setNotificationChannelAsync("meditation-sound",{name:"Meditation bell",importance:Notifications.AndroidImportance.MAX,sound:"default",vibrationPattern:[0,500,250,800]});
    await Notifications.setNotificationChannelAsync("jap-reminder",{name:"Daily jap reminder",importance:Notifications.AndroidImportance.HIGH,sound:"default"});
    await Notifications.setNotificationChannelAsync("meditation-silent",{name:"Silent meditation completion",importance:Notifications.AndroidImportance.DEFAULT,sound:null,vibrationPattern:[0,500,250,800]});
  }
  return p.granted;
}
const BELL_ID="meditation-bell";
const REMINDER_ID="daily-jap-reminder";
/** Cancel only the meditation bell so the daily jap reminder is never wiped by a timer action. */
export async function cancelBell(){
  await Notifications.cancelScheduledNotificationAsync(BELL_ID).catch(()=>{});
}
export async function scheduleBell(endTimestamp:number,soundEnabled=true){
  await cancelBell();
  return Notifications.scheduleNotificationAsync({
    identifier:BELL_ID,
    content:{title:"ध्यान पूर्ण हुआ 🙏",body:"हरे राम हरे राम, राम राम हरे हरे। हरे कृष्ण हरे कृष्ण, कृष्ण कृष्ण हरे हरे॥",sound:soundEnabled?"default":false},
    trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(endTimestamp),...(Platform.OS==="android"?{channelId:soundEnabled?"meditation-sound":"meditation-silent"}:{})}
  });
}

export async function cancelDailyReminder(){
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(()=>{});
}
/** Repeating daily reminder at the given local time. Re-scheduling replaces the previous one. */
export async function scheduleDailyReminder(hour:number,minute:number,language:"hi"|"en"="hi",naamTitle="राम नाम"){
  await cancelDailyReminder();
  const hi=language==="hi";
  return Notifications.scheduleNotificationAsync({
    identifier:REMINDER_ID,
    content:{
      title:hi?naamTitle+" जप का समय 🙏":"Time for your naam jap 🙏",
      body:hi?"आज की माला पूरी करें। "+naamTitle+"।":"Complete today's mala with devotion.",
      sound:"default"
    },
    trigger:{type:Notifications.SchedulableTriggerInputTypes.DAILY,hour,minute,...(Platform.OS==="android"?{channelId:"jap-reminder"}:{})}
  });
}
