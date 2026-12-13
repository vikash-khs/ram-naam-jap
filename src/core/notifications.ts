import * as Notifications from "expo-notifications";
import {Platform} from "react-native";
import {TONES, toneChannelId, toneNotificationSound, type MeditationTone} from "./tones";
import {mahimaMessage, niyamMessage, upcomingMahimaSlots, upcomingNiyamSlots, type Niyam} from "./mahima";
let foregroundBellSound=false;
/** True when the chosen meditation tone is the phone's default sound, which the app cannot play itself. */
export function setForegroundBellSound(on:boolean){foregroundBellSound=on;}
let quietMode=false;
/** While a meditation session is open, the app's own reminders stay silent (they still appear in the notification list). */
export function setQuietMode(on:boolean){quietMode=on;}
export async function prepareNotifications(){
  // When the app is open, the app itself plays the chosen meditation tone, so the bell notification stays quiet to avoid a double sound.
  Notifications.setNotificationHandler({handleNotification:async n=>{
    const quiet=quietMode&&n.request.identifier!==BELL_ID;
    return {shouldShowAlert:!quiet,shouldPlaySound:!quiet&&(n.request.identifier!==BELL_ID||foregroundBellSound),shouldSetBadge:false,shouldShowBanner:!quiet,shouldShowList:true};
  }});
  const p=await Notifications.requestPermissionsAsync();
  if(p.granted&&Platform.OS==="android"){
    await Notifications.setNotificationChannelAsync("meditation-sound",{name:"Meditation bell",importance:Notifications.AndroidImportance.MAX,sound:"default",vibrationPattern:[0,500,250,800]});
    await Notifications.setNotificationChannelAsync("jap-reminder",{name:"Daily jap reminder",importance:Notifications.AndroidImportance.HIGH,sound:"default"});
    await Notifications.setNotificationChannelAsync("naam-mahima",{name:"Naam mahima (every 2 hours)",importance:Notifications.AndroidImportance.DEFAULT,sound:"default"});
    await Notifications.setNotificationChannelAsync("niyam-reminder",{name:"Daily niyam reminder",importance:Notifications.AndroidImportance.HIGH,sound:"default"});
    for(const tone of TONES){
      await Notifications.setNotificationChannelAsync(toneChannelId(tone.id),{
        name:"Meditation complete: "+tone.en,
        importance:Notifications.AndroidImportance.MAX,
        sound:tone.id+".wav",
        vibrationPattern:[0,500,250,800],
        audioAttributes:{usage:Notifications.AndroidAudioUsage.ALARM,contentType:Notifications.AndroidAudioContentType.SONIFICATION}
      });
    }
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
export async function scheduleBell(endTimestamp:number,tone:MeditationTone="temple_bell",language:"hi"|"en"="hi"){
  await cancelBell();
  const en=language==="en";
  return Notifications.scheduleNotificationAsync({
    identifier:BELL_ID,
    content:{
      title:en?"Meditation complete 🙏":"ध्यान पूर्ण हुआ 🙏",
      body:en?"Hare Rama Hare Rama, Rama Rama Hare Hare. Hare Krishna Hare Krishna, Krishna Krishna Hare Hare.":"हरे राम हरे राम, राम राम हरे हरे। हरे कृष्ण हरे कृष्ण, कृष्ण कृष्ण हरे हरे॥",
      sound:toneNotificationSound(tone)
    },
    trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(endTimestamp),...(Platform.OS==="android"?{channelId:toneChannelId(tone)}:{})}
  });
}

export async function cancelDailyReminder(){
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(()=>{});
}
/** Repeating daily reminder at the given local time. Re-scheduling replaces the previous one. */
export async function scheduleDailyReminder(hour:number,minute:number,language:"hi"|"en"="hi",naamTitle="राम नाम",naamTitleEn="Ram Naam"){
  await cancelDailyReminder();
  const hi=language==="hi";
  return Notifications.scheduleNotificationAsync({
    identifier:REMINDER_ID,
    content:{
      title:hi?naamTitle+" जप का समय 🙏":"Time for "+naamTitleEn+" jap 🙏",
      body:hi?"आज की माला पूरी करें। "+naamTitle+"।":"Complete today's mala with devotion.",
      sound:"default"
    },
    trigger:{type:Notifications.SchedulableTriggerInputTypes.DAILY,hour,minute,...(Platform.OS==="android"?{channelId:"jap-reminder"}:{})}
  });
}

const STREAK_ID="streak-reminder";
export async function cancelStreakReminder(){
  await Notifications.cancelScheduledNotificationAsync(STREAK_ID).catch(()=>{});
}
/** One-shot evening nudge. The app moves it to the next day as soon as any jap is done today. */
export async function scheduleStreakReminder(at:Date,streak:number,language:"hi"|"en"="hi"){
  await cancelStreakReminder();
  const en=language==="en";
  return Notifications.scheduleNotificationAsync({
    identifier:STREAK_ID,
    content:{
      title:en?"Keep your streak alive 🔥":"अपना क्रम बनाए रखें 🔥",
      body:streak>0
        ?(en?"No jap yet today. Chant one mala to keep your "+streak+"-day streak.":"आज अभी जाप नहीं हुआ। "+streak+" दिन का क्रम बनाए रखने के लिए एक माला जप लें।")
        :(en?"A few minutes of naam jap today starts a new streak.":"आज कुछ पल नाम जप करें और नया क्रम शुरू करें।"),
      sound:"default"
    },
    trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:at,...(Platform.OS==="android"?{channelId:"jap-reminder"}:{})}
  });
}

