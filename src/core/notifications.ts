import * as Notifications from "expo-notifications";
import {Platform} from "react-native";
export async function prepareNotifications(){
  Notifications.setNotificationHandler({handleNotification:async()=>({shouldShowAlert:true,shouldPlaySound:true,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})});
  const p=await Notifications.requestPermissionsAsync();
  if(p.granted&&Platform.OS==="android"){
    await Notifications.setNotificationChannelAsync("meditation-sound",{name:"Meditation bell",importance:Notifications.AndroidImportance.MAX,sound:"default",vibrationPattern:[0,500,250,800]});
    await Notifications.setNotificationChannelAsync("meditation-silent",{name:"Silent meditation completion",importance:Notifications.AndroidImportance.DEFAULT,sound:null,vibrationPattern:[0,500,250,800]});
  }
  return p.granted;
}
export async function scheduleBell(endTimestamp:number,soundEnabled=true){
  await Notifications.cancelAllScheduledNotificationsAsync();
  return Notifications.scheduleNotificationAsync({
    content:{title:"ध्यान पूर्ण हुआ 🙏",body:"हरे राम हरे राम, राम राम हरे हरे। हरे कृष्ण हरे कृष्ण, कृष्ण कृष्ण हरे हरे॥",sound:soundEnabled?"default":false},
    trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(endTimestamp),...(Platform.OS==="android"?{channelId:soundEnabled?"meditation-sound":"meditation-silent"}:{})}
  });
}