const WEEKLY_ID="weekly-summary";
export async function cancelWeeklySummary(){
  await Notifications.cancelScheduledNotificationAsync(WEEKLY_ID).catch(()=>{});
}
/** Sunday-evening recap. The app re-schedules it as the week's numbers grow, so it carries the latest totals. */
export async function scheduleWeeklySummary(at:Date,title:string,body:string){
  await cancelWeeklySummary();
  return Notifications.scheduleNotificationAsync({
    identifier:WEEKLY_ID,
    content:{title,body,sound:"default"},
    trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:at,...(Platform.OS==="android"?{channelId:"jap-reminder"}:{})}
  });
}

/* Scheduled ahead for a week; the app tops this up every time it opens, so the window keeps rolling. */
const MAHIMA_DAYS=7;
async function cancelByPrefix(prefix:string){
  const all=await Notifications.getAllScheduledNotificationsAsync().catch(()=>[]);
  await Promise.all(all.filter(n=>n.identifier.startsWith(prefix)).map(n=>Notifications.cancelScheduledNotificationAsync(n.identifier).catch(()=>{})));
}
export async function cancelMahimaReminders(){await cancelByPrefix("mahima-");}
/** Naam-mahima reminders every 2 hours, 6 am to 10 pm, each with a different sourced message. */
export async function scheduleMahimaReminders(language:"hi"|"en"="hi",now=new Date()){
  // Opening the app several times a day must not rebuild a week of reminders each time: only add what is missing.
  const slots=upcomingMahimaSlots(now,MAHIMA_DAYS);
  const all=await Notifications.getAllScheduledNotificationsAsync().catch(()=>[]);
  const want=new Set(slots.map(s=>s.id));
  const have=new Map(all.filter(n=>n.identifier.startsWith("mahima-")).map(n=>[n.identifier,n]));
  const langOk=[...have.values()].every(n=>(n.content.data as {lang?:string}|undefined)?.lang===language);
  if(!langOk){await cancelMahimaReminders();have.clear();}
  await Promise.all([...have.keys()].filter(id=>!want.has(id)).map(id=>Notifications.cancelScheduledNotificationAsync(id).catch(()=>{})));
  await Promise.all(slots.filter(slot=>!have.has(slot.id)).map(slot=>{
    const m=mahimaMessage(slot.index,language);
    return Notifications.scheduleNotificationAsync({
      identifier:slot.id,
      content:{title:m.title,body:m.body,sound:"default",data:{kind:"mahima",sourceId:m.sourceId,lang:language}},
      trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:slot.at,...(Platform.OS==="android"?{channelId:"naam-mahima"}:{})}
    }).catch(()=>{});
  }));
}
export async function cancelNiyamReminders(){await cancelByPrefix("niyam-");}
/** Evening niyam reminders (6 pm and 8 pm) while today's target is not met. Call again when the target is reached. */
export async function scheduleNiyamReminders(niyam:Niyam,metToday:boolean,language:"hi"|"en"="hi",now=new Date()){
  await cancelNiyamReminders();
  for(const slot of upcomingNiyamSlots(niyam,now,metToday,MAHIMA_DAYS)){
    const m=niyamMessage(niyam,slot.day,slot.hour,language);
    await Notifications.scheduleNotificationAsync({
      identifier:slot.id,
      content:{title:m.title,body:m.body,sound:"default",data:{kind:"niyam"}},
      trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:slot.at,...(Platform.OS==="android"?{channelId:"niyam-reminder"}:{})}
    }).catch(()=>{});
  }
}
