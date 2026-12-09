import React, {useEffect, useMemo, useRef, useState} from "react";
import {
  Alert, Animated, AppState, Easing, Image, LayoutAnimation, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet,
  UIManager, Vibration, View, useColorScheme
} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {Text, TextInput} from "./components/AppText";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Ionicons from "@expo/vector-icons/Ionicons";
import {playTone, stopTone, previewTone} from "./components/sounds";
import {TONES, toneLabel, isToneId, type MeditationTone, type MalaTone} from "./core/tones";
import LottieView from "lottie-react-native";
import {SafeAreaProvider, SafeAreaView} from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import {useFonts} from "expo-font";
import {TiroDevanagariHindi_400Regular} from "@expo-google-fonts/tiro-devanagari-hindi";
import {StatusBar} from "expo-status-bar";
import {activateKeepAwakeAsync,deactivateKeepAwake} from "expo-keep-awake";
import {AppData, DayRecord, Session, clearData, initialData, loadData, saveData} from "./core/storage";
import {dayKey, en, milestoneCrossings, targetStats, MALA, shiftReminderTime, formatClock, lastNDays, heatLevel, WEEKDAY_HI, WEEKDAY_EN, longestStreak, averageActive, DAY_BADGES, badgeLabel, dayBadgeCounts, newDayBadges, nextDayBadge, STREAK_MILESTONES, nextStreakReminder, GOAL_PRESETS, clampGoal, malasRemaining} from "./core/calculations";
import {mergeSadhanaData} from "./core/cloudMerge";
import {firebaseConfigured, auth, signInWithGoogle, signOutFromGoogle, reauthenticateWithGoogle, deleteSignedInUser} from "./services/firebase";
import {googleAuthErrorMessage} from "./core/googleAuthMessages";
import {loadCloudData, syncCloudData, deleteCloudData, getAccountDeletionMarker, clearAccountDeletionMarker, watchAccountDeletion} from "./services/cloudSync";
import {t} from "./core/i18n";
import {addJap, reachesGoal, removeJap} from "./core/japCount";
import {prepareImport} from "./core/backupImport";
import {monthSummary, monthTotals, personalRecords} from "./core/stats";
import {HAPTIC_STRENGTHS, hapticLabel, freshMilestone, type HapticStrength} from "./core/haptics";
import {addChantTime, paceJapPerMin, minutesToGoal, formatDuration, weekSummary, nextWeeklySummary} from "./core/pace";
import {updateJapWidget} from "./widget/taskHandler";
import {getInstallId} from "./services/installId";
import {settle, writerFor} from "./core/ledger";
import {historyMonths, achievements, type Achievement} from "./core/history";
import {startJapSession, pauseJapSession, resumeJapSession, japSessionElapsedMs, countInJapSession, finishJapSession, summarizeJapSession, type JapSessionRecord} from "./core/japSession";
import {NAAMS, naamInfo, naamTheme, shortNaam, centerFontSize, cleanCustomNaam, CUSTOM_MAX} from "./core/naams";
import AlwaysOnJap from "./components/AlwaysOnJap";
import {onAuthStateChanged, type User} from "firebase/auth";
import {useNetInfo} from "@react-native-community/netinfo";
import {prepareNotifications, scheduleBell, cancelBell, scheduleDailyReminder, cancelDailyReminder, setForegroundBellSound, scheduleStreakReminder, cancelStreakReminder, setQuietMode, scheduleWeeklySummary, cancelWeeklySummary} from "./core/notifications";
import dohas from "./data/dohas.json";
import premanandTeachings from "./data/premanand-teachings.json";
import premanandPhotos from "./data/premanand-photos.json";
// Each weight is loaded from its own file: importing the package index would also bundle four unused italic fonts (~8 MB).
const GoogleSans_400Regular=require("@expo-google-fonts/google-sans/400Regular/GoogleSans_400Regular.ttf");
const GoogleSans_500Medium=require("@expo-google-fonts/google-sans/500Medium/GoogleSans_500Medium.ttf");
const GoogleSans_600SemiBold=require("@expo-google-fonts/google-sans/600SemiBold/GoogleSans_600SemiBold.ttf");
const GoogleSans_700Bold=require("@expo-google-fonts/google-sans/700Bold/GoogleSans_700Bold.ttf");

const GOLD="#F6C879";
const durations=[12,24,36,48,60,120,240,360];
type Running={start:number;planned:number;pausedAt:number|null;elapsedBefore:number;startedAt?:number};
const SESSION_KEY="ram-naam-running-session-v1";
type Palette={
  bg:string;surface:string;surface2:string;ink:string;muted:string;line:string;
  gold:string;accent:string;soft:string;heroText:string;nav:string;
};
const light:Palette={
  bg:"#F4F0E9",surface:"#FFFFFF",surface2:"#F8F3EC",ink:"#201B42",muted:"#817D8A",
  line:"#E8E0D5",gold:"#D69C42",accent:"#D96E28",soft:"#F7EBDD",heroText:"#FFF8ED",nav:"#FFFCF7"
};
const night:Palette={
  bg:"#090F20",surface:"#121B31",surface2:"#17233D",ink:"#F8F2E8",muted:"#9BA8C0",
  line:"#273652",gold:"#F6C879",accent:"#F28A43",soft:"#29334D",heroText:"#FFF8ED",nav:"#10192B"
};
const hindiDate=(date:Date,language:"hi"|"en"="hi")=>date.toLocaleDateString(language==="en"?"en-IN":"hi-IN",{weekday:"long",day:"numeric",month:"long"});
const greeting=(date:Date,language:"hi"|"en"="hi")=>{const h=date.getHours();return language==="en"?(h<11?"Good morning":h<16?"Good afternoon":h<20?"Good evening":"Good night"):(h<11?"सुप्रभात":h<16?"शुभ दोपहर":h<20?"शुभ संध्या":"शुभ रात्रि")};

function App(){return <SafeAreaProvider><AppShell/></SafeAreaProvider>}
export default App;

function AppShell(){
  const today=dayKey(new Date()), scheme=useColorScheme();
  const [data,setData]=useState<AppData>(initialData(today));
  /** Pick the Hindi or English text for the current app language. */
  const L=(hi:string,en:string)=>data.language==="en"?en:hi;
  const [ready,setReady]=useState(false);
  const [tab,setTab]=useState("साधना");
  const [aod,setAod]=useState(false);
  const [progressView,setProgressView]=useState<"journey"|"sankalp">("journey");
  const [naamOpen,setNaamOpen]=useState(false);
  const [addOpen,setAddOpen]=useState(false);
  const [goalEdit,setGoalEdit]=useState(false);
  const [pickedDay,setPickedDay]=useState<string|null>(null);
  const [addDraft,setAddDraft]=useState("");
  const [toast,setToast]=useState<{text:string;undo?:()=>void}|null>(null);
  const toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const focusRef=useRef(false);
  const heldToasts=useRef<string[]>([]);
  const showToast=(text:string,undo?:()=>void)=>{
    // During a meditation session nothing pops up; a notice without Undo waits until the session ends.
    if(focusRef.current){if(!undo)heldToasts.current.push(text);return;}
    if(toastTimer.current)clearTimeout(toastTimer.current);
    setToast({text,undo});
    toastTimer.current=setTimeout(()=>setToast(null),undo?5000:3200);
  };
  const [customDraft,setCustomDraft]=useState("");
  const [session,setSession]=useState<Running|null>(null);
  const loadedUidRef=useRef<string|null>(null);
  const [notifReady,setNotifReady]=useState(false);
  const lateCompletion=useRef(false);
  const sessionRestored=useRef(false);
  // A running meditation is saved, so it survives Android closing the app; on reopen it continues or completes.
  useEffect(()=>{
    if(!sessionRestored.current)return;
    void (session?AsyncStorage.setItem(SESSION_KEY,JSON.stringify(session)):AsyncStorage.removeItem(SESSION_KEY)).catch(()=>{});
  },[session]);
  useEffect(()=>{
    (async()=>{
      try{
        const raw=await AsyncStorage.getItem(SESSION_KEY);
        const saved=raw?JSON.parse(raw) as Running:null;
        if(saved&&typeof saved.start==="number"&&typeof saved.planned==="number")setSession(saved);
      }catch{}
      sessionRestored.current=true;
    })();
  },[]);
  const [now,setNow]=useState(Date.now());
  const [medChoice,setMedChoice]=useState(24);
  const [celebration,setCelebration]=useState<number|null>(null);
  const [celebrationKind,setCelebrationKind]=useState<"total"|"day"|"streak">("total");
  const heldCelebrations=useRef<{kind:"total"|"day"|"streak";value:number}[]>([]);
  const celebrate=(kind:"total"|"day"|"streak",value:number)=>{
    if(focusRef.current){heldCelebrations.current.push({kind,value});return;}
    setCelebrationKind(kind);setCelebration(value);
  };
  const [meditationCompleted,setMeditationCompleted]=useState(false);
  const [japSummary,setJapSummary]=useState<JapSessionRecord|null>(null);
  const [historyOpen,setHistoryOpen]=useState(false);
  const [historyMonthsShown,setHistoryMonthsShown]=useState(3);
  const [achievementsOpen,setAchievementsOpen]=useState(false);
  const [voiceTab,setVoiceTab]=useState<"मानस"|"महाराज जी">("मानस");
  const [photoBusy,setPhotoBusy]=useState(false);
  const [authReady,setAuthReady]=useState(false);
  const [authUser,setAuthUser]=useState<User|null>(null);
  const [dataOwnerUid,setDataOwnerUid]=useState<string|null>(null);
  const [signInBusy,setSignInBusy]=useState(false);
  const [authError,setAuthError]=useState("");
  const [syncStatus,setSyncStatus]=useState<"syncing"|"synced"|"pending">("pending");
  const [syncNote,setSyncNote]=useState("");
  const [cloudBaselineUid,setCloudBaselineUid]=useState<string|null>(null);
  const [syncRetryKey,setSyncRetryKey]=useState(0);
  const deletingAccountRef=useRef(false);
  const remoteDeletionRef=useRef(false);
  const network=useNetInfo();
  const online=network.isConnected===true&&network.isInternetReachable!==false;
  const [fontsLoaded]=useFonts({Tiro:TiroDevanagariHindi_400Regular,GoogleSans_400Regular,GoogleSans_500Medium,GoogleSans_600SemiBold,GoogleSans_700Bold,...Ionicons.font});
  const dark=data.theme==="dark"||(data.theme==="system"&&scheme==="dark");
  const basePalette=dark?night:light;
  const th=naamTheme(data.naam);
  const c0=data.highContrast?{...basePalette,muted:dark?"#D6DFEE":"#514B58"}:basePalette;
  // A soft page tint follows the chosen name in light mode (saffron for Ram, yellow for Radha).
  const c=!dark&&!data.highContrast&&th.bgLight?{...c0,bg:th.bgLight}:c0;
  const info=naamInfo(data.naam,data.customNaam,data.language);
  const screenMotion=useRef(new Animated.Value(1)).current;
  const japScale=useRef(new Animated.Value(1)).current;
  const malaPulse=useRef(new Animated.Value(1)).current;
  const beadPulse=useRef(new Animated.Value(1)).current;
  useEffect(()=>{
    if(!session||session.pausedAt)return;
    void activateKeepAwakeAsync("meditation-session");
    return()=>{void deactivateKeepAwake("meditation-session");};
  },[!!session&&!session.pausedAt]);

  useEffect(()=>{
    if(data.reduceMotion){malaPulse.setValue(1);return;}
    const breathing=Animated.loop(Animated.sequence([
      Animated.timing(malaPulse,{toValue:1.035,duration:2600,easing:Easing.inOut(Easing.sin),useNativeDriver:true}),
      Animated.timing(malaPulse,{toValue:0.985,duration:2600,easing:Easing.inOut(Easing.sin),useNativeDriver:true})
    ]));
    breathing.start();
    return()=>breathing.stop();
  },[malaPulse,data.reduceMotion]);

  useEffect(()=>{
    if(Platform.OS==="android"&&UIManager.setLayoutAnimationEnabledExperimental){
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  },[]);
  useEffect(()=>{
    if(data.reduceMotion){screenMotion.setValue(1);return;}
    screenMotion.setValue(0.98);
    const animation=Animated.timing(screenMotion,{
      toValue:1,duration:180,easing:Easing.out(Easing.cubic),useNativeDriver:true
    });
    animation.start();
    return()=>animation.stop();
  },[tab,screenMotion,data.reduceMotion]);
  useEffect(()=>{
    const on=data.keepAwake&&tab==="साधना"&&!aod&&ready;
    if(!on)return;
    void activateKeepAwakeAsync("jap-screen").catch(()=>{});
    return()=>{void Promise.resolve().then(()=>deactivateKeepAwake("jap-screen")).catch(()=>{});};
  },[data.keepAwake,tab,aod,ready]);
  // Celebrations come only from chanting on this phone, never from loading saved data or merging the cloud copy.
  const silentUntil=useRef(0);
  const quietDataChange=()=>{silentUntil.current=Date.now()+2000;};
  const prevTodayJap=useRef<number|null>(null);
  useEffect(()=>{
    const before=prevTodayJap.current;
    prevTodayJap.current=ready?data.todayJap:null;
    if(before===null||!ready||Date.now()<silentUntil.current)return;
    const earned=newDayBadges(before,data.todayJap);
    if(earned.length){
      if(data.vibration)Vibration.vibrate([0,200,100,200,100,400],false);
      celebrate("day",earned[earned.length-1]);
    }
    else if(reachesGoal(before,data.todayJap,data.dailyGoal*(data.malaSize||MALA))){
      if(data.vibration)void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
      showToast(L("🎉 आज का लक्ष्य पूर्ण हुआ — जय श्री राम 🙏","🎉 Today's goal complete — Jai Shri Ram 🙏"));
    }
  },[data.todayJap]);
  // Keep the home-screen widget in step with today's count (debounced so fast tapping stays smooth).
  useEffect(()=>{
    if(!ready||Platform.OS!=="android")return;
    const timer=setTimeout(()=>{void updateJapWidget({
      todayKey:data.todayKey,todayJap:data.todayJap,malasToday:data.malasToday,goalJap:data.dailyGoal*(data.malaSize||MALA),
      streak:data.streak,showStreak:data.showStreak,naam:info.title,language:data.language
    });},1200);
    return()=>clearTimeout(timer);
  },[ready,data.todayKey,data.todayJap,data.malasToday,data.dailyGoal,data.malaSize,data.streak,data.showStreak,info.title,data.language]);
  const focusOpen=!!session&&data.meditateWithMala;
  // Any running meditation (with mala or timer only) is a no-disturbance time.
  const meditating=!!session;
  focusRef.current=meditating;
  useEffect(()=>{setQuietMode(meditating);},[meditating]);
  // After the session (and its completion screen) closes, show what was held back: the biggest celebration, then one notice.
  useEffect(()=>{
    if(meditating||meditationCompleted)return;
    const held=heldCelebrations.current;heldCelebrations.current=[];
    const toasts=heldToasts.current;heldToasts.current=[];
    if(held.length){
      const rank={day:3,streak:2,total:1} as const;
      const best=held.reduce((a,b)=>rank[b.kind]>rank[a.kind]||(rank[b.kind]===rank[a.kind]&&b.value>a.value)?b:a);
      setCelebrationKind(best.kind);setCelebration(best.value);
    }else if(toasts.length)showToast(toasts[toasts.length-1]);
  },[meditating,meditationCompleted]);
  useEffect(()=>{
    if(!focusOpen)return;
    void activateKeepAwakeAsync("meditation-focus").catch(()=>{});
    return()=>{void Promise.resolve().then(()=>deactivateKeepAwake("meditation-focus")).catch(()=>{});};
  },[focusOpen]);
  useEffect(()=>{
    if(!ready||!notifReady)return;
    (async()=>{
      try{
        if(!data.weeklySummary){await cancelWeeklySummary();return;}
        const at=nextWeeklySummary(new Date());
        const w=weekSummary(data.days,{key:data.todayKey,jap:data.todayJap,malas:data.malasToday,sec:data.chantSecToday},new Date());
        const title=L("इस सप्ताह की साधना 🙏","Your week of naam jap 🙏");
        const time=w.sec>=60?" · "+formatDuration(w.sec,data.language):"";
        const body=w.jap>0
          ?L(w.jap.toLocaleString("en-IN")+" जाप · "+w.malas+" माला · 7 में से "+w.active+" दिन"+time,w.jap.toLocaleString("en-IN")+" jap · "+w.malas+" malas · "+w.active+" of 7 days"+time)
          :L("कल नया सप्ताह शुरू होगा। एक माला से आरंभ करें।","A new week starts tomorrow. Begin with one mala.");
        await scheduleWeeklySummary(at,title,body);
      }catch{}
    })();
  },[ready,notifReady,data.weeklySummary,data.todayKey,Math.floor(data.todayJap/(data.malaSize||MALA)),data.language]);
  const prevStreak=useRef<number|null>(null);
  useEffect(()=>{
    const before=prevStreak.current;
    prevStreak.current=ready?data.streak:null;
    if(before===null||!ready||!data.showStreak||Date.now()<silentUntil.current)return;
    if(data.streak>before&&(STREAK_MILESTONES as readonly number[]).includes(data.streak)){
      if(data.vibration)void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
      celebrate("streak",data.streak);
    }
  },[data.streak,ready]);
  useEffect(()=>{
    if(!ready||!notifReady)return;
    (async()=>{
      try{
        if(data.streakReminder)await scheduleStreakReminder(nextStreakReminder(new Date(),data.todayJap),data.streak,data.language);
        else await cancelStreakReminder();
      }catch{}
    })();
  },[ready,notifReady,data.streakReminder,data.todayJap>0,data.todayKey,data.language,data.streak]);
  useEffect(()=>{setForegroundBellSound(data.meditationTone==="default");},[data.meditationTone]);
  useEffect(()=>{
    // App is open when meditation ends: ring the chosen tone in-app (looping until closed when "keep ringing" is on).
    // If it ended while the app was closed, the notification already rang: don't ring again on return.
    if(meditationCompleted&&!lateCompletion.current&&data.meditationTone!=="default"&&data.meditationTone!=="vibrate")playTone(data.meditationTone,data.alarmRepeat);
    if(!meditationCompleted)stopTone();
  },[meditationCompleted]);
  const selectTab=(nextTab:string)=>{
    if(!data.reduceMotion)LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setTab(nextTab);
  };
  const handleJapTap=()=>{
    if(!data.reduceMotion)Animated.sequence([
      Animated.spring(japScale,{toValue:0.94,speed:34,bounciness:7,useNativeDriver:true}),
      Animated.spring(japScale,{toValue:1,speed:24,bounciness:8,useNativeDriver:true})
    ]).start();
    if(!data.reduceMotion){beadPulse.setValue(0.72);
    Animated.sequence([
      Animated.spring(beadPulse,{toValue:1.42,speed:26,bounciness:9,useNativeDriver:true}),
      Animated.spring(beadPulse,{toValue:1,speed:24,bounciness:6,useNativeDriver:true})
    ]).start();}
    tap();
  };

  // Each install (and each fresh copy of local data) records jap under its own ledger writer; see core/ledger.ts.
  const [installId,setInstallId]=useState<string|null>(null);
  useEffect(()=>{
    if(!installId||data.ledgerWriter?.startsWith(installId+"."))return;
    setData(d=>d.ledgerWriter?.startsWith(installId+".")?d:{...d,ledgerWriter:writerFor(installId)});
  },[installId,data.ledgerWriter]);
  useEffect(()=>{(async()=>{
    setInstallId(await getInstallId());
    const loaded=await loadData(initialData(dayKey(new Date())));
    setData(loaded);setReady(true);await prepareNotifications().catch(()=>{});setNotifReady(true);
  })()},[]);
  useEffect(()=>{
    if(!ready||!notifReady)return;
    (async()=>{
      try{
        if(data.reminderEnabled)await scheduleDailyReminder(data.reminderHour,data.reminderMinute,data.language,naamInfo(data.naam,data.customNaam,"hi").title,naamInfo(data.naam,data.customNaam,"en").title);
        else await cancelDailyReminder();
      }catch{}
    })();
  },[ready,notifReady,data.reminderEnabled,data.reminderHour,data.reminderMinute,data.language,info.title]);
  useEffect(()=>{
    if(!auth){setAuthReady(true);return;}
    return onAuthStateChanged(auth,user=>{
      if(!user){
        deletingAccountRef.current=false;
        remoteDeletionRef.current=false;
        setAuthUser(null);
        setDataOwnerUid(null);
        setCloudBaselineUid(null);
        setAuthReady(true);
        return;
      }
      setAuthReady(false);
      void (async()=>{
        // If this Google account was deleted on another device, discard its
        // cached jap data before allowing the home screen to render.
        const deletedAt=await getAccountDeletionMarker(user.uid);
        if(deletedAt!==null){
          const createdAt=Date.parse(user.metadata.creationTime||"");
          // An old token from a deleted account must never recreate its cloud profile.
          if(!Number.isFinite(createdAt)||createdAt<=deletedAt){
            await clearData(user.uid);
            setData(initialData(dayKey(new Date())));
            await signOutFromGoogle();
            setDataOwnerUid(null);
            setCloudBaselineUid(null);
            Alert.alert(L("खाता पहले ही हटाया जा चुका है","Account already deleted"),L("यह Google खाता हटाया गया था। पुराना ऑफलाइन डेटा भी मिटा दिया गया है।","This Google account was deleted. The old offline data on this phone has also been erased."));
            return;
          }
          // The user explicitly created a fresh Firebase account after the old
          // account was deleted; begin with an empty local profile.
          await clearData(user.uid);
          await clearAccountDeletionMarker(user.uid);
          setData(initialData(dayKey(new Date())));
        }
        setAuthUser(user);
        setAuthReady(true);
      })().catch(()=>{
        // If the marker check is temporarily offline, the signed-in UID still
        // gates the cache. The realtime marker listener retries after reconnect.
        setAuthUser(user);
        setAuthReady(true);
      });
    });
  },[]);
  useEffect(()=>{
    if(!authUser||!authReady)return;
    return watchAccountDeletion(authUser.uid,deletedAt=>{
      const createdAt=Date.parse(authUser.metadata.creationTime||"");
      if(Number.isFinite(createdAt)&&createdAt>deletedAt){
        void clearAccountDeletionMarker(authUser.uid);
        return;
      }
      if(deletingAccountRef.current||remoteDeletionRef.current)return;
      remoteDeletionRef.current=true;
      void (async()=>{
        try{
          await clearData(authUser.uid);
          setData(initialData(dayKey(new Date())));
          setDataOwnerUid(null);
          setCloudBaselineUid(null);
          await signOutFromGoogle();
          Alert.alert(L("खाता हटाया गया","Account deleted"),L("यह Google खाता दूसरे डिवाइस से हटाया गया है। इस फ़ोन का ऑफलाइन जाप डेटा भी मिटा दिया गया।","This Google account was deleted from another device. The offline jap data on this phone has also been erased."));
        }catch{
          setSyncStatus("pending");
          setSyncNote(L("खाता हटाया गया है। इस फ़ोन का स्थानीय डेटा साफ करने के लिए पुनः खोलें।","The account has been deleted. Reopen the app to clear the local data on this phone."));
        }finally{remoteDeletionRef.current=false;}
      })();
    });
  },[authUser?.uid,authReady]);
  // First Google login claims the old unowned local history. Later logins load
  // only that UID's local copy, then merge it with the same UID's Firestore data.
  useEffect(()=>{
    if(!authUser)loadedUidRef.current=null;
    if(!ready||!authReady||!authUser)return;
    let cancelled=false;
    const uid=authUser.uid;
    const firstLoad=loadedUidRef.current!==uid;
    if(firstLoad){setDataOwnerUid(null);setCloudBaselineUid(null);}
    (async()=>{
      if(firstLoad){
        const local=await loadData(initialData(dayKey(new Date())),uid);
        if(cancelled)return;
        quietDataChange();
        setData(local);
        setDataOwnerUid(uid);
        loadedUidRef.current=uid;
      }
      if(!online){
        setSyncStatus("pending");
        setSyncNote(L("इंटरनेट मिलने पर आपका डेटा क्लाउड से मिलाया जाएगा।","Your data will be merged with the cloud when you are back online."));
        return;
      }
      setSyncStatus("syncing");
      try{
        const cloud=await loadCloudData(uid);
        if(cancelled)return;
        // Merge into the current state so taps made while the cloud copy was loading are kept.
        quietDataChange();
        if(cloud)setData(d=>mergeSadhanaData(d,cloud));
        // Marking the baseline lets the regular save effect write the merged copy to the cloud.
        setCloudBaselineUid(uid);
        setSyncStatus("synced");
        setSyncNote("");
      }catch{
        if(cancelled)return;
        setSyncStatus("pending");
        setSyncNote(L("क्लाउड सिंक लंबित है। Firebase project और Firestore Rules जाँचें, फिर Sync now दबाएँ।","Cloud sync is pending. Check the Firebase project and Firestore rules, then tap Sync now."));
      }
    })().catch(()=>{
      if(!cancelled){
        setSyncStatus("pending");
        setSyncNote(L("स्थानीय जाप सुरक्षित है। क्लाउड सिंक के लिए पुनः प्रयास करें।","Your jap is saved on this phone. Please try cloud sync again."));
      }
    });
    return()=>{cancelled=true;};
  },[ready,authReady,authUser?.uid,online,syncRetryKey]);
  // Save locally at once, and debounce cloud writes after the account's initial merge.
  useEffect(()=>{
    if(ready&&(!authUser||dataOwnerUid===authUser.uid))void saveData(data,authUser?.uid);
  },[data,ready,authUser?.uid,dataOwnerUid]);
  useEffect(()=>{
    if(!ready||!authUser||dataOwnerUid!==authUser.uid||cloudBaselineUid!==authUser.uid||!online)return;
    const uid=authUser.uid;
    const timer=setTimeout(async()=>{
      setSyncStatus("syncing");
      try{
        await syncCloudData(uid,authUser,data);
        setSyncStatus("synced");
        setSyncNote("");
      }catch{
        setSyncStatus("pending");
        setSyncNote(L("जाप इस फ़ोन में सुरक्षित है; इंटरनेट मिलने पर क्लाउड सिंक फिर होगा।","Your jap is saved on this phone; cloud sync will resume when you are online."));
      }
    },1600);
    return()=>clearTimeout(timer);
  },[data,ready,authUser?.uid,dataOwnerUid,cloudBaselineUid,online]);
  // Keep devices in step: whenever the app returns to the foreground, read the account's cloud copy and merge it in.
  const lastPullRef=useRef(0);
  const pullFromCloud=async(force=false)=>{
    if(!authUser||dataOwnerUid!==authUser.uid||cloudBaselineUid!==authUser.uid||!online)return;
    if(!force&&Date.now()-lastPullRef.current<30000)return;
    lastPullRef.current=Date.now();
    try{
      setSyncStatus("syncing");
      const cloud=await loadCloudData(authUser.uid);
      if(cloud){quietDataChange();setData(d=>mergeSadhanaData(d,cloud));}
      setSyncStatus("synced");
    }catch{setSyncStatus("pending");}
  };
  const pullRef=useRef(pullFromCloud);
  pullRef.current=pullFromCloud;
  useEffect(()=>{
    const sub=AppState.addEventListener("change",state=>{if(state==="active")void pullRef.current();});
    return()=>sub.remove();
  },[]);
  useEffect(()=>{
    const id=setInterval(()=>setNow(Date.now()),1000);
    const sub=AppState.addEventListener("change",()=>setNow(Date.now()));
    return()=>{clearInterval(id);sub.remove()};
  },[]);
  useEffect(()=>{
    if(!ready)return;
    const key=dayKey(new Date());
    if(key!==data.todayKey){
      setData(d=>{
        const old:DayRecord={date:d.todayKey,jap:d.todayJap,malas:d.malasToday,note:d.note,milestones:[],...(d.chantSecToday>0?{sec:Math.round(d.chantSecToday)}:{})};
        const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
        const streak=d.lastActive===dayKey(yesterday)?d.streak:0;
        // settle() re-derives today's count for the new day from the ledger (normally 0) and keeps the copy consistent.
        return settle({...d,todayKey:key,todayJap:0,malasToday:0,beadIndex:0,note:"",chantSecToday:0,streak,days:{...d.days,[d.todayKey]:old}});
      });
    }
  },[now,ready,data.todayKey]);

  const handleGoogleLogin=async()=>{
    setAuthError("");
    if(!firebaseConfigured){setAuthError(L("Firebase project details अभी जोड़े नहीं गए हैं। FIREBASE_SETUP.md के चरण पूरे करें।","Firebase project details have not been added yet. Complete the steps in FIREBASE_SETUP.md."));return;}
    setSignInBusy(true);
    try{await signInWithGoogle();}
    catch(error){setAuthError(googleAuthErrorMessage(error));}
    finally{setSignInBusy(false);}
  };
  const handleGoogleSignOut=async()=>{
    try{await saveData(data,authUser?.uid);await signOutFromGoogle();setSyncStatus("pending");}
    catch(error){Alert.alert(L("Sign out नहीं हुआ","Sign out failed"),error instanceof Error?error.message:L("कृपया पुनः प्रयास करें।","Please try again."));}
  };
  const handleDeleteAccount=()=>{
    if(!authUser)return;
    Alert.alert(
      L("खाता और डेटा स्थायी रूप से हटाएँ?","Permanently delete account and data?"),
      L("आपका Cloud Firestore जाप इतिहास, ध्यान सत्र, प्रोफ़ाइल और इस फ़ोन की इस Google खाते वाली कॉपी हट जाएगी। यह वापस नहीं किया जा सकेगा।","Your Cloud Firestore jap history, meditation sessions, profile and this phone's copy for this Google account will be deleted. This cannot be undone."),
      [
        {text:L("रद्द करें","Cancel"),style:"cancel"},
        {text:L("स्थायी रूप से हटाएँ","Delete permanently"),style:"destructive",onPress:()=>{void (async()=>{
          deletingAccountRef.current=true;
          try{
            // Fresh Google authentication happens before deleting any user data.
            await reauthenticateWithGoogle(authUser);
            await deleteCloudData(authUser.uid);
            await deleteSignedInUser(authUser);
            await clearData(authUser.uid);
            setData(initialData(dayKey(new Date())));
            setDataOwnerUid(null);
            Alert.alert(L("खाता हटा दिया गया","Account deleted"),L("आपका Google खाता, Cloud Data और इस फ़ोन की स्थानीय कॉपी हटा दी गई है।","Your Google account, cloud data and the local copy on this phone have been deleted."));
          }catch(error){
            deletingAccountRef.current=false;
            Alert.alert(L("खाता नहीं हटाया गया","Account was not deleted"),googleAuthErrorMessage(error));
          }
        })();}}
      ]
    );
  };
  const retryCloudSync=()=>setSyncRetryKey(value=>value+1);
  const minutesToday=useMemo(
    ()=>data.sessions.filter(x=>dayKey(new Date(x.start))===data.todayKey).reduce((sum,x)=>sum+x.minutes,0),
    [data.sessions,data.todayKey]
  );
  const stats=targetStats(data.totalJap,new Date(now),data.dailyGoal);
  const elapsed=session?(session.elapsedBefore+(session.pausedAt?0:now-session.start)):0;
  const remainingMs=session?Math.max(0,session.planned*60000-elapsed):0;
  useEffect(()=>{
    if(session&&!session.pausedAt&&remainingMs===0){
      // The real end time, even if the app was in the background when the timer ran out.
      const end=session.start+Math.max(0,session.planned*60000-session.elapsedBefore);
      lateCompletion.current=Date.now()-end>5000;
      const done:Session={id:String(end),start:session.startedAt??session.start,end,planned:session.planned,minutes:session.planned};
      setData(d=>({...d,sessions:[done,...d.sessions]}));
      if(data.vibration)Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSession(null);
      setMeditationCompleted(true);
    }
  },[remainingMs,session]);

  /** Jap added or undone on this phone also count in the running jap session; a tap resumes a paused one. */
  const withSession=(before:AppData,after:AppData,resumeAt?:number):AppData=>{
    const js=before.japSession;if(!js)return after;
    const delta=after.totalJap-before.totalJap;
    return {...after,japSession:countInJapSession(resumeAt?resumeJapSession(js,resumeAt):js,delta)};
  };
  const startJap=()=>{setData(d=>d.japSession?d:{...d,japSession:startJapSession(Date.now(),d.naam)});if(data.vibration)void Haptics.selectionAsync().catch(()=>{});};
  const toggleJapPause=()=>setData(d=>!d.japSession?d:{...d,japSession:d.japSession.pausedAt?resumeJapSession(d.japSession,Date.now()):pauseJapSession(d.japSession,Date.now())});
  const finishJap=()=>{
    const js=data.japSession;if(!js)return;
    const rec=finishJapSession(js,Date.now());
    setData(d=>({...d,japSession:null,japSessions:rec?[rec,...d.japSessions.filter(x=>x.id!==rec.id)].slice(0,300):d.japSessions}));
    if(rec)setJapSummary(rec);
    if(data.vibration)void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
  };
  const yesterdayKey=()=>{const p=new Date();p.setDate(p.getDate()-1);return dayKey(p);};
  const milestoneNote=(total:number)=>"🙏 "+en(total)+L(" कुल जाप पूर्ण — "," total jap completed — ")+dayKey(new Date());
  /** Log many jap at once (e.g. malas chanted on a physical mala), with a short Undo. */
  const lastMilestone=useRef(0);
  const IMPACT={light:Haptics.ImpactFeedbackStyle.Light,medium:Haptics.ImpactFeedbackStyle.Medium,strong:Haptics.ImpactFeedbackStyle.Heavy} as const;
  const addBulk=(count:number)=>{
    if(count<=0)return;
    const crossed=milestoneCrossings(data.totalJap,data.totalJap+count);
    setData(d=>withSession(d,addJap(d,count,yesterdayKey(),milestoneNote)));
    setAddOpen(false);
    if(data.vibration)void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(()=>{});
    if(data.malaTone!=="off"&&data.beadIndex+count>=malaSize)playTone(data.malaTone);
    const addedNaam=data.naam;
    showToast(L(en(count)+" जाप जोड़े गए 🙏","Added "+en(count)+" jap 🙏"),()=>setData(d=>withSession(d,removeJap(d,count,addedNaam,yesterdayKey()))));
    const freshBulk=freshMilestone(crossed,lastMilestone.current);
    if(freshBulk){lastMilestone.current=freshBulk;celebrate("total",freshBulk);}
  };
  const tap=()=>{
    const fresh=freshMilestone(milestoneCrossings(data.totalJap,data.totalJap+1),lastMilestone.current);
    if(fresh)lastMilestone.current=fresh;
    const crossed=fresh?[fresh]:[];
    const malaCompletes=data.beadIndex===(data.malaSize||108)-1;
    const tapAt=Date.now();
    setData(d=>{
      const next=withSession(d,addJap(d,1,yesterdayKey(),milestoneNote),tapAt);
      const t=addChantTime(d.lastTapAt,tapAt,d.chantSecToday);
      return {...next,chantSecToday:t.seconds,lastTapAt:t.lastTapAt};
    });
    if(data.vibration){
      if(crossed.length){
        // 1.3–1.5 sec celebration pattern for each 5,000-jap milestone.
        Vibration.vibrate([0,250,120,250,120,250,120,250],false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }else if(malaCompletes){
        // One continuous ~1.2 second Android vibration; no modal or extra haptic pulse.
        Vibration.vibrate(1200);
      }else if(data.hapticStrength!=="off"){
        void Haptics.impactAsync(IMPACT[data.hapticStrength]).catch(()=>{});
      }
    }
    if(malaCompletes&&data.malaTone!=="off")playTone(data.malaTone);
    else if(data.beadSound)playTone("bead_click");
    if(crossed.length)celebrate("total",crossed[crossed.length-1]);
  };
  const undo=()=>{
    if(!data.todayJap)return;
    setData(d=>withSession(d,removeJap(d,1,d.lastNaam||d.naam,yesterdayKey())));
    if(data.vibration)Haptics.selectionAsync();
  };
  const downloadMaharajGallery=async()=>{
    if(photoBusy)return;
    setPhotoBusy(true);
    try{
      const directory=(FileSystem.documentDirectory||"")+"maharaj-gallery/";
      const folder=await FileSystem.getInfoAsync(directory);
      if(!folder.exists)await FileSystem.makeDirectoryAsync(directory,{intermediates:true});
      let saved=0;
      for(const photo of premanandPhotos as {id:string;fileName:string;url:string}[]){
        const cached=data.maharajPhotoUris?.[photo.id];
        if(cached){
          const info=await FileSystem.getInfoAsync(cached);
          if(info.exists){saved++;continue;}
        }
        const destination=directory+photo.fileName;
        try{
          const result=await FileSystem.downloadAsync(photo.url,destination);
          if(result.status>=200&&result.status<300){
            setData(d=>({...d,maharajPhotoUris:{...(d.maharajPhotoUris||{}),[photo.id]:destination}}));
            saved++;
          }
        }catch{
          // Keep going; another image may still be available.
        }
      }
      Alert.alert(L("चित्र सेव हो गए 🙏","Photos saved 🙏"),saved+L(" चित्र फ़ोन में सेव हैं और अगली बार ऑफलाइन भी खुलेंगे।"," The photos are saved on your phone and will open offline next time."));
    }catch{
      Alert.alert(L("चित्र डाउनलोड नहीं हो पाए","Photos could not be downloaded"),L("पहली बार चित्र सेव करने के लिए इंटरनेट चालू करें। डाउनलोड होने के बाद चित्र ऑफलाइन उपलब्ध रहेंगे।","Turn on the internet to save the photos the first time. After that they are available offline."));
    }finally{setPhotoBusy(false);}
  };
  const shareVerse=async(text:string,source:string)=>{
    try{await Share.share({message:text+"\n\n— "+source+L("\nराम नाम साधना","\nRam Naam Sadhana")});}catch{}
  };
  const startMeditation=async()=>{
    const start=Date.now();
    setMeditationCompleted(false);
    setSession({start,planned:medChoice,pausedAt:null,elapsedBefore:0,startedAt:start});
    await scheduleBell(start+medChoice*60000,data.meditationTone,data.language);
  };
  const pauseMeditation=async()=>{
    if(!session)return;
    setSession({...session,pausedAt:Date.now(),elapsedBefore:elapsed});
    await cancelBell();
  };
  const resumeMeditation=async()=>{
    if(!session)return;
    const start=Date.now();
    setSession({...session,start,pausedAt:null});
    await scheduleBell(start+Math.max(0,session.planned*60000-session.elapsedBefore),data.meditationTone,data.language);
  };
  const confirmEndSession=()=>Alert.alert(L("ध्यान जारी है","Meditation in progress"),L("क्या आप यह सत्र अभी समाप्त करना चाहते हैं?","Do you want to end this session now?"),[
    {text:L("जारी रखें","Keep going"),style:"cancel"},
    {text:L("समाप्त करें","End session"),style:"destructive",onPress:()=>{void stopMeditation();}}
  ]);
  const stopMeditation=async()=>{
    if(!session)return;
    const end=Date.now(),mins=Math.floor(elapsed/60000);
    setData(d=>({...d,sessions:[{id:String(end),start:session.startedAt??session.start,end,planned:session.planned,minutes:mins},...d.sessions]}));
    await cancelBell();setSession(null);
  };
  const exportData=async()=>{
    if(!FileSystem.documentDirectory){Alert.alert(L("त्रुटि","Error"),L("Backup storage उपलब्ध नहीं है।","Backup storage is not available."));return;}
    const uri=FileSystem.documentDirectory+"ram-naam-jap-backup.json";
    await FileSystem.writeAsStringAsync(uri,JSON.stringify(data,null,2));
    await Sharing.shareAsync(uri);
  };
  const importData=async()=>{
    const r=await DocumentPicker.getDocumentAsync({type:"application/json",copyToCacheDirectory:true});
    if(r.canceled)return;
    try{
      const raw=await FileSystem.readAsStringAsync(r.assets[0].uri);
      const {data:imported,summary}=prepareImport(JSON.parse(raw),dayKey(new Date()));
      // Show what the file holds before merging it, since a merge keeps the larger numbers and cannot be undone.
      Alert.alert(
        L("बैकअप लाएँ?","Import this backup?"),
        L("कुल जाप: "+en(summary.totalJap)+"\nदिन: "+summary.days+"\nक्रम: "+summary.streak+" दिन","Total jap: "+en(summary.totalJap)+"\nDays: "+summary.days+"\nStreak: "+summary.streak+" days")
          +(summary.capped?L("\n\nकुछ असंभव संख्याएँ सीमित की गईं।","\n\nSome impossible numbers were capped."):"")
          +L("\n\nयह आपके वर्तमान जाप के साथ मिलाया जाएगा।","\n\nIt will be merged with your current jap."),
        [{text:L("रद्द करें","Cancel"),style:"cancel"},{text:L("लाएँ","Import"),onPress:()=>{quietDataChange();setData(current=>mergeSadhanaData(current,imported));}}]
      );
    }catch{Alert.alert(L("त्रुटि","Error"),L("यह backup file सही नहीं है।","This backup file is not valid."));}
  };
  const updateGoal=(delta:number)=>setData(d=>({...d,dailyGoal:clampGoal(d.dailyGoal+delta)}));
  const setGoal=(n:number)=>setData(d=>({...d,dailyGoal:clampGoal(n)}));
  const malaSize=data.malaSize||108;
  const achievementList=useMemo(()=>achievements({totalJap:data.totalJap,todayKey:data.todayKey,todayJap:data.todayJap,malaSize,streak:data.streak,days:data.days,milestoneHistory:data.milestoneHistory,japSessions:data.japSessions}),[data.totalJap,data.todayKey,data.todayJap,malaSize,data.streak,data.days,data.milestoneHistory,data.japSessions]);
  const earnedCount=achievementList.filter(a=>a.earned).length;
  const todayMalaValue=data.beadIndex===0&&data.todayJap>0?malaSize:data.beadIndex;
  const todayGoalPct=Math.min(100,data.todayJap/(data.dailyGoal*malaSize)*100);
  const clock=new Date(now);
  const days=Array.from({length:7},(_,i)=>{
    const dt=new Date();dt.setDate(dt.getDate()-6+i);const key=dayKey(dt),rec=data.days[key];
    return {key,jap:key===data.todayKey?data.todayJap:(rec?.jap||0),malas:key===data.todayKey?data.malasToday:(rec?.malas||0),note:key===data.todayKey?data.note:(rec?.note||"")};
  });
  const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
  const yesterdayJap=data.days[dayKey(yesterday)]?.jap||0;
  const this7=days.reduce((a,x)=>a+x.jap,0);
  const weekEnd=new Date(clock.getFullYear(),clock.getMonth(),clock.getDate(),23,59,59,999);
  const weekStart=new Date(weekEnd);weekStart.setDate(weekStart.getDate()-13);weekStart.setHours(0,0,0,0);
  const previousWeekEnd=new Date(weekEnd);previousWeekEnd.setDate(previousWeekEnd.getDate()-7);
  const previous7=Object.entries(data.days).filter(([key])=>{
    const d=new Date(key+"T12:00:00");return d>=weekStart&&d<=previousWeekEnd;
  }).reduce((a,[,v])=>a+v.jap,0);
  const pace=paceJapPerMin(data.todayJap,data.chantSecToday);
  const toGoalMin=minutesToGoal(data.dailyGoal*(data.malaSize||MALA)-data.todayJap,pace);
  const week=weekSummary(data.days,{key:data.todayKey,jap:data.todayJap,malas:data.malasToday,sec:data.chantSecToday},clock);
  const todayLive={key:data.todayKey,jap:data.todayJap,malas:data.malasToday};
  const month=monthSummary(data.days,todayLive,clock,data.dailyGoal*(data.malaSize||MALA));
  const months=monthTotals(data.days,todayLive,clock,6);
  const records=personalRecords(data.days,todayLive,data.streak);
  const fmtDay=(k:string)=>k?new Date(k+"T12:00:00").toLocaleDateString(data.language==="en"?"en-IN":"hi-IN",{day:"numeric",month:"short",year:"numeric"}):"—";
  const fmtMonth=(ym:string)=>ym?new Date(ym+"-15T12:00:00").toLocaleDateString(data.language==="en"?"en-IN":"hi-IN",{month:"long",year:"numeric"}):"—";
  const verses=dohas as {text:string;source:string;verseType?:string;meaning?:string;sourceUrl?:string;sourceEn?:string;verseTypeEn?:string;meaningEn?:string}[];
  const teachings=premanandTeachings as {text:string;label:string;topic:string;source:string;sourceUrl:string;textEn?:string;labelEn?:string;topicEn?:string}[];
  const gallery=premanandPhotos as {id:string;title:string;caption:string;fileName:string;url:string;credit:string;license:string;page:string}[];
  const doha=verses[data.dohaIndex%verses.length];
  const timerText=String(Math.floor(remainingMs/60000)).padStart(2,"0")+":"+String(Math.floor(remainingMs/1000)%60).padStart(2,"0");

  const Card=({children,style}: {children:React.ReactNode;style?:any})=>
    <View style={[s.card,{backgroundColor:c.surface,borderColor:c.line},style]}>{children}</View>;
  const SectionTitle=({title,sub}: {title:string;sub?:string})=>
    <View style={{marginBottom:14}}>
      <Text style={[s.sectionTitle,{color:c.ink}]}>{title}</Text>
      {!!sub&&<Text style={[s.sectionSub,{color:c.muted}]}>{sub}</Text>}
    </View>;
  const Button=({label,onPress,small=false,quiet=false}: {label:string;onPress:()=>void;small?:boolean;quiet?:boolean})=>
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({pressed})=>[s.button,small&&s.buttonSmall,quiet&&{backgroundColor:c.soft},pressed&&s.pressed]}>
      <Text style={[s.buttonText,{color:quiet?c.ink:"#201B42"},small&&{fontSize:13}]}>{label}</Text>
    </Pressable>;
  const meditationToneOptions:MeditationTone[]=[...TONES.map(x=>x.id),"default","vibrate"];
  const malaToneOptions:MalaTone[]=["off",...TONES.map(x=>x.id)];
  /** Tapping a tone selects it and plays a short preview. */
  const TonePicker=<T extends MeditationTone|MalaTone,>({value,options,onPick,onDark=false}:{value:T;options:T[];onPick:(t:T)=>void;onDark?:boolean})=>
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:8,justifyContent:onDark?"center":"flex-start",marginBottom:6}}>
      {options.map(o=>{
        const selected=value===o;
        return <Pressable key={o} accessibilityRole="radio" accessibilityState={{selected}} accessibilityLabel={toneLabel(o,data.language)} accessibilityHint={isToneId(o)?L("चुनने पर ध्वनि सुनाई देगी","Plays a preview"):undefined}
          onPress={()=>{onPick(o);if(isToneId(o))previewTone(o);else stopTone();}}
          style={({pressed})=>({opacity:pressed?0.8:1,transform:[{scale:pressed?0.97:1}],paddingVertical:9,paddingHorizontal:13,borderRadius:999,borderWidth:1,
            borderColor:selected?(onDark?"#F6C879":c.gold):(onDark?"rgba(255,248,237,0.3)":c.line),
            backgroundColor:selected?(onDark?"rgba(246,200,121,0.22)":c.soft):"transparent"})}>
          <Text style={{color:onDark?"#FFF8ED":c.ink,fontWeight:selected?"700":"500",fontSize:13}}>{(isToneId(o)?"♪  ":"")+toneLabel(o,data.language)}</Text>
        </Pressable>;
      })}
    </View>;
  /** Visual on/off switch used at the end of setting rows (the whole row is the tap target). */
  const Toggle=({on}:{on:boolean})=>
    <View importantForAccessibility="no-hide-descendants" style={{width:44,height:26,borderRadius:13,padding:3,backgroundColor:on?c.gold:(dark?"#3A4560":"#D9D2C7"),justifyContent:"center"}}>
      <View style={{width:20,height:20,borderRadius:10,backgroundColor:"#FFFFFF",alignSelf:on?"flex-end":"flex-start",shadowColor:"#000",shadowOpacity:0.2,shadowRadius:2,shadowOffset:{width:0,height:1},elevation:2}}/>
    </View>;
  /** The tappable mala, shared by the home card and the meditation focus view. */
  const renderMala=()=>(
          <View style={s.malaWrap}>
            <Animated.View style={[s.malaBeadOrbit,{transform:[{scale:malaPulse}]}]}>
              {Array.from({length:malaSize},(_,i)=>{
                const angle=(-80+i*(340/malaSize))*Math.PI/180;
                const r=107,x=125+Math.cos(angle)*r,y=125+Math.sin(angle)*r;
                const active=i<todayMalaValue;
                const lastBead=active&&i===todayMalaValue-1;
                const wood=["#815033","#99633D","#70452E","#A06B43"][i%4];
                const size=active?7:5.8;
                return <Animated.View key={i} style={[s.malaBead,{
                  left:x-size/2,top:y-size/2,backgroundColor:active?wood:"rgba(141,99,63,0.30)",
                  borderColor:active?"rgba(52,31,20,0.88)":"rgba(197,158,111,0.32)",
                  width:size,height:size,opacity:active?1:0.72,
                  transform:[{scale:lastBead?beadPulse:1}]
                }]}><View style={[s.malaBeadGloss,{opacity:active?0.82:0.28}]}/></Animated.View>;
              })}
              <View style={s.malaGuruBead}><View style={s.malaGuruBeadHighlight}/></View>
            </Animated.View>
            <Animated.View style={{transform:[{scale:japScale}]}}>
              <Pressable accessibilityRole="button" accessibilityLabel={L(`${info.title} जप जोड़ें। आज की माला में ${todayMalaValue} में से ${malaSize} नाम। आज कुल ${data.todayJap} जाप।`,`Add ${info.title} jap. ${todayMalaValue} of ${malaSize} in today's mala. ${data.todayJap} jap today.`)} accessibilityHint={L("एक जाप जोड़ने के लिए टैप करें।","Tap to add one jap.")} onPress={handleJapTap} onLongPress={()=>{setAddDraft("");setAddOpen(true);}} delayLongPress={600} style={[s.malaTap,{backgroundColor:th.disc,borderColor:th.discBorder}]}>
                                <Text style={[s.malaRam,{color:th.center,fontSize:centerFontSize(info.center),lineHeight:Math.round(centerFontSize(info.center)*1.3),textAlign:"center"}]}>{info.center}</Text>
                <Text style={[s.malaNumber,{color:th.ink}]}>{todayMalaValue}<Text style={[s.malaDenom,{color:th.soft}]}> / {malaSize}</Text></Text>
                <Text style={[s.malaTapHint,{color:th.soft}]}>{L("जप के लिए दबाएँ","Tap to chant")}</Text>
              </Pressable>
            </Animated.View>
          </View>
  );
  /** Jap session: start, live time and count, pause/resume, finish. */
  const renderJapSessionBar=()=>{
    const js=data.japSession;
    if(!js)return <Pressable accessibilityRole="button" accessibilityLabel={L("जाप सत्र शुरू करें","Start a jap session")} accessibilityHint={L("इस बैठक का समय और जाप गिनें","Time and count this sitting")} onPress={startJap} style={({pressed})=>[s.sessionStart,{borderColor:th.line},pressed&&s.pressed]}>
      <Ionicons name="stopwatch-outline" size={17} color={th.ink}/><Text style={[s.sessionStartText,{color:th.ink}]}>{L("जाप सत्र शुरू करें","Start jap session")}</Text>
    </Pressable>;
    const sec=Math.floor(japSessionElapsedMs(js,now)/1000);
    const clock=Math.floor(sec/3600)>0?Math.floor(sec/3600)+":"+String(Math.floor(sec/60)%60).padStart(2,"0")+":"+String(sec%60).padStart(2,"0"):String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0");
    const paused=!!js.pausedAt;
    return <View accessibilityLiveRegion="none" style={[s.sessionBar,{borderColor:th.line}]}>
      <View style={[s.sessionDot,{backgroundColor:paused?th.soft:"#2EAD6B"}]}/>
      <View style={{flex:1}}>
        <Text style={[s.sessionClock,{color:th.ink}]} accessibilityLabel={L("सत्र का समय ","Session time ")+clock}>{clock}</Text>
        <Text style={[s.sessionSub,{color:th.soft}]}>{paused?L("रुका हुआ · जप करने पर फिर चलेगा","Paused · chanting resumes it"):en(js.jap)+L(" जाप इस सत्र में"," jap this session")}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={paused?L("सत्र फिर शुरू करें","Resume session"):L("सत्र रोकें","Pause session")} onPress={toggleJapPause} hitSlop={8} style={({pressed})=>[s.sessionBtn,{borderColor:th.line},pressed&&s.pressed]}><Ionicons name={paused?"play":"pause"} size={18} color={th.ink}/></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={L("सत्र पूरा करें","Finish session")} onPress={finishJap} hitSlop={8} style={({pressed})=>[s.sessionBtn,{borderColor:th.line},pressed&&s.pressed]}><Ionicons name="stop" size={18} color={th.ink}/></Pressable>
    </View>;
  };
  const locale=data.language==="hi"?"hi-IN":"en-IN";
  const keyToDate=(k:string)=>new Date(Number(k.slice(0,4)),Number(k.slice(5,7))-1,Number(k.slice(8,10)||"1"));
  const achievementTitle=(a:Achievement)=>a.group==="total"?L(en(a.target)+" कुल जाप",en(a.target)+" total jap")
    :a.group==="day"?L(badgeLabel(a.target)+" जाप एक दिन में",badgeLabel(a.target)+" jap in a day")
    :a.group==="malas"?L(a.target+" माला एक दिन में",a.target+" malas in a day")
    :a.group==="streak"?L(a.target+" दिन का क्रम",a.target+"-day streak")
    :a.target===1?L("पहला जाप सत्र","First jap session"):L(a.target+" जाप सत्र",a.target+" jap sessions");
  const ACH_ICON={total:"infinite",day:"trophy",malas:"flower",streak:"flame",session:"stopwatch"} as const;
  const ACH_GROUPS:[Achievement["group"],string][]=[["total",L("कुल जाप","Total jap")],["day",L("बड़े दिन","Big days")],["malas",L("एक दिन में माला","Malas in a day")],["streak",L("निरंतरता","Streaks")],["session",L("जाप सत्र","Jap sessions")]];
  const ModalHeader=({title,onClose}:{title:string;onClose:()=>void})=>
    <View style={[s.modalHeader,{borderColor:c.line}]}>
      <Text accessibilityRole="header" style={[s.sectionTitle,{color:c.ink,flex:1}]}>{title}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={L("बंद करें","Close")} onPress={onClose} hitSlop={10} style={({pressed})=>[s.sessionBtn,{borderColor:c.line},pressed&&s.pressed]}><Ionicons name="close" size={20} color={c.ink}/></Pressable>
    </View>;
  const renderHistoryModal=()=>{
    if(!historyOpen)return null;
    const months=historyMonths(data.days,{date:data.todayKey,jap:data.todayJap,malas:data.malasToday,sec:Math.round(data.chantSecToday),note:data.note},data.japSessions);
    return <Modal visible animationType="slide" onRequestClose={()=>setHistoryOpen(false)}>
      <SafeAreaView edges={["top","bottom"]} style={{flex:1,backgroundColor:c.bg}}>
        <ModalHeader title={L("साधना इतिहास","Sadhana history")} onClose={()=>setHistoryOpen(false)}/>
        <ScrollView contentContainerStyle={{padding:16,paddingBottom:40}}>
          {months.length===0&&<Text style={[s.helperText,{color:c.muted,textAlign:"center",marginTop:40}]}>{L("जाप करने पर यहाँ हर दिन का हिसाब दिखेगा।","Each day's jap will appear here once you start chanting.")}</Text>}
          {months.slice(0,historyMonthsShown).map(m=><Card key={m.key}>
            <View style={[s.sectionRow,{marginBottom:6}]}>
              <Text style={[s.sectionTitle,{color:c.ink,fontSize:18}]}>{keyToDate(m.key+"-01").toLocaleDateString(locale,{month:"long",year:"numeric"})}</Text>
              <Text style={{color:c.muted,fontSize:12,fontWeight:"700"}}>{en(m.jap)+L(" जाप · "," jap · ")+m.activeDays+L(" दिन"," days")}</Text>
            </View>
            {m.days.map(d=><View key={d.date} accessible accessibilityLabel={keyToDate(d.date).toLocaleDateString(locale,{weekday:"long",day:"numeric",month:"long"})+": "+en(d.jap)+L(" जाप"," jap")+(d.note?". "+d.note:"")} style={[s.sessionRow,{borderColor:c.line}]}>
              <View style={{width:54}}><Text style={{color:c.ink,fontSize:18,fontWeight:"700"}}>{Number(d.date.slice(8,10))}</Text><Text style={{color:c.muted,fontSize:11,fontWeight:"600"}}>{keyToDate(d.date).toLocaleDateString(locale,{weekday:"short"})}{d.date===data.todayKey?L(" · आज"," · today"):""}</Text></View>
              <View style={{flex:1}}>
                <Text style={{color:c.ink,fontSize:15,fontWeight:"700"}}>{en(d.jap)} {L("जाप","jap")}{d.malas>0?<Text style={{color:c.muted,fontWeight:"600"}}>{"  ·  "+en(d.malas)+L(" माला"," malas")}</Text>:null}</Text>
                <Text numberOfLines={1} style={{color:c.muted,fontSize:12,marginTop:2}}>{[d.sec>=60?formatDuration(d.sec,data.language):"",d.sessions>0?d.sessions+L(" सत्र"," sessions"):"",d.note?"✎ "+d.note:""].filter(Boolean).join("  ·  ")||" "}</Text>
              </View>
              {d.jap>=data.dailyGoal*malaSize&&<Ionicons name="checkmark-circle" size={20} color={c.gold} accessibilityLabel={L("लक्ष्य पूर्ण","Goal met")}/>}
            </View>)}
          </Card>)}
          {months.length>historyMonthsShown&&<Pressable accessibilityRole="button" onPress={()=>setHistoryMonthsShown(n=>n+6)} style={({pressed})=>[s.sessionStart,{borderColor:c.line},pressed&&s.pressed]}><Text style={[s.sessionStartText,{color:c.ink}]}>{L("पहले के महीने देखें","Show earlier months")}</Text></Pressable>}
        </ScrollView>
      </SafeAreaView>
    </Modal>;
  };
  const renderAchievementsModal=()=>{
    if(!achievementsOpen)return null;
    return <Modal visible animationType="slide" onRequestClose={()=>setAchievementsOpen(false)}>
      <SafeAreaView edges={["top","bottom"]} style={{flex:1,backgroundColor:c.bg}}>
        <ModalHeader title={L("उपलब्धियाँ","Achievements")} onClose={()=>setAchievementsOpen(false)}/>
        <ScrollView contentContainerStyle={{padding:16,paddingBottom:40}}>
          <Text style={[s.helperText,{color:c.muted,marginBottom:12}]}>{earnedCount+" / "+achievementList.length+L(" प्राप्त — हर पड़ाव प्रभु-स्मरण का उत्सव है।"," earned — every step is a celebration of remembrance.")}</Text>
          {ACH_GROUPS.map(([g,title])=><Card key={g}><SectionTitle title={title}/>
            {achievementList.filter(a=>a.group===g).map(a=><View key={a.id} accessible accessibilityLabel={achievementTitle(a)+": "+(a.earned?L("प्राप्त","earned"):en(a.value)+" / "+en(a.target))} style={[s.sessionRow,{borderColor:c.line,opacity:a.earned?1:0.78}]}>
              <View style={[s.achIcon,{backgroundColor:a.earned?c.gold:c.surface2}]}><Ionicons name={ACH_ICON[a.group]} size={18} color={a.earned?"#201B42":c.muted}/></View>
              <View style={{flex:1}}>
                <Text style={{color:c.ink,fontSize:15,fontWeight:"700"}}>{achievementTitle(a)}</Text>
                {a.earned?<Text style={{color:c.muted,fontSize:12,marginTop:2}}>{a.date?L("प्राप्त: ","Earned ")+keyToDate(a.date).toLocaleDateString(locale,{day:"numeric",month:"short",year:"numeric"}):L("प्राप्त","Earned")}</Text>
                  :<View style={{marginTop:6}}><View style={[s.achTrack,{backgroundColor:c.line}]}><View style={[s.achFill,{backgroundColor:c.gold,width:`${Math.max(2,Math.round(a.value/a.target*100))}%`}]}/></View><Text style={{color:c.muted,fontSize:11,marginTop:3}}>{en(a.value)+" / "+en(a.target)}</Text></View>}
              </View>
            </View>)}
          </Card>)}
        </ScrollView>
      </SafeAreaView>
    </Modal>;
  };
  const Chip=({label,active,onPress}: {label:string;active?:boolean;onPress:()=>void})=>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:!!active}} onPress={onPress} style={({pressed})=>[s.chip,{backgroundColor:active?c.ink:c.surface2,borderColor:active?c.ink:c.line},pressed&&s.pressed]}>
      <Text style={{color:active?"#FFF8ED":c.ink,fontSize:13,fontWeight:"700"}}>{label}</Text>
    </Pressable>;
  /** Progress ring: 36 dots on a thin track. Everything is centred on one box with no border, so dots and track line up on every phone. */
  const RING=140,RING_R=60,DOT=7;
  const ActivityRing=({label,value,goal,color,unit}:{label:string;value:number;goal:number;color:string;unit:string})=>{
    const progress=Math.min(1,value/Math.max(1,goal));
    const lit=Math.round(progress*36);
    return <View accessible accessibilityLabel={label+": "+Math.round(progress*100)+"%, "+en(value)+" "+unit} style={{width:RING,height:RING,alignItems:"center",justifyContent:"center"}}>
      <View style={{position:"absolute",left:RING/2-RING_R,top:RING/2-RING_R,width:RING_R*2,height:RING_R*2,borderRadius:RING_R,borderWidth:1.5,borderColor:c.line}}/>
      {Array.from({length:36},(_,i)=>{
        const angle=(i/36)*Math.PI*2-Math.PI/2,x=RING/2+Math.cos(angle)*RING_R,y=RING/2+Math.sin(angle)*RING_R;
        return <View key={i} style={{position:"absolute",left:x-DOT/2,top:y-DOT/2,width:DOT,height:DOT,borderRadius:DOT/2,backgroundColor:i<lit?color:c.line}}/>;
      })}
      <View style={{width:RING_R*2-26,alignItems:"center"}}>
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1} style={[s.activityPct,{color:c.ink}]}>{Math.min(100,Math.round(progress*100))}%</Text>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[s.activityLabel,{color:c.muted}]}>{label}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={[s.activityValue,{color:c.ink}]}>{en(value)} {unit}</Text>
      </View>
    </View>;
  };
  const navItems=[
    {key:"साधना",icon:"flower",symbol:"राम",label:L("साधना","Jap")},
        {key:"ध्यान",icon:"moon",symbol:"☾",label:L("ध्यान","Meditate")},
    {key:"वाणी",icon:"book",symbol:"❖",label:L("वाणी","Wisdom")},
    {key:"प्रगति",icon:"stats-chart",symbol:"◉",label:L("प्रगति","Progress")},
    {key:"अधिक",icon:"person-circle",symbol:"⋯",label:L("अधिक","More")}
  ];

  if(!ready||!fontsLoaded||!authReady||(authUser&&dataOwnerUid!==authUser.uid))return <View style={{flex:1,justifyContent:"center",alignItems:"center",backgroundColor:night.bg}}><Text style={{color:"#FFF8ED"}}>{L("राम नाम साधना तैयार हो रही है…","Preparing Ram Naam Sadhana…")}</Text></View>;

  if(!authUser){
    return <SafeAreaView edges={["top","bottom"]} style={{flex:1,backgroundColor:night.bg}}>
      <StatusBar style="light"/>
      <LinearGradient colors={["#10172C","#24214D","#69412F"]} style={s.authGate}>
        <View style={s.authBrandMark}><Text style={s.authBrandRam}>राम</Text></View>
        <Text style={s.authTitle}>{L("राम नाम साधना","Ram Naam Sadhana")}</Text>
        <Text style={s.authSubtitle}>YOUR PERSONAL SADHANA JOURNEY</Text>
        <View style={s.authCard}>
          <Text style={s.authWelcome}>{L("अपनी साधना सुरक्षित रखें","Keep your sadhana safe")}</Text>
          <Text style={s.authCopy}>{L("अपने Google खाते से जुड़ें। आपका जाप इतिहास, माला, ध्यान और प्रगति आपके निजी खाते में बैकअप होंगे।","Connect your Google account. Your jap history, malas, meditation and progress will be backed up to your private account.")}</Text>
          {firebaseConfigured?
            <Pressable accessibilityRole="button" accessibilityLabel="Continue with Google" accessibilityState={{disabled:signInBusy,busy:signInBusy}} disabled={signInBusy} onPress={handleGoogleLogin} style={[s.googleSignInButton,signInBusy&&{opacity:0.65}]}>
              <View style={s.googleG}><Text style={{fontSize:20,fontWeight:"900",color:"#4285F4"}}>G</Text></View>
              <Text style={s.googleSignInText}>{signInBusy?L("जुड़ रहे हैं…","Connecting…"):"Continue with Google"}</Text>
            </Pressable>
            :
            <View style={s.authSetupNotice}>
              <Text style={s.authSetupTitle}>{L("Firebase setup बाकी है","Firebase setup is pending")}</Text>
              <Text style={s.authCopy}>{L("Firebase Console से प्रोजेक्ट बनाकर build variables जोड़ें। चरण FIREBASE_SETUP.md में हैं।","Create a project in the Firebase Console and add the build variables. The steps are in FIREBASE_SETUP.md.")}</Text>
            </View>
          }
          {!!authError&&<Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={s.authError}>{authError}</Text>}
          <Text style={s.authFootnote}>{L("आपके पुराने इस-फ़ोन वाले जाप पहले Google खाते में सुरक्षित रूप से migrate होंगे।","The jap already saved on this phone will first be moved safely into your Google account.")}</Text>
        </View>
        <Text style={s.authFooter}>{L("श्री रामाय नमः  •  जय श्री राम","Shri Ramaya Namah  •  Jai Shri Ram")}</Text>
      </LinearGradient>
    </SafeAreaView>;
  }

  return <SafeAreaView edges={["top","bottom"]} style={{flex:1,backgroundColor:c.bg}}>
    <StatusBar style={dark?"light":"dark"}/>
    {aod&&<AlwaysOnJap bead={data.beadIndex} malaSize={malaSize} todayJap={data.todayJap} malasToday={data.malasToday} goalJap={data.dailyGoal*malaSize} vibration={data.vibration} hapticStyle={data.hapticStrength==="off"?"light":data.hapticStrength} naamLabel={info.center} language={data.language} onTap={tap} onClose={()=>setAod(false)}/>}
    <Animated.ScrollView style={{flex:1,opacity:screenMotion,transform:[{translateY:screenMotion.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:18,paddingTop:10,paddingBottom:24}}>
      <View style={s.topbar}>
        <Pressable accessibilityRole="button" accessibilityLabel={L("नाम चुनें। अभी ","Choose a name. Currently ")+info.title+L(" चुना है"," selected")} accessibilityHint={L("दूसरा नाम या मंत्र चुनने के लिए खोलें","Open to choose another name or mantra")} onPress={()=>{setCustomDraft(data.customNaam);setNaamOpen(true);}} style={{flex:1,flexDirection:"row",alignItems:"center",gap:11}}>
          <View style={s.brandMark}><LottieView source={require("./assets/animations/ram-aura.json")} autoPlay={!data.reduceMotion} loop={!data.reduceMotion} style={s.brandLottie}/><Text style={[s.brandRam,{fontSize:info.mark.length>3?12:16}]} numberOfLines={1} adjustsFontSizeToFit>{info.mark}</Text></View>
          <View style={{flex:1}}>
            <View style={{flexDirection:"row",alignItems:"center",gap:6}}><Text numberOfLines={1} style={[s.brandTitle,{color:c.ink,flexShrink:1}]}>{info.title} {L("साधना","Sadhana")}</Text><Ionicons name="chevron-down" size={16} color={c.gold}/></View>
            <Text style={[s.brandSubtitle,{color:c.muted}]}>{L("नाम बदलने के लिए दबाएँ","Tap to change the name")}</Text>
          </View>
        </Pressable>
        {!!authUser&&<Pressable accessibilityRole="button" accessibilityLabel={syncStatus==="synced"?L("Google खाते से सिंक है","Synced with Google account"):syncStatus==="syncing"?L("सिंक हो रहा है","Syncing"):L("सिंक लंबित, फिर से कोशिश करें","Sync pending, tap to retry")} hitSlop={6} onPress={()=>{if(syncStatus==="pending")retryCloudSync();else void pullFromCloud(true);}} style={({pressed})=>[s.streakPill,{backgroundColor:c.surface,borderColor:c.line,paddingHorizontal:10},pressed&&s.pressed]}>
          <Ionicons name={syncStatus==="synced"?"cloud-done-outline":syncStatus==="syncing"?"cloud-upload-outline":"cloud-offline-outline"} size={18} color={syncStatus==="synced"?"#2E8B57":syncStatus==="syncing"?c.gold:"#C0563A"}/>
        </Pressable>}
        {data.showStreak&&<View style={[s.streakPill,{backgroundColor:c.surface,borderColor:c.line}]}>
          <Ionicons name="flame" size={16} color="#E8742A"/><Text accessibilityLabel={L(data.streak+" दिन का क्रम",data.streak+" day streak")} style={{color:c.ink,fontWeight:"800"}}>{data.streak}</Text>
        </View>}
      </View>

      {tab==="साधना"&&<>
        <View style={s.welcomeRow}>
          <View>
            <Text style={[s.greeting,{color:c.muted}]}>{greeting(clock,data.language)}</Text>
            <Text style={[s.dateLine,{color:c.ink}]}>{hindiDate(clock,data.language)}</Text>
          </View>
          <Text style={[s.mantraTag,{color:c.gold}]}>{info.tag}</Text>
        </View>

        <LinearGradient colors={dark?th.heroDark:th.hero} start={{x:0,y:0}} end={{x:1,y:1}} style={[s.hero,{marginBottom:18}]}>
          <View style={s.heroGlowOne}/><View style={s.heroGlowTwo}/>
          <View style={s.heroTop}>
            <View>
                            <Text style={[s.heroHeading,{color:th.ink}]}>{L("नाम में ही शांति है","Peace lives in the Name")}</Text>
            </View>
                      </View>

          {renderMala()}

          {renderJapSessionBar()}

          <View style={[s.heroBottom,{borderColor:th.line}]}>
            <View><Text style={[s.heroMetric,{color:th.ink}]}>{en(data.malasToday)} {L("माला","malas")}</Text><Text style={[s.heroMetricSub,{color:th.soft}]}>{L("आज पूर्ण","done today")}</Text></View>
            <View style={[s.heroDivider,{backgroundColor:th.line}]}/>
            <View><Text style={[s.heroMetric,{color:th.ink}]}>{en(data.todayJap)}</Text><Text style={[s.heroMetricSub,{color:th.soft}]}>{L("आज के जाप","jap today")}</Text></View>
            <View style={[s.heroDivider,{backgroundColor:th.line}]}/>
            <View><Text style={[s.heroMetric,{color:th.ink}]}>{en(data.totalJap)}</Text><Text style={[s.heroMetricSub,{color:th.soft}]}>{L("कुल जाप","Total jap")}</Text></View>
          </View>
          <View style={s.heroActions}>
<Pressable accessibilityRole="button" accessibilityLabel={L("माला जोड़ें","Add malas")} accessibilityHint={L("हाथ की माला से किया जप एक साथ जोड़ें","Log jap done on a physical mala")} onPress={()=>{setAddDraft("");setAddOpen(true);}} style={({pressed})=>[s.heroAction2,{borderColor:th.line},pressed&&s.pressed]}><Ionicons name="add-circle-outline" size={20} color={th.ink}/><Text numberOfLines={1} style={[s.heroAction2Text,{color:th.ink}]}>{L("माला जोड़ें","Add malas")}</Text></Pressable>
<Pressable accessibilityRole="button" accessibilityLabel={L("पिछला जाप वापस लें","Undo last jap")} onPress={undo} style={({pressed})=>[s.heroAction2,{borderColor:th.line},pressed&&s.pressed]}><Ionicons name="arrow-undo-outline" size={20} color={th.ink}/><Text numberOfLines={1} style={[s.heroAction2Text,{color:th.ink}]}>{L("वापस","Undo")}</Text></Pressable>
<Pressable accessibilityRole="button" accessibilityLabel={L("स्क्रीन बंद जैसा जप मोड खोलें","Open screen-off jap mode")} accessibilityHint={L("स्क्रीन लगभग काली दिखेगी, फिर भी टैप या वॉल्यूम बटन से जाप गिना जाएगा","The screen looks almost black, but taps and volume buttons still count jap")} onPress={()=>setAod(true)} style={({pressed})=>[s.heroAction2,{borderColor:th.line},pressed&&s.pressed]}><Ionicons name="phone-portrait-outline" size={20} color={th.ink}/><Text numberOfLines={1} style={[s.heroAction2Text,{color:th.ink}]}>{L("स्क्रीन बंद","Screen off")}</Text></Pressable>
</View>
{data.distractionFree&&<Pressable accessibilityRole="button" onPress={()=>setData(d=>({...d,distractionFree:false}))} style={s.undoLink}><Text style={s.undoText}>{t(data.language,"focusOff")}</Text></Pressable>}
        </LinearGradient>

        {!data.distractionFree&&<>
          <Card>
            <View style={[s.sectionRow,{marginBottom:12}]}>
              <View><Text style={[s.sectionTitle,{color:c.ink}]}>{L("आज का संकल्प","Today's goal")}</Text><Text style={[s.sectionSub,{color:c.muted}]}>{L("हर श्वास के साथ एक स्मरण","One remembrance with every breath")}</Text></View>
              <Text style={[s.percentLabel,{color:c.gold}]}>{Math.round(todayGoalPct)}%</Text>
            </View>
            <View style={s.goalTop}>
              <View><Text style={[s.goalValue,{color:c.ink}]}>{en(data.todayJap)} <Text style={[s.goalOf,{color:c.muted}]}>/ {en(data.dailyGoal*malaSize)}</Text></Text><Text style={[s.muted,{color:c.muted}]}>{L("जाप","jap")} • {en(data.dailyGoal)} {L("माला का दैनिक लक्ष्य","malas daily goal")}</Text></View>
              <Pressable accessibilityRole="button" accessibilityLabel={L("दैनिक लक्ष्य बदलें","Change daily goal")} accessibilityState={{expanded:goalEdit}} hitSlop={8} onPress={()=>setGoalEdit(v=>!v)} style={({pressed})=>[s.goalIcon,{backgroundColor:goalEdit?c.gold:c.soft},pressed&&s.pressed]}><Ionicons name={goalEdit?"checkmark":"create-outline"} size={20} color={goalEdit?"#201B42":c.ink}/></Pressable>
            </View>
            <View style={[s.progressTrack,{backgroundColor:c.soft}]}><LinearGradient colors={["#E99A4E","#F6CF83"]} style={[s.progressFill,{width:(Math.max(todayGoalPct>0?2:0,todayGoalPct)+"%") as `${number}%`}]}/></View>
<Text style={{color:c.muted,fontSize:13,marginTop:10,fontWeight:"600"}}>{malasRemaining(data.todayJap,data.dailyGoal,malaSize)>0&&toGoalMin?L("आपकी गति से लगभग "+formatDuration(toGoalMin*60,"hi")+" में लक्ष्य  ·  ","About "+formatDuration(toGoalMin*60,"en")+" to your goal at your pace  ·  "):""}{malasRemaining(data.todayJap,data.dailyGoal,malaSize)>0?L("लक्ष्य में ","Goal: ")+en(malasRemaining(data.todayJap,data.dailyGoal,malaSize))+L(" माला शेष"," malas left"):L("🎉 आज का लक्ष्य पूर्ण — बहुत सुंदर 🙏","🎉 Today's goal complete — beautiful 🙏")}</Text>
{goalEdit&&<>
<Text style={[s.settingLabel,{color:c.ink,marginTop:14}]}>{L("रोज़ का लक्ष्य (माला)","Daily goal (malas)")}</Text>
<View style={s.chipsRow}>{GOAL_PRESETS.map(n=><Chip key={n} label={String(n)} active={data.dailyGoal===n} onPress={()=>setGoal(n)}/>)}</View>
<View style={s.goalControls}><Button label="− 1" small quiet onPress={()=>updateGoal(-1)}/><Text style={[s.goalMalaLabel,{color:c.ink}]}>{en(data.dailyGoal)} {L("माला","malas")}</Text><Button label="+ 1" small quiet onPress={()=>updateGoal(1)}/></View>
</>}
          </Card>

          {data.showVerse&&<>
          <View style={s.sectionRow}>
            <View><Text style={[s.sectionTitle,{color:c.ink}]}>{L("मन का एक विचार","A thought for the mind")}</Text><Text style={[s.sectionSub,{color:c.muted}]}>{L("राम जी का आज का दोहा","Today's verse on Ram Naam")}</Text></View>
            <Text style={{color:c.gold,fontSize:22}}>✺</Text>
          </View>
          <LinearGradient colors={dark?["#18223A","#202B45"]:["#FFF9F0","#F4EADD"]} start={{x:0,y:0}} end={{x:1,y:1}} style={[s.dohaCard,{borderColor:c.line}]}>
            <Text style={[s.dohaQuote,{color:c.gold}]}>“</Text>
            <Text style={[s.dohaText,{color:c.ink}]}>{doha.text}</Text>
            {data.language==="en"&&!!doha.meaningEn&&<Text style={[s.voiceMeaning,{color:c.muted}]}>{doha.meaningEn}</Text>}
            <Text style={[s.dohaSource,{color:c.muted}]}>{L(doha.source,doha.sourceEn||doha.source)}</Text>
            <View style={s.dohaFooter}><Text style={[s.helperText,{color:c.muted}]}>{L("शब्दों को धीरे पढ़ें, भाव को महसूस करें","Read slowly, feel the meaning")}</Text><Pressable onPress={()=>setData(d=>({...d,dohaIndex:d.dohaIndex+1}))} style={s.nextDoha}><Text style={{color:c.ink,fontWeight:"700"}}>{L("अगला  →","Next  →")}</Text></Pressable></View>
          </LinearGradient>
          </>}
        </>}
      </>}

      {tab==="प्रगति"&&<View style={{flexDirection:"row",backgroundColor:c.soft,borderRadius:999,padding:4,marginBottom:14}}>
{([["journey",L("सफ़र","Journey")],["sankalp",L("एक करोड़ संकल्प","1 Crore Sankalp")]] as const).map(([k,label])=><Pressable key={k} accessibilityRole="tab" accessibilityState={{selected:progressView===k}} onPress={()=>setProgressView(k)} style={{flex:1,paddingVertical:10,borderRadius:999,alignItems:"center",backgroundColor:progressView===k?c.gold:"transparent"}}><Text style={{fontWeight:"800",color:progressView===k?"#201B42":c.muted}}>{label}</Text></Pressable>)}
</View>}
{tab==="प्रगति"&&progressView==="sankalp"&&<>
        <SectionTitle title={L("एक करोड़ का संकल्प","The 1 Crore Sankalp")} sub={L("31 दिसंबर 2027 तक • हर नाम एक कदम","By 31 December 2027 • every name is a step")}/>
        <LinearGradient colors={dark?["#182341","#272755"]:["#24214D","#4A3C70"]} style={s.targetHero}>
          <Text style={s.targetEyebrow}>YOUR RAM NAAM JOURNEY</Text>
          <Text style={s.targetNumber}>{stats.percent.toFixed(2)}%</Text>
          <View style={s.progressTrackDark}><LinearGradient colors={["#ECA04D","#F7D68A"]} style={[s.progressFill,{width:(Math.max(stats.percent>0?1:0,stats.percent)+"%") as `${number}%`}]}/></View>
          <Text style={s.targetSub}>{en(data.totalJap)} / 1,00,00,000 {L("जाप","jap")}</Text>
          <Text style={s.targetQuote}>{L("धीरे चलें, पर श्रद्धा से चलते रहें।","Go slowly, but keep going with faith.")}</Text>
        </LinearGradient>
        <View style={s.metricGrid}>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("शेष जाप","Jap remaining")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(stats.remaining)}</Text></Card>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("दिन शेष","Days left")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(stats.daysLeft)}</Text></Card>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("रोज़ ज़रूरी","Needed daily")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(stats.neededMalasPerDay)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>{L("माला / दिन","malas / day")}</Text></Card>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("वर्तमान लक्ष्य","Current goal")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(data.dailyGoal)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>{L("माला / दिन","malas / day")}</Text></Card>
        </View>
        <Card><SectionTitle title={L("आपकी अनुमानित यात्रा","Your projected journey")} sub={L("वर्तमान दैनिक लक्ष्य जारी रखने पर","If you keep your current daily goal")}/>
          <Text style={[s.projectionNumber,{color:c.ink}]}>{en(stats.projected)} <Text style={[s.goalOf,{color:c.muted}]}>{L("जाप","jap")}</Text></Text>
          <View style={[s.notice,{backgroundColor:stats.shortfall?(dark?"#482E32":"#FFF0E9"):(dark?"#203F38":"#EAF6EF")}]}>
            <Text style={{fontSize:18}}>{stats.shortfall?"↗":"✦"}</Text>
            <Text style={{flex:1,color:stats.shortfall?"#D66C4C":"#3C9A6C",fontWeight:"700"}}>{stats.shortfall?L("वर्तमान दैनिक लक्ष्य से 1 करोड़ पूरा नहीं होगा। आवश्यक माला बढ़ाने पर विचार करें।","Your current daily goal will not reach 1 crore. Consider increasing your daily malas."):L("आपकी वर्तमान गति लक्ष्य तक पहुँच सकती है।","At your current pace you can reach the goal.")}</Text>
          </View>
          <Text style={[s.helperText,{color:c.muted}]}>{L("यह अनुमान हर दिन आपके कुल जाप और शेष दिनों के आधार पर बदलता है।","This estimate updates every day based on your total jap and the days left.")}</Text>
        </Card>
        <Card>
          <SectionTitle title={L("5,000 नाम के उत्सव","5,000-name celebrations")} sub={L("हर पड़ाव आपकी साधना की एक स्मृति है","Every milestone is a memory of your sadhana")}/>
          {(data.milestoneHistory||[]).length
            ?(data.milestoneHistory||[]).slice(-10).reverse().map((m,i)=><View key={m.total+"-"+i} style={[s.dayRow,{borderBottomColor:c.line}]}>
                <View style={{flex:1}}><Text style={[s.historyTitle,{color:c.ink}]}>{en(m.total)} {L("जाप पूरे","jap completed")}</Text><Text style={[s.historySub,{color:c.muted}]}>{m.date}</Text></View>
                <Text style={{color:c.gold,fontWeight:"900"}}>✦</Text>
              </View>)
            :<Text style={[s.helperText,{color:c.muted}]}>{L("पहला उत्सव 5,000 कुल जाप पर दर्ज होगा।","Your first celebration will be recorded at 5,000 total jap.")}</Text>}
        </Card>
      </>}

      {tab==="ध्यान"&&<>
        <SectionTitle title={L("ध्यान में उतरें","Settle into meditation")} sub={L("श्वास को सहज रहने दें • मन को स्थिर होने दें","Let the breath be easy • let the mind be still")}/>
        <LinearGradient colors={dark?["#171E3A","#262654","#402F55"]:["#29234E","#4B3B70","#795044"]} style={s.meditationHero}>
          <Text style={s.targetEyebrow}>{L("मौन भी एक साधना है","SILENCE IS A PRACTICE")}</Text>
          <Text style={s.meditationHeading}>{L("शांत हो जाएँ।","Be still.")}</Text>
          <Text style={s.meditationSub}>{L("यह समय केवल आपका है।","This time is yours alone.")}</Text>
          <View style={s.timerRingOuter}><LottieView source={require("./assets/animations/breathing-orbit.json")} autoPlay={!data.reduceMotion} loop={!data.reduceMotion} style={s.breathingLottie}/><View style={s.timerRingMiddle}><View style={s.timerRingInner}>
            <Text style={s.timerText}>{session?timerText:String(medChoice).padStart(2,"0")+":00"}</Text>
            <Text style={s.timerCaption}>{session?(session.pausedAt?L("विराम","PAUSED"):L("शेष","REMAINING")):L("मिनट","MINUTES")}</Text>
          </View></View></View>
          {!session?<><Text style={s.durationTitle}>{L("ध्यान की अवधि चुनें","Choose meditation length")}</Text><View style={s.durationGrid}>{durations.map(n=><Pressable key={n} onPress={()=>setMedChoice(n)} style={[s.durationButton,medChoice===n&&s.durationSelected]}><Text style={[s.durationText,medChoice===n&&{color:"#251D42"}]}>{n}</Text><Text style={[s.durationUnit,medChoice===n&&{color:"#5C4B59"}]}>{L("मिनट","min")}</Text></Pressable>)}</View>
          <View style={{flexDirection:"row",justifyContent:"center",alignItems:"center",gap:8,marginTop:12}}>
            {[-5,-1].map(d=><Pressable key={d} accessibilityRole="button" accessibilityLabel={L(Math.abs(d)+" मिनट कम",Math.abs(d)+" minutes less")} onPress={()=>setMedChoice(m=>Math.max(1,m+d))} style={s.heroPill}><Text style={{color:"#FFF8ED",fontWeight:"700"}}>{d}</Text></Pressable>)}
            <Text accessibilityLiveRegion="polite" style={{color:"#FFF8ED",fontWeight:"700",fontSize:16,minWidth:84,textAlign:"center"}}>{medChoice} {L("मिनट","min")}</Text>
            {[1,5].map(d=><Pressable key={d} accessibilityRole="button" accessibilityLabel={L(d+" मिनट अधिक",d+" minutes more")} onPress={()=>setMedChoice(m=>Math.min(720,m+d))} style={s.heroPill}><Text style={{color:"#FFF8ED",fontWeight:"700"}}>+{d}</Text></Pressable>)}
          </View>
          <Text style={[s.durationTitle,{marginTop:18,textAlign:"center"}]}>{L("समाप्ति पर ध्वनि","Sound when it ends")}</Text>
          <TonePicker onDark value={data.meditationTone} options={meditationToneOptions} onPick={t=>setData(d=>({...d,meditationTone:t}))}/>
          <View style={{flexDirection:"row",backgroundColor:"rgba(255,248,237,0.10)",borderRadius:999,padding:4,marginTop:16}}>
            {([[true,L("माला के साथ जप","Chant with mala")],[false,L("केवल टाइमर","Timer only")]] as const).map(([v,label])=><Pressable key={String(v)} accessibilityRole="radio" accessibilityState={{selected:data.meditateWithMala===v}} onPress={()=>setData(d=>({...d,meditateWithMala:v}))} style={{flex:1,paddingVertical:10,borderRadius:999,alignItems:"center",backgroundColor:data.meditateWithMala===v?"#F6C879":"transparent"}}><Text style={{fontWeight:"700",color:data.meditateWithMala===v?"#251D42":"#FFF8ED"}}>{label}</Text></Pressable>)}
          </View>
          {data.meditateWithMala&&<Text style={[s.timerFootnote,{marginTop:8}]}>{L("टाइमर के साथ पूरी स्क्रीन पर माला खुलेगी — सत्र पूरा होने तक वहीं जप करें।","A full-screen mala opens with the timer — chant there until the session ends.")}</Text>}
          <Pressable onPress={startMeditation} style={s.beginButton}><Text style={s.beginButtonText}>{L("ध्यान आरंभ करें  →","Begin meditation  →")}</Text></Pressable></>:<View style={s.row}>
            {session.pausedAt?<Pressable onPress={resumeMeditation} style={s.beginButton}><Text style={s.beginButtonText}>{L("जारी रखें","Resume")}</Text></Pressable>:<Pressable onPress={pauseMeditation} style={s.pauseButton}><Text style={s.pauseText}>{L("विराम दें","Pause")}</Text></Pressable>}
            <Pressable onPress={stopMeditation} style={s.stopButton}><Text style={s.stopText}>{L("समाप्त करें","End")}</Text></Pressable>
          </View>}
          <Text style={s.timerFootnote}>{L("स्क्रीन लॉक होने पर भी समय की गणना जारी रहती है। समाप्ति पर फ़ोन सूचना और घंटी देगा।","The timer keeps running even when the screen is locked. When it ends, your phone shows a notification and plays your chosen tone.")}</Text>
        </LinearGradient>
        <Card><View style={s.sectionRow}><View><Text style={[s.sectionTitle,{color:c.ink}]}>{L("आज का ध्यान","Today's meditation")}</Text><Text style={[s.sectionSub,{color:c.muted}]}>{L("आपके शांत पलों का लेखा","A record of your quiet moments")}</Text></View><Text style={{color:c.gold,fontSize:21}}>☾</Text></View><Text style={[s.goalValue,{color:c.ink}]}>{en(minutesToday)} <Text style={[s.goalOf,{color:c.muted}]}>/ {en(data.dhyanGoal)} {L("मिनट","min")}</Text></Text><View style={[s.progressTrack,{backgroundColor:c.soft}]}><View style={[s.progressFill,{backgroundColor:"#7778D8",width:(Math.min(100,minutesToday/Math.max(1,data.dhyanGoal)*100)+"%") as `${number}%`}]}/></View><Text style={[s.helperText,{color:c.muted}]}>{data.sessions.length} {L("सत्र पूरे • शांत अभ्यास, बिना जल्दबाज़ी","sessions done • calm practice, no hurry")}</Text></Card>
        <Card><SectionTitle title={L("आपके ध्यान सत्र","Your meditation sessions")} sub={L("अभ्यास का इतिहास","Practice history")}/>{data.sessions.slice(0,10).length?data.sessions.slice(0,10).map(x=><View key={x.id} style={s.historyRow}><View style={[s.historyIcon,{backgroundColor:c.soft}]}><Text style={{color:c.gold}}>☾</Text></View><View style={{flex:1}}><Text style={[s.historyTitle,{color:c.ink}]}>{x.minutes} {L("मिनट ध्यान","min meditation")}</Text><Text style={[s.historySub,{color:c.muted}]}>{new Date(x.start).toLocaleString("hi-IN")}</Text></View><Text style={[s.historyDuration,{color:c.gold}]}>✓</Text></View>):<Text style={[s.helperText,{color:c.muted}]}>{L("आपका पहला ध्यान सत्र यहाँ दिखाई देगा।","Your first meditation session will appear here.")}</Text>}</Card>

      </>}

      {tab==="वाणी"&&<>
        <SectionTitle title={L("नाम की वाणी","Words on the Name")} sub={L("रामचरितमानस • संत-वचन • स्मरण","Ramcharitmanas • words of saints • remembrance")}/>
        <View style={s.chipsRow}>
          <Chip label={L("रामचरितमानस","Ramcharitmanas")} active={voiceTab==="मानस"} onPress={()=>setVoiceTab("मानस")}/>
          <Chip label={L("प्रेमानंद जी महाराज","Premanand Ji Maharaj")} active={voiceTab==="महाराज जी"} onPress={()=>setVoiceTab("महाराज जी")}/>
        </View>
        {voiceTab==="मानस"?<>
          <Card>
            <Text style={[s.voiceIntro,{color:c.gold}]}>{L("गोस्वामी तुलसीदास जी • बालकाण्ड","Goswami Tulsidas ji • Bal Kand")}</Text>
            <Text style={[s.sectionTitle,{color:c.ink,marginTop:5}]}>{L("श्रीराम-नाम की महिमा","The glory of Shri Ram Naam")}</Text>
            <Text style={[s.helperText,{color:c.muted}]}>{L("दोहा और चौपाइयाँ • मूल पद, प्रसंग और सरल भावार्थ","Doha and chaupai • original verse, context and simple meaning")}</Text>
          </Card>
          {verses.map((v,i)=><Card key={"manas-"+i}>
            <View style={s.voiceCardTop}>
              <Text style={[s.voiceType,{color:c.gold}]}>{L(v.verseType||"पद",v.verseTypeEn||"Verse")}</Text>
              <Text style={[s.voiceIndex,{color:c.muted}]}>{i+1} / {verses.length}</Text>
            </View>
            <Text style={[s.voiceVerse,{color:c.ink}]}>{v.text}</Text>
            {!!v.meaning&&<Text style={[s.voiceMeaning,{color:c.muted}]}>{L(v.meaning,v.meaningEn||v.meaning)}</Text>}
            <Text style={[s.dohaSource,{color:c.muted}]}>{L(v.source,v.sourceEn||v.source)}</Text>
            <View style={s.dohaFooter}>
              <Pressable onPress={()=>shareVerse(v.text,L(v.source,v.sourceEn||v.source))} style={s.nextDoha}><Text style={{color:c.ink,fontWeight:"700"}}>{L("↗ साझा करें","↗ Share")}</Text></Pressable>
              {!!v.sourceUrl&&<Pressable onPress={()=>Linking.openURL(v.sourceUrl!)} style={s.nextDoha}><Text style={{color:c.ink,fontWeight:"700"}}>{L("मूल स्रोत","Original source")}</Text></Pressable>}
            </View>
          </Card>)}
        </>:<>
          <Card>
            <Text style={[s.voiceIntro,{color:c.gold}]}>{L("श्री हित प्रेमानंद गोविंद शरण जी महाराज","Shri Hit Premanand Govind Sharan Ji Maharaj")}</Text>
            <Text style={[s.sectionTitle,{color:c.ink,marginTop:5}]}>{L("नाम-जप पर सत्संग से प्रेरणा","Inspiration on naam jap from satsang")}</Text>
            <Text style={[s.helperText,{color:c.muted}]}>{L("नीचे दिए वाक्य प्रकाशित सत्संग-लेखों का हिन्दी भाव-सार हैं, शब्दशः उद्धरण नहीं। हर कार्ड में मूल लेख का लिंक दिया है।","The lines below summarise published satsang articles in English; they are not word-for-word quotes. Each card links to the original article.")}</Text>
          </Card>
          {teachings.map((q,i)=><Card key={"teach-"+i}>
            <View style={s.voiceCardTop}>
              <Text style={[s.voiceType,{color:c.gold}]}>{L(q.topic,q.topicEn||q.topic)}</Text>
              <Text style={[s.voiceIndex,{color:c.muted}]}>{i+1}</Text>
            </View>
            <Text style={[s.voiceVerse,{color:c.ink,fontFamily:undefined}]}>{L(q.text,q.textEn||q.text)}</Text>
            <Text style={[s.voiceType,{color:c.muted,marginTop:10}]}>{L(q.label,q.labelEn||q.label)}</Text>
            <Text style={[s.dohaSource,{color:c.muted}]}>{q.source}</Text>
            <View style={s.dohaFooter}>
              <Pressable onPress={()=>shareVerse(L(q.text,q.textEn||q.text),L("प्रेमानंद जी महाराज के सत्संग का भाव-सार","Essence of Premanand Ji Maharaj's satsang"))} style={s.nextDoha}><Text style={{color:c.ink,fontWeight:"700"}}>{L("↗ साझा करें","↗ Share")}</Text></Pressable>
              <Pressable onPress={()=>Linking.openURL(q.sourceUrl)} style={s.nextDoha}><Text style={{color:c.ink,fontWeight:"700"}}>{L("मूल लेख","Original article")}</Text></Pressable>
            </View>
          </Card>)}
        </>}
        <Card>
          <SectionTitle title={L("प्रेमानंद जी महाराज के चित्र","Photos of Premanand Ji Maharaj")} sub={L("सार्वजनिक CC0 चित्र • Beenu2024","Public CC0 photos • Beenu2024")}/>
          <Text style={[s.helperText,{color:c.muted,marginTop:0}]}>{L("चित्र Wikimedia Commons पर CC0 1.0 के अंतर्गत उपलब्ध हैं। एक बार डाउनलोड करने के बाद इन्हें बिना इंटरनेट के देखा जा सकेगा।","The photos are on Wikimedia Commons under CC0 1.0. After downloading once, you can view them without internet.")}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:12,paddingVertical:10}}>
            {gallery.map(photo=><View key={photo.id} style={[s.premanandPhotoCard,{backgroundColor:c.surface2,borderColor:c.line}]}>
              <Image source={{uri:data.maharajPhotoUris?.[photo.id]||photo.url}} style={s.premanandPhoto}/>
              <Text style={[s.historyTitle,{color:c.ink,marginTop:8}]}>{L(photo.title,(photo as {titleEn?:string}).titleEn||photo.title)}</Text>
              <Text style={[s.historySub,{color:c.muted}]}>{L(photo.caption,(photo as {captionEn?:string}).captionEn||photo.caption)}</Text>
              <Text style={[s.historySub,{color:c.muted}]}>{L("श्रेय:","Credit:")} {photo.credit} • {photo.license}</Text>
              <Pressable onPress={()=>Linking.openURL(photo.page)} style={{marginTop:7}}><Text style={{color:c.gold,fontSize:11,fontWeight:"800"}}>{L("लाइसेंस / स्रोत ↗","License / source ↗")}</Text></Pressable>
            </View>)}
          </ScrollView>
          <Button label={photoBusy?L("चित्र डाउनलोड हो रहे हैं…","Downloading photos…"):L("चित्र ऑफलाइन सेव करें","Save photos offline")} onPress={downloadMaharajGallery}/>
          <Text style={[s.helperText,{color:c.muted}]}>{L("पहली बार डाउनलोड के लिए इंटरनेट चाहिए।","Internet is needed for the first download.")}</Text>
        </Card>
      </>}

      {tab==="प्रगति"&&progressView==="journey"&&<>
        <SectionTitle title={L("आपकी साधना का सफ़र","Your sadhana journey")} sub={L("छोटे अभ्यास, गहरी शांति","Small practice, deep peace")}/>
        <View style={[s.ringsCard,{backgroundColor:c.surface,borderColor:c.line}]}>
          <View style={s.ringPair}>
            <ActivityRing label={L("जप","Jap")} value={data.todayJap} goal={data.dailyGoal*malaSize} color={c.gold} unit={L("जाप","jap")}/>
            <ActivityRing label={L("ध्यान","Dhyan")} value={minutesToday} goal={data.dhyanGoal} color="#7778D8" unit={L("मिनट","min")}/>
          </View>
          <Text style={[s.helperText,{color:c.muted,textAlign:"center"}]}>{L("आज की साधना • दैनिक लक्ष्य के सापेक्ष","Today's sadhana • compared with your daily goal")}</Text>
        </View>
        <View style={s.journeyLinks}>
          <Pressable accessibilityRole="button" accessibilityLabel={L("साधना इतिहास खोलें","Open sadhana history")} onPress={()=>{setHistoryMonthsShown(3);setHistoryOpen(true);}} style={({pressed})=>[s.journeyLink,{backgroundColor:c.surface,borderColor:c.line},pressed&&s.pressed]}>
            <Ionicons name="calendar-outline" size={20} color={c.gold}/><View style={{flex:1}}><Text style={[s.journeyLinkTitle,{color:c.ink}]}>{L("इतिहास","History")}</Text><Text style={[s.journeyLinkSub,{color:c.muted}]}>{L("हर दिन का जाप","Every day's jap")}</Text></View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={L("उपलब्धियाँ खोलें","Open achievements")} onPress={()=>setAchievementsOpen(true)} style={({pressed})=>[s.journeyLink,{backgroundColor:c.surface,borderColor:c.line},pressed&&s.pressed]}>
            <Ionicons name="ribbon-outline" size={20} color={c.gold}/><View style={{flex:1}}><Text style={[s.journeyLinkTitle,{color:c.ink}]}>{L("उपलब्धियाँ","Achievements")}</Text><Text style={[s.journeyLinkSub,{color:c.muted}]}>{earnedCount+" / "+achievementList.length+L(" प्राप्त"," earned")}</Text></View>
          </Pressable>
        </View>
        <View style={s.metricGrid}>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("आज","Today")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(data.todayJap)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>{L("जाप","jap")}</Text></Card>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("कल","Yesterday")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(yesterdayJap)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>{L("जाप","jap")}</Text></Card>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("इस सप्ताह","This week")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(this7)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>{L("जाप","jap")}</Text></Card>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("पिछला सप्ताह","Last week")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(previous7)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>{L("जाप","jap")}</Text></Card>
        </View>
        <Card><SectionTitle title={L("सात दिनों की लय","Your 7-day rhythm")} sub={L("हर बार लौटना ही अभ्यास है","Coming back each time is the practice")}/>
          <View style={s.chart}>{days.map(d=>{
            const max=Math.max(1,...days.map(x=>x.jap));
            return <View key={d.key} style={s.barColumn}>
              <Text style={[s.barValue,{color:c.muted}]}>{d.jap?en(d.jap):"·"}</Text>
              <View style={[s.barTrack,{backgroundColor:c.soft}]}><LinearGradient colors={["#E69A4B","#F4CC7C"]} style={[s.barFill,{height:Math.max(d.jap?6:2,105*d.jap/max)}]}/></View>
              <Text style={[s.barDay,{color:c.muted}]}>{d.key.slice(8)}</Text>
            </View>;
          })}</View>
        </Card>
        <Card><SectionTitle title={L("इस महीने","This month")} sub={L(month.elapsed+" दिनों में","Over "+month.elapsed+" days so far")}/>
          <View style={{flexDirection:"row",justifyContent:"space-between",marginBottom:12}}>
            {[[L("जाप","Jap"),en(month.jap)],[L("माला","Malas"),en(month.malas)],[L("सक्रिय दिन","Active days"),month.active+"/"+month.elapsed],[L("औसत / दिन","Avg / day"),en(month.avgPerDay)]].map(([k,v])=><View key={k} style={{flex:1}}><Text style={[s.metricLabel,{color:c.muted}]}>{k}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={{color:c.ink,fontSize:18,fontWeight:"800",marginTop:4}}>{v}</Text></View>)}
          </View>
          <View style={{flexDirection:"row",justifyContent:"space-between",marginBottom:6}}><Text style={{color:c.ink,fontWeight:"700"}}>{L("लक्ष्य पूरा","Goal met")}</Text><Text style={{color:c.ink,fontWeight:"800"}}>{month.goalPct}%  <Text style={{color:c.muted,fontWeight:"500"}}>({month.goalDays}/{month.elapsed} {L("दिन","days")})</Text></Text></View>
          <View accessibilityLabel={L("इस महीने लक्ष्य "+month.goalPct+"% दिनों में पूरा","Goal met on "+month.goalPct+"% of days this month")} style={{height:8,borderRadius:4,backgroundColor:c.soft,overflow:"hidden"}}><View style={{height:8,borderRadius:4,backgroundColor:c.gold,width:`${Math.max(month.goalPct?3:0,month.goalPct)}%` as `${number}%`}}/></View>
          {month.lastMonth>0&&<Text style={[s.helperText,{color:c.muted,marginTop:10}]}>{L("पिछला महीना: "+en(month.lastMonth)+" जाप","Last month: "+en(month.lastMonth)+" jap")}</Text>}
        </Card>
        <Card><SectionTitle title={L("पिछले 6 महीने","Last 6 months")} sub={L("हर महीने का कुल जाप","Total jap each month")}/>
          <View style={s.chart}>{months.map(m=>{
            const max=Math.max(1,...months.map(x=>x.jap));
            const label=new Date(m.ym+"-15T12:00:00").toLocaleDateString(data.language==="en"?"en-IN":"hi-IN",{month:"short"});
            return <View key={m.ym} accessible accessibilityLabel={label+": "+en(m.jap)} style={s.barColumn}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[s.barValue,{color:c.muted}]}>{m.jap?(m.jap>=100000?(m.jap/100000).toFixed(1)+L("ला","L"):m.jap>=1000?Math.round(m.jap/1000)+"k":en(m.jap)):"·"}</Text>
              <View style={[s.barTrack,{backgroundColor:c.soft}]}><LinearGradient colors={["#E69A4B","#F4CC7C"]} style={[s.barFill,{height:Math.max(m.jap?6:2,105*m.jap/max)}]}/></View>
              <Text numberOfLines={1} style={[s.barDay,{color:c.muted}]}>{label}</Text>
            </View>;
          })}</View>
        </Card>
        <View style={s.metricGrid}>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("वर्तमान क्रम","Current streak")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(data.streak)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>{L("दिन","days")}</Text></Card>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("सबसे लंबा क्रम","Longest streak")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(Math.max(data.streak,longestStreak(data.days,data.todayKey,data.todayJap)))}</Text><Text style={[s.metricUnit,{color:c.muted}]}>{L("दिन","days")}</Text></Card>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("औसत / सक्रिय दिन","Average / active day")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(averageActive(lastNDays(data.days,30,new Date(),data.todayJap)))}</Text><Text style={[s.metricUnit,{color:c.muted}]}>{L("जाप","jap")}</Text></Card>
          <Card style={s.metricCard}><Text style={[s.metricLabel,{color:c.muted}]}>{L("कुल जाप","Total jap")}</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(data.totalJap)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>{L("नाम","names")}</Text></Card>
        </View>
        <Card><SectionTitle title={L("बड़े दिन के बैज","Big day badges")} sub={L("एक ही दिन में 10K से 50K जाप","10K to 50K jap in a single day")}/>
          {(()=>{
            const counts=dayBadgeCounts(data.days,data.todayKey,data.todayJap);
            const next=nextDayBadge(data.todayJap);
            return <>
              <View style={{flexDirection:"row",justifyContent:"space-between"}}>
                {DAY_BADGES.map(t=>{
                  const got=counts[t]>0;
                  return <View key={t} accessible accessibilityLabel={L(badgeLabel(t)+" बैज, "+counts[t]+" बार",badgeLabel(t)+" badge, earned "+counts[t]+" times")} style={{alignItems:"center",width:"19%"}}>
                    <LinearGradient colors={got?["#F6D28B","#D89A3C"]:[c.soft,c.soft]} style={{width:54,height:54,borderRadius:27,alignItems:"center",justifyContent:"center",borderWidth:got?0:1,borderColor:c.line}}>
                      {got?<Text style={{color:"#3B2410",fontWeight:"800",fontSize:15}}>{badgeLabel(t)}</Text>:<Ionicons name="lock-closed" size={18} color={c.muted}/>}
                    </LinearGradient>
                    <Text style={{color:got?c.ink:c.muted,fontSize:12,fontWeight:"700",marginTop:6}}>{got?"×"+counts[t]:badgeLabel(t)}</Text>
                  </View>;
                })}
              </View>
              <Text style={[s.helperText,{color:c.muted,marginTop:12}]}>{next?L("आज "+badgeLabel(next.threshold)+" बैज के लिए "+en(next.remaining)+" जाप और","Today: "+en(next.remaining)+" more jap for the "+badgeLabel(next.threshold)+" badge"):L("आज 50K पूरे — अद्भुत साधना 🙏","50K today — extraordinary sadhana 🙏")}</Text>
            </>;
          })()}
        </Card>
        {Object.keys(data.naamTotals||{}).length>0&&<Card><SectionTitle title={L("नाम अनुसार जाप","Jap by name")} sub={L("आपने किस नाम का कितना जप किया","How much you have chanted each name")}/>
          {(()=>{
            const entries=Object.entries(data.naamTotals).sort((a,b)=>b[1]-a[1]);
            const max=Math.max(1,entries[0][1]);
            return entries.map(([id,count])=>{
              const n=naamInfo(id,data.customNaam,data.language);
              return <View key={id} style={{marginBottom:10}}>
                <View style={{flexDirection:"row",justifyContent:"space-between",marginBottom:4}}><Text style={{color:c.ink,fontWeight:"700"}}>{id==="custom"?(data.customNaam||L("मेरा नाम","My name")):n.title}</Text><Text style={{color:c.muted,fontWeight:"700"}}>{en(count)}</Text></View>
                <View style={{height:8,borderRadius:4,backgroundColor:c.soft,overflow:"hidden"}}><View style={{height:8,width:`${Math.max(4,Math.round(100*count/max))}%` as `${number}%`,backgroundColor:c.gold,borderRadius:4}}/></View>
              </View>;
            });
          })()}
        </Card>}
        <Card><SectionTitle title={L("जप का समय","Chanting time")} sub={L("केवल टैप करते समय गिना जाता है — विराम नहीं","Counted only while you tap — pauses are left out")}/>
          <View style={{flexDirection:"row",justifyContent:"space-between"}}>
            {[
              [L("आज","Today"),data.chantSecToday>=1?formatDuration(data.chantSecToday,data.language):"—"],
              [L("गति","Pace"),pace?pace+L(" जाप/मिनट"," jap/min"):"—"],
              [L("इस सप्ताह","This week"),week.sec>=1?formatDuration(week.sec,data.language):"—"]
            ].map(([k,v])=><View key={k} style={{flex:1}}><Text style={[s.metricLabel,{color:c.muted}]}>{k}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={{color:c.ink,fontSize:18,fontWeight:"800",marginTop:4}}>{v}</Text></View>)}
          </View>
          {!pace&&<Text style={[s.helperText,{color:c.muted,marginTop:10}]}>{L("एक मिनट जप करने के बाद आपकी गति दिखेगी।","Your pace appears after a minute of chanting.")}</Text>}
        </Card>
        {data.japSessions.length>0&&<Card><SectionTitle title={L("जाप सत्र","Jap sessions")} sub={L("होम पर ⏱ से शुरू किए गए सत्र","Sessions started with ⏱ on Home")}/>
          {data.japSessions.slice(0,5).map(r=>{const sum=summarizeJapSession(r,data.malaSize||108);const d=new Date(r.start);
            return <View key={r.id} style={[s.sessionRow,{borderColor:c.line}]}>
              <View style={{flex:1}}><Text style={{color:c.ink,fontSize:15,fontWeight:"700"}}>{en(sum.jap)} {L("जाप","jap")}{sum.malas>0?" · "+en(sum.malas)+L(" माला"," malas"):""}</Text>
                <Text style={{color:c.muted,fontSize:12,marginTop:2}}>{d.toLocaleDateString(data.language==="hi"?"hi-IN":"en-IN",{day:"numeric",month:"short"})+" "+String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")+" · "+(r.naam==="custom"&&data.customNaam?data.customNaam:shortNaam(r.naam,data.language))}</Text></View>
              <View style={{alignItems:"flex-end"}}><Text style={{color:c.ink,fontSize:14,fontWeight:"700"}}>{sum.activeSec>=60?formatDuration(sum.activeSec,data.language):sum.activeSec+L(" सेकंड"," sec")}</Text>
                <Text style={{color:c.muted,fontSize:12,marginTop:2}}>{sum.perMin>0?sum.perMin+L(" जाप/मिनट"," jap/min"):""}</Text></View>
            </View>;})}
        </Card>}
        <Card><SectionTitle title={L("पिछले 35 दिन","Last 35 days")} sub={L("गहरा रंग = लक्ष्य के निकट या पूर्ण","Darker = closer to or reached your goal")}/>
          {(()=>{
            const goalJap=data.dailyGoal*(data.malaSize||108);
            const cells=lastNDays(data.days,35,new Date(),data.todayJap);
            const active=cells.filter(x=>x.jap>0).length;
            const hit=cells.filter(x=>heatLevel(x.jap,goalJap)===3).length;
            const opacity=[0,0.28,0.6,1];
            return <>
              <View style={{flexDirection:"row",justifyContent:"space-between",marginBottom:6}}>{(data.language==="en"?WEEKDAY_EN:WEEKDAY_HI).map((w,i)=><Text key={i} style={{width:`${100/7}%` as `${number}%`,textAlign:"center",fontSize:11,color:c.muted}}>{w}</Text>)}</View>
              <View style={{flexDirection:"row",flexWrap:"wrap"}} accessibilityLabel={L("पिछले 35 दिनों में ","In the last 35 days, ")+active+L(" दिन जप हुआ, "," days with jap, ")+hit+L(" दिन लक्ष्य पूर्ण"," days goal met")}>
                {Array.from({length:cells[0].weekday}).map((_,i)=><View key={"pad"+i} style={{width:`${100/7}%` as `${number}%`,aspectRatio:1}}/>)}
                {cells.map(cell=>{
                  const lvl=heatLevel(cell.jap,goalJap);
                  return <Pressable key={cell.key} accessibilityRole="button" accessibilityLabel={cell.key+": "+en(cell.jap)+L(" जाप"," jap")} onPress={()=>setPickedDay(p=>p===cell.key?null:cell.key)} style={{width:`${100/7}%` as `${number}%`,aspectRatio:1,padding:3}}>
                    <View style={{flex:1,borderRadius:8,backgroundColor:c.soft,overflow:"hidden",borderWidth:cell.key===pickedDay?2:cell.key===cells[cells.length-1].key?1.5:0,borderColor:cell.key===pickedDay?c.ink:c.accent}}><View style={{flex:1,backgroundColor:c.gold,opacity:opacity[lvl]}}/></View>
                    </Pressable>;
                })}
              </View>
              {pickedDay&&(()=>{
                const rec=pickedDay===data.todayKey?{jap:data.todayJap,malas:data.malasToday,sec:data.chantSecToday}:data.days[pickedDay];
                const dt=new Date(pickedDay+"T12:00:00");
                const label=dt.toLocaleDateString(data.language==="en"?"en-IN":"hi-IN",{weekday:"short",day:"numeric",month:"short"});
                return <View style={{backgroundColor:c.soft,borderRadius:14,padding:12,marginTop:6,marginBottom:6}}>
                  <Text style={{color:c.ink,fontWeight:"800"}}>{label}</Text>
                  <Text style={{color:c.muted,marginTop:2}}>{rec&&rec.jap>0?en(rec.jap)+L(" जाप · "," jap · ")+en(rec.malas||0)+L(" माला"," malas")+((rec.sec||0)>=60?" · "+formatDuration(rec.sec||0,data.language):""):L("इस दिन जप नहीं हुआ","No jap on this day")}</Text>
                </View>;
              })()}
              <Text style={[s.helperText,{color:c.muted,marginTop:4}]}>{active} {L("दिन जप किया","days with jap")}  ·  {hit} {L("दिन लक्ष्य पूर्ण","days goal met")}</Text>
            </>;
          })()}
        </Card>
        <Card><SectionTitle title={L("व्यक्तिगत रिकॉर्ड","Personal records")} sub={L("आपकी अब तक की सबसे अच्छी साधना","Your best practice so far")}/>
          {records.activeDays===0?<Text style={[s.helperText,{color:c.muted}]}>{L("पहला जाप करते ही आपके रिकॉर्ड यहाँ दिखेंगे।","Your records appear here after your first jap.")}</Text>:
          [[L("सर्वश्रेष्ठ दिन","Best day"),en(records.bestDay.jap)+L(" जाप"," jap"),fmtDay(records.bestDay.key)],
           [L("सर्वश्रेष्ठ सप्ताह","Best week"),en(records.bestWeek.jap)+L(" जाप"," jap"),L("सप्ताह शुरू ","Week of ")+fmtDay(records.bestWeek.start)],
           [L("सर्वश्रेष्ठ महीना","Best month"),en(records.bestMonth.jap)+L(" जाप"," jap"),fmtMonth(records.bestMonth.ym)],
           [L("एक दिन में सबसे अधिक माला","Most malas in a day"),en(records.mostMalas.malas)+L(" माला"," malas"),fmtDay(records.mostMalas.key)],
           [L("सबसे लंबा क्रम","Longest streak"),records.longestStreak+L(" दिन"," days"),L("कुल सक्रिय दिन: ","Active days in total: ")+records.activeDays]
          ].map(([k,v,sub],idx)=><View key={k} style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingVertical:10,borderTopWidth:idx?1:0,borderColor:c.line}}>
            <View style={{flex:1,paddingRight:8}}><Text style={{color:c.ink,fontWeight:"700"}}>{k}</Text><Text style={{color:c.muted,fontSize:12,marginTop:2}}>{sub}</Text></View>
            <Text style={{color:c.ink,fontWeight:"800",fontSize:16}}>{v}</Text>
          </View>)}
        </Card>
        <Pressable accessibilityRole="button" accessibilityLabel={L("अपनी साधना साझा करें","Share your sadhana")} onPress={()=>{void Share.share({message:L("🙏 राम राम! आज मैंने ","🙏 Ram Ram! Today I chanted ")+en(data.todayJap)+" "+info.title+L(" जप किया।\nकुल जाप: "," jap.\nTotal jap: ")+en(data.totalJap)+L("  ·  निरंतरता: ","  ·  Streak: ")+data.streak+L(" दिन\nजय श्री राम 🚩"," days\nJai Shri Ram 🚩")}).catch(()=>{});}} style={{alignSelf:"center",marginTop:4,marginBottom:12,paddingVertical:12,paddingHorizontal:28,borderRadius:999,backgroundColor:c.gold}}><Text style={{color:"#201B42",fontWeight:"800"}}><><Ionicons name="share-social" size={17} color="#201B42"/>{"  "+L("अपनी साधना साझा करें","Share your sadhana")}</></Text></Pressable>
      </>}

      {tab==="अधिक"&&<>
        <SectionTitle title={L("आपकी निजी साधना","Your personal sadhana")} sub={L("नोट्स • स्मृतियाँ • प्राथमिकताएँ","Notes • memories • preferences")}/>
        <Card><SectionTitle title={L("आज का मनन","Today's reflection")} sub={L("अपने विचार लिखें — अपने लिए","Write your thoughts — for yourself")}/>
          <TextInput accessibilityLabel={L("आज का मनन, निजी नोट","Today's reflection, private note")} multiline value={data.note} onChangeText={note=>setData(d=>({...d,note}))}
            placeholder={L("आज मन में क्या चल रहा है? किस बात के लिए कृतज्ञ हैं?","What is on your mind today? What are you grateful for?")} placeholderTextColor={c.muted}
            style={[s.noteInput,{color:c.ink,borderColor:c.line,backgroundColor:c.surface2}]}/>
          <Text accessibilityLiveRegion="polite" style={[s.helperText,{color:c.muted}]}>{L("आपके नोट अपने आप इसी फ़ोन में सेव होते हैं। यह निजी नोट आपके Google खाते के क्लाउड बैकअप में भी शामिल है।","Your notes save automatically on this phone. This private note is also included in your Google account's cloud backup.")}</Text>
        </Card>
        <Card><SectionTitle title={L("पिछले सात दिन","Last seven days")} sub={L("आपकी साधना डायरी","Your sadhana diary")}/>
          {days.slice().reverse().map(d=><View key={d.key} style={[s.dayRow,{borderBottomColor:c.line}]}>
            <View style={{flex:1}}><Text style={[s.historyTitle,{color:c.ink}]}>{d.key===data.todayKey?L("आज","Today"):d.key} · {en(d.malas)} {L("माला","malas")}</Text><Text style={[s.historySub,{color:c.muted}]}>{en(d.jap)} {L("जाप","jap")}</Text>{!!d.note&&<Text style={[s.notePreview,{color:c.muted}]} numberOfLines={2}>{d.note}</Text>}</View>
            <Text style={{color:c.gold,fontWeight:"800"}}>{d.jap>0?"✦":"—"}</Text>
          </View>)}
        </Card>
        <Card><SectionTitle title={L("सेटिंग और अनुभव","Settings")} sub={L("अपने अभ्यास को अपनी तरह रखें","Keep your practice your way")}/>
<Text style={[s.sectionSub,{color:c.gold,fontWeight:"800",letterSpacing:0.6,marginTop:12,marginBottom:6}]}>{L("जप","Jap")}</Text>
          <Text style={[s.settingLabel,{color:c.ink}]}>{t(data.language,"malaSize")}</Text>
          <View style={s.chipsRow}>{([27,54,108,216] as const).map(n=><Chip key={n} label={String(n)} active={malaSize===n} onPress={()=>setData(d=>({...d,malaSize:n,beadIndex:d.todayJap%n,malasToday:Math.floor(d.todayJap/n)}))}/>)}</View>
          <Text style={[s.settingLabel,{color:c.ink}]}>{L("हर जाप पर कंपन","Vibration on each jap")}</Text>
          <View style={[s.chipsRow,{marginBottom:10}]}>{HAPTIC_STRENGTHS.map(h=><Chip key={h} label={hapticLabel(h,data.language)} active={data.hapticStrength===h} onPress={()=>{
            setData(d=>({...d,hapticStrength:h,vibration:h!=="off"}));
            if(h!=="off")void Haptics.impactAsync(IMPACT[h as Exclude<HapticStrength,"off">]).catch(()=>{});
          }}/>)}</View>
<Pressable accessibilityRole="switch" accessibilityLabel={L("जप करते समय स्क्रीन चालू रखें","Keep screen on while chanting")} accessibilityState={{checked:data.keepAwake}} onPress={()=>setData(d=>({...d,keepAwake:!d.keepAwake}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700",flex:1,paddingRight:8}}>{L("जप करते समय स्क्रीन चालू रखें","Keep screen on while chanting")}</Text><Toggle on={data.keepAwake}/></Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel={L("हर जाप पर मनके की ध्वनि","Bead click on every jap")} accessibilityState={{checked:data.beadSound}} onPress={()=>{const on=!data.beadSound;setData(d=>({...d,beadSound:on}));if(on)playTone("bead_click");}} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700",flex:1,paddingRight:8}}>{L("हर जाप पर मनके की ध्वनि","Bead click on every jap")}</Text><Toggle on={data.beadSound}/></Pressable>
          <Text style={[s.settingLabel,{color:c.ink}]}>{L("माला पूर्ण होने पर ध्वनि","Sound when a mala completes")}</Text>
          <TonePicker value={data.malaTone} options={malaToneOptions} onPick={t=>setData(d=>({...d,malaTone:t}))}/>
          <Pressable accessibilityRole="switch" accessibilityLabel={L("क्रम (स्ट्रीक) दिखाएँ","Show streak")} accessibilityState={{checked:data.showStreak}} onPress={()=>setData(d=>({...d,showStreak:!d.showStreak}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700",flex:1,paddingRight:8}}>{L("क्रम (स्ट्रीक) दिखाएँ","Show streak")}</Text><Toggle on={data.showStreak}/></Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel={L("शाम 8 बजे क्रम याद दिलाएँ (अगर जाप नहीं हुआ)","Evening streak reminder at 8 pm (if no jap yet)")} accessibilityState={{checked:data.streakReminder}} onPress={()=>setData(d=>({...d,streakReminder:!d.streakReminder}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700",flex:1,paddingRight:8}}>{L("शाम 8 बजे क्रम याद दिलाएँ (अगर जाप नहीं हुआ)","Evening streak reminder at 8 pm (if no jap yet)")}</Text><Toggle on={data.streakReminder}/></Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel={L("होम पर दैनिक दोहा दिखाएँ","Show the daily verse on Home")} accessibilityState={{checked:data.showVerse}} onPress={()=>setData(d=>({...d,showVerse:!d.showVerse}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700",flex:1,paddingRight:8}}>{L("होम पर दैनिक दोहा दिखाएँ","Show the daily verse on Home")}</Text><Toggle on={data.showVerse}/></Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel={L("रविवार शाम साप्ताहिक सारांश","Sunday evening weekly summary")} accessibilityState={{checked:data.weeklySummary}} onPress={()=>setData(d=>({...d,weeklySummary:!d.weeklySummary}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700",flex:1,paddingRight:8}}>{L("रविवार शाम साप्ताहिक सारांश","Sunday evening weekly summary")}</Text><Toggle on={data.weeklySummary}/></Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel={L("दैनिक जप स्मरण","Daily jap reminder")} accessibilityState={{checked:data.reminderEnabled}} onPress={()=>setData(d=>({...d,reminderEnabled:!d.reminderEnabled}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700"}}>{L("दैनिक जप स्मरण","Daily jap reminder")}</Text><Toggle on={data.reminderEnabled}/></Pressable>
          {data.reminderEnabled&&<View style={[s.settingToggle,{borderColor:c.line}]}>
            <Text style={{color:c.ink,fontWeight:"700"}}>{L("स्मरण समय","Reminder time")}</Text>
            <View style={{flexDirection:"row",alignItems:"center"}}>
              <Pressable accessibilityRole="button" accessibilityLabel={L("स्मरण समय 30 मिनट पहले करें","Move reminder 30 minutes earlier")} hitSlop={10} onPress={()=>setData(d=>({...d,...(()=>{const r=shiftReminderTime(d.reminderHour,d.reminderMinute,-30);return {reminderHour:r.hour,reminderMinute:r.minute};})()}))}><Text style={{color:c.gold,fontWeight:"800",fontSize:22,paddingHorizontal:12}}>−</Text></Pressable>
              <Text style={{color:c.ink,fontWeight:"800",fontSize:16,minWidth:56,textAlign:"center"}}>{formatClock(data.reminderHour,data.reminderMinute)}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={L("स्मरण समय 30 मिनट बाद करें","Move reminder 30 minutes later")} hitSlop={10} onPress={()=>setData(d=>({...d,...(()=>{const r=shiftReminderTime(d.reminderHour,d.reminderMinute,30);return {reminderHour:r.hour,reminderMinute:r.minute};})()}))}><Text style={{color:c.gold,fontWeight:"800",fontSize:22,paddingHorizontal:12}}>+</Text></Pressable>
            </View>
          </View>}
<Text style={[s.sectionSub,{color:c.gold,fontWeight:"800",letterSpacing:0.6,marginTop:12,marginBottom:6}]}>{L("दिखावट और सुविधा","Look & comfort")}</Text>
          <Text style={[s.settingLabel,{color:c.ink}]}>{t(data.language,"language")}</Text>
          <View style={s.chipsRow}><Chip label="हिन्दी" active={data.language==="hi"} onPress={()=>setData(d=>({...d,language:"hi"}))}/><Chip label="English" active={data.language==="en"} onPress={()=>setData(d=>({...d,language:"en"}))}/></View>
          <Text style={[s.settingLabel,{color:c.ink}]}>{L("रंग रूप","Theme")}</Text>
          <View style={s.chipsRow}>{(["system","light","dark"] as const).map(v=><Chip key={v} label={v==="system"?L("स्वतः","Auto"):v==="light"?L("हल्का","Light"):L("गहरा","Dark")} active={data.theme===v} onPress={()=>setData(d=>({...d,theme:v}))}/>)}</View>
          <Pressable accessibilityRole="switch" accessibilityLabel={L("उच्च कंट्रास्ट","High contrast")} accessibilityState={{checked:data.highContrast}} onPress={()=>setData(d=>({...d,highContrast:!d.highContrast}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700"}}>{L("उच्च कंट्रास्ट","High contrast")}</Text><Toggle on={data.highContrast}/></Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel={t(data.language,"reduceMotion")} accessibilityState={{checked:data.reduceMotion}} onPress={()=>setData(d=>({...d,reduceMotion:!d.reduceMotion}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700"}}>{t(data.language,"reduceMotion")}</Text><Toggle on={data.reduceMotion}/></Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel={t(data.language,"distractionFree")} accessibilityState={{checked:data.distractionFree}} onPress={()=>{setData(d=>({...d,distractionFree:!d.distractionFree}));if(!data.distractionFree)setTab("साधना");}} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700"}}>{t(data.language,"distractionFree")}</Text><Toggle on={data.distractionFree}/></Pressable>
<Text style={[s.sectionSub,{color:c.gold,fontWeight:"800",letterSpacing:0.6,marginTop:12,marginBottom:6}]}>{L("ध्यान","Meditate")}</Text>
          <Text style={[s.settingLabel,{color:c.ink}]}>{L("ध्यान का दैनिक लक्ष्य","Daily meditation goal")}</Text>
          <View style={s.settingRow}><Button label="− 5" small quiet onPress={()=>setData(d=>({...d,dhyanGoal:Math.max(5,d.dhyanGoal-5)}))}/><Text style={[s.settingValue,{color:c.ink}]}>{data.dhyanGoal} {L("मिनट","min")}</Text><Button label="+ 5" small quiet onPress={()=>setData(d=>({...d,dhyanGoal:d.dhyanGoal+5}))}/></View>
          <Text style={[s.settingLabel,{color:c.ink}]}>{L("ध्यान समाप्ति की ध्वनि","Meditation end sound")}</Text>
          <TonePicker value={data.meditationTone} options={meditationToneOptions} onPick={t=>setData(d=>({...d,meditationTone:t}))}/>
          <Pressable accessibilityRole="switch" accessibilityLabel={L("बंद करने तक ध्वनि बजती रहे","Keep ringing until I close it")} accessibilityState={{checked:data.alarmRepeat}} onPress={()=>setData(d=>({...d,alarmRepeat:!d.alarmRepeat}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700",flex:1,paddingRight:8}}>{L("बंद करने तक ध्वनि बजती रहे","Keep ringing until I close it")}</Text><Toggle on={data.alarmRepeat}/></Pressable>
          <Text style={[s.helperText,{color:c.muted,marginBottom:6}]}>{L("ऐप खुला हो तो ध्वनि बंद करने तक बजती है। फ़ोन लॉक हो तो सूचना के साथ एक बार बजती है और अलार्म वॉल्यूम का उपयोग करती है।","With the app open, the tone rings until you close it. With the phone locked, it plays once with the notification at alarm volume.")}</Text>
          <View style={{height:1,backgroundColor:c.line,marginVertical:14}}/>
          <Text style={[s.settingLabel,{color:c.ink}]}>{L("आपका डेटा","Your data")}</Text>
          <Text style={[s.helperText,{color:c.muted,marginBottom:8}]}>{L("आपका jap डेटा इस फ़ोन पर सेव होता है और Google खाते में अपने आप sync होता है।","Your jap data is saved on this phone and syncs to your Google account automatically.")}</Text>
          <View style={s.row}><View style={{flex:1}}><Button label={L("बैकअप सहेजें","Export backup")} onPress={exportData}/></View><View style={{flex:1}}><Button label={L("बैकअप लाएँ","Import backup")} quiet onPress={importData}/></View></View>
        </Card>
        <Card>
          <SectionTitle title={L("आपका Google खाता","Your Google account")} sub={L("निजी जाप • सुरक्षित Cloud Backup","Private jap • secure cloud backup")}/>
          <View style={s.accountHeader}>
            <View style={[s.accountAvatar,{backgroundColor:c.soft}]}><Text style={{fontSize:20,color:c.gold}}>G</Text></View>
            <View style={{flex:1}}>
              <Text style={[s.historyTitle,{color:c.ink}]}>{authUser.displayName||L("Google खाता","Google account")}</Text>
              <Text style={[s.historySub,{color:c.muted}]}>{authUser.email||authUser.uid}</Text>
            </View>
            <View accessibilityRole="text" accessibilityLiveRegion="polite" style={[s.syncBadge,{backgroundColor:syncStatus==="synced"?"#DDF2E1":c.soft}]}>
              <Text style={{fontSize:10,fontWeight:"800",color:syncStatus==="synced"?"#27643C":c.ink}}>{syncStatus==="synced"?L("सिंक पूरा","SYNCED"):syncStatus==="syncing"?L("सिंक हो रहा","SYNCING"):L("लंबित","PENDING")}</Text>
            </View>
          </View>
          {!!syncNote&&<Text style={[s.helperText,{color:c.muted}]}>{syncNote}</Text>}
          <View style={s.row}>
            <View style={{flex:1}}>
              <Button label={syncStatus==="syncing"?L("सिंक हो रहा है…","Syncing…"):L("अभी सिंक करें","Sync now")} onPress={retryCloudSync}/>
            </View>
            <View style={{flex:1}}><Button label={L("साइन आउट","Sign out")} quiet onPress={handleGoogleSignOut}/></View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={L("खाता और Cloud Data स्थायी रूप से हटाएँ","Permanently delete account and cloud data")} onPress={handleDeleteAccount} style={s.deleteAccountButton}>
            <Text style={s.deleteAccountText}>{L("खाता और Cloud Data स्थायी रूप से हटाएँ","Permanently delete account and cloud data")}</Text>
          </Pressable>
          <Text style={[s.helperText,{color:c.muted}]}>{L("आपके डेटा पर केवल आपका Firebase UID access कर सकता है। डिवाइस-विशिष्ट फोटो और डाउनलोडेड चित्र Cloud पर नहीं भेजे जाते।","Only your own Firebase account can access your data. Photos chosen on this device and downloaded pictures are not sent to the cloud.")}</Text>
        </Card>
        <Text style={[s.footerNote,{color:c.muted}]}>{L("शांति बाहर नहीं, भीतर मिलती है।  ·  जय श्री राम","Peace is found within, not outside.  ·  Jai Shri Ram")}</Text>
      </>}
    </Animated.ScrollView>
    {toast&&<View pointerEvents="box-none" style={{position:"absolute",left:16,right:16,bottom:data.distractionFree?24:92,alignItems:"center"}}>
      <View accessibilityLiveRegion="polite" style={{flexDirection:"row",alignItems:"center",gap:12,backgroundColor:dark?"#F8F2E8":"#201B42",borderRadius:16,paddingVertical:12,paddingHorizontal:16,maxWidth:520,shadowColor:"#000",shadowOpacity:0.25,shadowRadius:12,shadowOffset:{width:0,height:4},elevation:6}}>
        <Text style={{color:dark?"#201B42":"#FFF8ED",fontWeight:"600",flexShrink:1}}>{toast.text}</Text>
        {toast.undo&&<Pressable accessibilityRole="button" hitSlop={10} onPress={()=>{toast.undo?.();setToast(null);}}><Text style={{color:dark?"#B8741F":"#F6C879",fontWeight:"800"}}>{L("वापस लें","UNDO")}</Text></Pressable>}
      </View>
    </View>}
    {!data.distractionFree&&<View style={[s.bottomNav,{backgroundColor:c.nav,borderTopColor:c.line}]}>
      {navItems.map(item=>{
        const active=tab===item.key;
        return <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{selected:active}} onPress={()=>selectTab(item.key)} style={s.navItem}>
          <View style={[s.navIconWrap,active&&{backgroundColor:dark?"rgba(246,200,121,0.16)":"#F5E8D8"}]}>
            <Ionicons name={(active?item.icon:item.icon+"-outline") as React.ComponentProps<typeof Ionicons>["name"]} size={21} color={active?(dark?c.gold:"#B8741F"):c.muted}/>
          </View>
          <Text numberOfLines={1} style={[s.navLabel,{color:active?c.ink:c.muted,fontWeight:active?"700":"500"}]}>{item.label}</Text>
        </Pressable>;
      })}
    </View>}
    <Modal visible={focusOpen} animationType="slide" statusBarTranslucent onRequestClose={()=>{}}>
      <LinearGradient colors={dark?th.heroDark:th.hero} start={{x:0,y:0}} end={{x:1,y:1}} style={{flex:1,paddingTop:52,paddingBottom:34,paddingHorizontal:22,justifyContent:"space-between"}}>
        <View style={{alignItems:"center"}}>
          <Text style={{color:th.soft,fontSize:13,fontWeight:"600"}}>{info.title}  ·  {L("ध्यान","Meditation")}</Text>
          {Platform.OS==="android"&&<Pressable accessibilityRole="button" accessibilityLabel={L("दूसरे ऐप की सूचनाएँ रोकने के लिए 'परेशान न करें' खोलें","Open Do Not Disturb to silence other apps")} onPress={()=>{Linking.sendIntent("android.settings.ZEN_MODE_SETTINGS").catch(()=>{void Linking.openSettings();});}} style={({pressed})=>[{flexDirection:"row",alignItems:"center",gap:6,marginTop:10,paddingVertical:6,paddingHorizontal:12,borderRadius:999,borderWidth:1,borderColor:th.line},pressed&&s.pressed]}>
            <Ionicons name="notifications-off-outline" size={14} color={th.ink}/>
            <Text style={{color:th.ink,fontSize:12,fontWeight:"600"}}>{L("दूसरे ऐप की सूचनाएँ बंद करें","Silence other apps")}</Text>
          </Pressable>}
          <Text accessibilityLabel={L("शेष समय "+timerText,"Time remaining "+timerText)} style={{color:th.ink,fontSize:58,fontWeight:"700",marginTop:6,fontVariant:["tabular-nums"]}}>{timerText}</Text>
          <Text style={{color:th.soft,fontSize:12,fontWeight:"600"}}>{session?.pausedAt?L("विराम","Paused"):L("शेष समय","remaining")}  ·  {session?session.planned:0} {L("मिनट","min")}</Text>
          <View style={{height:6,borderRadius:3,backgroundColor:th.line,alignSelf:"stretch",marginTop:14,overflow:"hidden"}}>
            <View style={{height:6,borderRadius:3,backgroundColor:th.ink,width:`${session?Math.min(100,Math.round(elapsed/(session.planned*600))):0}%` as `${number}%`}}/>
          </View>
        </View>
        {renderMala()}
        <View>
          <View style={[s.heroBottom,{borderColor:th.line,marginBottom:16}]}>
            <View><Text style={[s.heroMetric,{color:th.ink}]}>{en(data.malasToday)} {L("माला","malas")}</Text><Text style={[s.heroMetricSub,{color:th.soft}]}>{L("आज पूर्ण","done today")}</Text></View>
            <View style={[s.heroDivider,{backgroundColor:th.line}]}/>
            <View><Text style={[s.heroMetric,{color:th.ink}]}>{en(data.todayJap)}</Text><Text style={[s.heroMetricSub,{color:th.soft}]}>{L("आज के जाप","jap today")}</Text></View>
          </View>
          <View style={{flexDirection:"row",gap:10}}>
            {session?.pausedAt
              ?<Pressable accessibilityRole="button" onPress={resumeMeditation} style={({pressed})=>[s.heroAction2,{borderColor:th.line,flexDirection:"row",paddingVertical:14},pressed&&s.pressed]}><Ionicons name="play" size={18} color={th.ink}/><Text style={[s.heroAction2Text,{color:th.ink,fontSize:14}]}>{L("जारी रखें","Resume")}</Text></Pressable>
              :<Pressable accessibilityRole="button" onPress={pauseMeditation} style={({pressed})=>[s.heroAction2,{borderColor:th.line,flexDirection:"row",paddingVertical:14},pressed&&s.pressed]}><Ionicons name="pause" size={18} color={th.ink}/><Text style={[s.heroAction2Text,{color:th.ink,fontSize:14}]}>{L("विराम","Pause")}</Text></Pressable>}
            <Pressable accessibilityRole="button" onPress={confirmEndSession} style={({pressed})=>[s.heroAction2,{borderColor:th.line,flexDirection:"row",paddingVertical:14},pressed&&s.pressed]}><Ionicons name="stop" size={18} color={th.ink}/><Text style={[s.heroAction2Text,{color:th.ink,fontSize:14}]}>{L("समाप्त करें","End")}</Text></Pressable>
          </View>
        </View>
      </LinearGradient>
    </Modal>
    <Modal transparent visible={addOpen} animationType="slide" onRequestClose={()=>setAddOpen(false)}>
      <Pressable accessibilityLabel={L("बंद करें","Close")} onPress={()=>setAddOpen(false)} style={{flex:1,backgroundColor:"rgba(0,0,0,0.5)",justifyContent:"flex-end"}}>
        <Pressable onPress={()=>{}} style={{backgroundColor:c.surface,borderTopLeftRadius:26,borderTopRightRadius:26,padding:20,paddingBottom:30}}>
          <Text accessibilityRole="header" style={{color:c.ink,fontSize:19,fontWeight:"800",marginBottom:2}}>{L("जप जोड़ें","Log jap")}</Text>
          <Text style={{color:c.muted,fontSize:12,marginBottom:14}}>{L("हाथ की माला या कहीं और किया जप यहाँ जोड़ें — "+info.title+" में गिना जाएगा।","Add jap you did on a physical mala or elsewhere. It counts as "+info.title+".")}</Text>
          <View style={{flexDirection:"row",flexWrap:"wrap",gap:10,marginBottom:16}}>
            {[1,3,5,11].map(m=><Pressable key={m} accessibilityRole="button" accessibilityLabel={L(m+" माला जोड़ें","Add "+m+(m===1?" mala":" malas"))} onPress={()=>addBulk(m*malaSize)} style={{flexGrow:1,minWidth:70,paddingVertical:14,borderRadius:16,alignItems:"center",backgroundColor:c.soft,borderWidth:1,borderColor:c.line}}>
              <Text style={{color:c.ink,fontWeight:"800",fontSize:18}}>+{m}</Text>
              <Text style={{color:c.muted,fontSize:11}}>{L("माला","mala"+(m===1?"":"s"))} · {en(m*malaSize)}</Text>
            </Pressable>)}
          </View>
          <Text style={[s.settingLabel,{color:c.ink}]}>{L("या जप की संख्या लिखें","Or type a number of jap")}</Text>
          <View style={{flexDirection:"row",gap:10,alignItems:"center"}}>
            <TextInput value={addDraft} onChangeText={v=>setAddDraft(v.replace(/[^0-9]/g,"").slice(0,6))} keyboardType="number-pad" placeholder="250" placeholderTextColor={c.muted} accessibilityLabel={L("जप की संख्या","Number of jap")} style={{flex:1,minWidth:0,borderWidth:1,borderColor:c.line,borderRadius:14,paddingHorizontal:14,paddingVertical:11,color:c.ink,fontSize:16}}/>
            <Pressable accessibilityRole="button" accessibilityState={{disabled:!Number(addDraft)}} disabled={!Number(addDraft)} onPress={()=>addBulk(Number(addDraft))} style={{flexShrink:0,paddingVertical:13,paddingHorizontal:22,borderRadius:14,backgroundColor:Number(addDraft)?c.gold:c.soft}}>
              <Text style={{color:Number(addDraft)?"#201B42":c.muted,fontWeight:"800"}}>{L("जोड़ें","Add")}</Text>
            </Pressable>
          </View>
          <Text style={[s.helperText,{color:c.muted,marginTop:12}]}>{L("सुझाव: बड़े गोले को देर तक दबाने से भी यह खुलता है।","Tip: long-press the big circle to open this too.")}</Text>
        </Pressable>
      </Pressable>
    </Modal>
    <Modal transparent visible={naamOpen} animationType="slide" onRequestClose={()=>setNaamOpen(false)}>
      <Pressable accessibilityLabel={L("बंद करें","Close")} onPress={()=>setNaamOpen(false)} style={{flex:1,backgroundColor:"rgba(0,0,0,0.5)",justifyContent:"flex-end"}}>
        <Pressable onPress={()=>{}} style={{backgroundColor:c.surface,borderTopLeftRadius:26,borderTopRightRadius:26,padding:18,paddingBottom:28,maxHeight:"85%"}}>
          <Text accessibilityRole="header" style={{color:c.ink,fontSize:19,fontWeight:"800",marginBottom:2}}>{L("कौन सा नाम जपना है?","Which name would you like to chant?")}</Text>
          <Text style={{color:c.muted,fontSize:12,marginBottom:12}}>{L("आपका कुल जाप, लक्ष्य और क्रम सब नामों के साथ गिना जाता है।","Your total jap, goal and streak count all names together.")}</Text>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {NAAMS.map(n=>{
              const selected=data.naam===n.id;
              const shown=n.id==="custom"?naamInfo("custom",customDraft||data.customNaam,data.language):naamInfo(n.id,"",data.language);
              return <View key={n.id}>
                <Pressable accessibilityRole="radio" accessibilityState={{selected}} accessibilityLabel={n.id==="custom"?L("अपना नाम","Your own name"):n.english} onPress={()=>{
                  if(n.id==="custom"){
                    const text=cleanCustomNaam(customDraft||data.customNaam);
                    if(!text)return;
                    setData(d=>({...d,naam:"custom",customNaam:text}));
                  }else setData(d=>({...d,naam:n.id}));
                  setNaamOpen(false);
                }} style={{flexDirection:"row",alignItems:"center",paddingVertical:12,paddingHorizontal:12,borderRadius:16,marginBottom:6,borderWidth:1,borderColor:selected?c.gold:c.line,backgroundColor:selected?c.soft:"transparent"}}>
                  <View style={{width:46,height:46,borderRadius:14,backgroundColor:"#24214D",alignItems:"center",justifyContent:"center",marginRight:12}}><Text numberOfLines={1} adjustsFontSizeToFit style={{color:GOLD,fontSize:shown.mark.length>3?12:16,paddingHorizontal:2}}>{shown.mark}</Text></View>
                  <View style={{flex:1}}>
                    <Text style={{color:c.ink,fontWeight:"800",fontSize:15}}>{n.id==="custom"?L("अपना नाम / मंत्र","Your own name / mantra"):shown.title}</Text>
                    <Text style={{color:c.muted,fontSize:12}}>{n.id==="custom"?L("जो भी नाम आप जपना चाहें","Any name you wish to chant"):data.language==="en"?shown.tag:n.tag+"  ·  "+n.english}</Text>
                  </View>
                  {selected&&<Text style={{color:c.gold,fontSize:18,fontWeight:"900"}}>✓</Text>}
                </Pressable>
                {n.id==="custom"&&<TextInput value={customDraft} onChangeText={setCustomDraft} maxLength={CUSTOM_MAX} placeholder={L("जैसे: साईं राम, वाहे गुरु…","e.g. Sai Ram, Waheguru…")} placeholderTextColor={c.muted} accessibilityLabel={L("अपना नाम लिखें","Type your own name")} style={{borderWidth:1,borderColor:c.line,borderRadius:14,paddingHorizontal:14,paddingVertical:10,color:c.ink,marginBottom:10,fontSize:16}}/>}
              </View>;
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
    <Modal visible={!data.onboardingComplete} animationType="fade" onRequestClose={()=>{}}>
      <SafeAreaView style={{flex:1,backgroundColor:night.bg,justifyContent:"center",padding:24}}>
        <LinearGradient colors={["#10172C","#24214D","#69412F"]} style={{borderRadius:28,padding:24}}>
          <Text style={{fontSize:30,color:GOLD,textAlign:"center"}}>{L("श्री राम","Shri Ram")}</Text>
          <Text accessibilityRole="header" style={[s.authTitle,{textAlign:"center",marginTop:12}]}>{t(data.language,"onboardingTitle")}</Text>
          <Text style={[s.authCopy,{marginBottom:18}]}>{t(data.language,"onboardingBody")}</Text>
          <Text style={[s.settingLabel,{color:"#FFF8ED"}]}>{t(data.language,"language")}</Text>
          <View style={s.chipsRow}><Chip label="हिन्दी" active={data.language==="hi"} onPress={()=>setData(d=>({...d,language:"hi"}))}/><Chip label="English" active={data.language==="en"} onPress={()=>setData(d=>({...d,language:"en"}))}/></View>
          <Text style={[s.settingLabel,{color:"#FFF8ED"}]}>{L("कौन सा नाम जपेंगे?","Which name will you chant?")}</Text>
<View style={[s.chipsRow,{marginBottom:8}]}>{NAAMS.filter(n=>n.id!=="custom").map(n=><Chip key={n.id} label={shortNaam(n.id,data.language)} active={data.naam===n.id} onPress={()=>setData(d=>({...d,naam:n.id}))}/>)}</View>
<Text style={[s.settingLabel,{color:"#FFF8ED"}]}>{t(data.language,"malaSize")}</Text>
          <View style={s.chipsRow}>{([27,54,108,216] as const).map(n=><Chip key={n} label={String(n)} active={data.malaSize===n} onPress={()=>setData(d=>({...d,malaSize:n,beadIndex:d.todayJap%n,malasToday:Math.floor(d.todayJap/n)}))}/>)}</View>
          <Text style={[s.settingLabel,{color:"#FFF8ED"}]}>{t(data.language,"dailyGoal")}</Text>
          <View style={[s.settingRow,{marginBottom:22}]}>
            <Button label="−" small quiet onPress={()=>setData(d=>({...d,dailyGoal:Math.max(1,d.dailyGoal-1)}))}/>
            <Text style={{color:"#FFF8ED",fontWeight:"900",fontSize:20}}>{data.dailyGoal}</Text>
            <Button label="+" small quiet onPress={()=>setData(d=>({...d,dailyGoal:Math.min(100,d.dailyGoal+1)}))}/>
          </View>
          <Pressable accessibilityRole="button" onPress={()=>setData(d=>({...d,onboardingComplete:true}))} style={s.heroAction}><Text style={s.heroActionText}>{t(data.language,"finish")}</Text></Pressable>
        </LinearGradient>
      </SafeAreaView>
    </Modal>
    {renderHistoryModal()}
    {renderAchievementsModal()}
    <Modal transparent visible={japSummary!==null} animationType="fade" onRequestClose={()=>setJapSummary(null)}>
      <View style={s.celebrationBackdrop}>
        <LinearGradient colors={["#10172C","#29234E","#76513F"]} style={s.celebrationCard}>
          <Text style={s.completionEyebrow}>{L("जाप सत्र पूर्ण","Jap session complete")}</Text>
          <Text style={s.completionTitle}>{japSummary?naamInfo(japSummary.naam,data.customNaam,data.language).title:""} 🙏</Text>
          {japSummary&&(()=>{const sum=summarizeJapSession(japSummary,malaSize);return <View style={s.summaryGrid}>
            {[[en(sum.jap),L("जाप","jap")],[en(sum.malas),L("माला","malas")],[sum.activeSec>=60?formatDuration(sum.activeSec,data.language):sum.activeSec+L(" सेकंड"," sec"),L("समय","time")],[sum.perMin>0?String(sum.perMin):"—",L("जाप प्रति मिनट","jap per min")]].map(([v,l])=>
              <View key={l} style={s.summaryCell}><Text style={s.summaryValue}>{v}</Text><Text style={s.summaryLabel}>{l}</Text></View>)}
          </View>;})()}
          <Text style={s.completionNote}>{L("यह सत्र प्रगति में सहेजा गया है।","This session is saved in Progress.")}</Text>
          <Pressable onPress={()=>setJapSummary(null)} style={s.celebrationButton}><Text style={s.celebrationButtonText}>{L("जय श्री राम","Jai Shri Ram")}</Text></Pressable>
        </LinearGradient>
      </View>
    </Modal>
    <Modal transparent visible={meditationCompleted} animationType="fade" onRequestClose={()=>setMeditationCompleted(false)}>
      <View style={s.celebrationBackdrop}>
        <LinearGradient colors={["#10172C","#29234E","#76513F"]} style={s.celebrationCard}>
          <Text style={s.completionEyebrow}>{L("ध्यान पूर्ण हुआ","Meditation complete")}</Text>
          <Text style={s.completionTitle}>{L("शांति और स्मरण 🙏","Peace and remembrance 🙏")}</Text>
          <Text style={s.completionMantra}>{L("हरे राम हरे राम\nराम राम हरे हरे।\n\nहरे कृष्ण हरे कृष्ण\nकृष्ण कृष्ण हरे हरे॥","Hare Rama Hare Rama\nRama Rama Hare Hare\n\nHare Krishna Hare Krishna\nKrishna Krishna Hare Hare")}</Text>
          <Text style={s.completionNote}>{L("कुछ क्षण इस नाम-स्मरण के साथ शांत रहें।","Stay quiet for a few moments with this remembrance of the Name.")}</Text>
          <Pressable onPress={()=>setMeditationCompleted(false)} style={s.celebrationButton}><Text style={s.celebrationButtonText}>{L("जय श्री राम","Jai Shri Ram")}</Text></Pressable>
        </LinearGradient>
      </View>
    </Modal>
    <Modal transparent visible={celebration!==null} animationType="fade" onRequestClose={()=>setCelebration(null)}>
      <View style={s.celebrationBackdrop}>
        <LinearGradient colors={["#24214D","#58416D","#9B542F"]} style={s.celebrationCard}>
          <LottieView key={celebration===null?"five-thousand":String(celebration)} source={require("./assets/animations/jap-celebration.json")} autoPlay={!data.reduceMotion} loop={false} style={s.celebrationLottie}/>
          <Text style={s.celebrationOm}>{L("श्री राम","Shri Ram")}</Text>
          <Text style={s.celebrationEyebrow}>{celebrationKind==="day"?L("🏆 बड़ा दिन — नया बैज","🏆 Big day — new badge"):celebrationKind==="streak"?L("🔥 लगातार साधना","🔥 Unbroken practice"):L("नाम-स्मरण का सुंदर पड़ाव","A beautiful milestone of remembrance")}</Text>
          <Text style={s.celebrationTitle}>{L("जय श्री राम 🙏","Jai Shri Ram 🙏")}</Text>
          <Text style={s.celebrationNumber}>{celebration===null?"":en(celebration)}</Text>
          <Text style={s.celebrationBody}>{celebrationKind==="day"?L("जाप आज एक ही दिन में!","jap in a single day!"):celebrationKind==="streak"?L("दिन का लगातार क्रम","day streak"):L("कुल जाप पूरे हुए","total jap completed")}</Text>
          <Text style={s.celebrationMessage}>{L("एक-एक नाम से मन को प्रभु-स्मरण की ओर लौटाते रहें। आपकी साधना मंगलमय हो।","Keep returning the mind to God, one name at a time. May your sadhana be blessed.")}</Text>
          <Pressable onPress={()=>setCelebration(null)} style={s.celebrationButton}><Text style={s.celebrationButtonText}>{L("राम नाम जारी रखें","Continue chanting")}</Text></Pressable>
        </LinearGradient>
      </View>
    </Modal>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  topbar:{flexDirection:"row",alignItems:"center",gap:11,marginBottom:16},
  brandMark:{width:42,height:42,borderRadius:15,backgroundColor:"#24214D",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#B98C52",overflow:"hidden"},
  brandLottie:{position:"absolute",width:66,height:66,opacity:0.85},
  brandRam:{fontSize:16,color:GOLD,fontWeight:"900"},
  authBrandRam:{fontSize:27,color:GOLD,fontWeight:"900"},
  brandTitle:{fontSize:17,fontWeight:"800"},
  brandSubtitle:{fontSize:11,marginTop:2,fontWeight:"500"},
  streakPill:{paddingHorizontal:12,paddingVertical:8,borderRadius:16,borderWidth:1,flexDirection:"row",alignItems:"center",gap:6},
  welcomeRow:{flexDirection:"row",alignItems:"flex-end",justifyContent:"space-between",marginBottom:13},
  greeting:{fontSize:13},dateLine:{fontSize:15,fontWeight:"800",marginTop:3},
  mantraTag:{fontSize:11,fontWeight:"700",letterSpacing:.4,paddingBottom:2},
  hero:{borderRadius:28,padding:19,overflow:"hidden",marginBottom:18,borderWidth:1,borderColor:"rgba(255,255,255,0.13)"},
  heroGlowOne:{position:"absolute",width:230,height:230,borderRadius:120,backgroundColor:"rgba(230,173,99,0.12)",top:85,left:-90},
  heroGlowTwo:{position:"absolute",width:180,height:180,borderRadius:100,backgroundColor:"rgba(143,130,220,0.12)",right:-70,bottom:10},
  heroTop:{flexDirection:"row",alignItems:"flex-start",justifyContent:"space-between"},
  heroEyebrow:{color:"#E8C88E",fontSize:9,fontWeight:"800",letterSpacing:2},
  heroHeading:{color:"#FFF8ED",fontSize:21,fontWeight:"800",marginTop:5},
  liveBadge:{flexDirection:"row",alignItems:"center",gap:6,paddingHorizontal:9,paddingVertical:6,borderRadius:12,backgroundColor:"rgba(255,255,255,0.1)",borderWidth:1,borderColor:"rgba(255,255,255,0.14)"},
  liveDot:{width:6,height:6,borderRadius:5,backgroundColor:"#A6D9A7"},
  liveText:{color:"#E8E8F0",fontSize:8,fontWeight:"800",letterSpacing:1},
  heroInstruction:{color:"rgba(255,248,237,0.68)",fontSize:12,marginTop:8},
  malaWrap:{width:250,height:250,alignSelf:"center",marginTop:8,marginBottom:7,alignItems:"center",justifyContent:"center"},
  malaBeadOrbit:{position:"absolute",width:250,height:250},
  malaBead:{position:"absolute",borderRadius:8,borderWidth:1,alignItems:"center",justifyContent:"center",shadowColor:"#3E2415",shadowOpacity:0.48,shadowRadius:3,elevation:3},
  malaBeadGloss:{position:"absolute",left:1.2,top:1.1,width:3.2,height:2.5,borderRadius:3,backgroundColor:"#F0C99B",transform:[{rotate:"-28deg"}]},
  malaGuruBead:{position:"absolute",left:115,top:6,width:20,height:20,borderRadius:10,backgroundColor:"#D9A441",borderWidth:1.5,borderColor:"#FFE3A3",shadowColor:"#7A4A10",shadowOpacity:0.6,shadowRadius:5,elevation:5},
  malaGuruBeadHighlight:{width:6,height:6,borderRadius:3,backgroundColor:"#FFF3CF",position:"absolute",left:4,top:3},
  malaTap:{width:168,height:168,borderRadius:100,backgroundColor:"rgba(13,20,48,0.72)",borderWidth:1,borderColor:"rgba(246,200,121,0.42)",alignItems:"center",justifyContent:"center",shadowColor:"#000",shadowOpacity:.35,shadowRadius:22,elevation:8},
  malaTapHint:{fontSize:10,color:"rgba(255,248,237,0.66)",letterSpacing:1.2,fontWeight:"700"},
  malaRam:{fontSize:51,color:"#F8CE86",lineHeight:66},
  malaNumber:{fontSize:20,color:"#FFF7E9",fontWeight:"800",marginTop:1},
  malaDenom:{fontSize:11,color:"rgba(255,248,237,0.58)",fontWeight:"500"},
  heroBottom:{flexDirection:"row",justifyContent:"space-around",alignItems:"center",borderTopWidth:1,borderBottomWidth:1,borderColor:"rgba(255,255,255,0.13)",paddingVertical:12,marginTop:4},
  heroMetric:{color:"#FFF6E9",fontSize:18,fontWeight:"800",textAlign:"center"},
  heroMetricSub:{color:"rgba(255,248,237,0.62)",fontSize:9,marginTop:2,textAlign:"center"},
  heroDivider:{height:30,width:1,backgroundColor:"rgba(255,255,255,0.15)"},
  heroAction:{backgroundColor:"#F3C879",paddingVertical:13,borderRadius:15,alignItems:"center",marginTop:13},
  heroActionText:{color:"#282044",fontWeight:"900",fontSize:14},
  undoLink:{alignItems:"center",paddingTop:12},
  undoText:{color:"rgba(255,248,237,0.65)",fontSize:11},
  sectionRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:10,marginTop:2},
  sectionTitle:{fontSize:18,fontWeight:"800"},
  sectionSub:{fontSize:12,marginTop:3},
  percentLabel:{fontSize:18,fontWeight:"900"},
  card:{borderRadius:24,padding:18,marginBottom:14,borderWidth:1,elevation:2,shadowColor:"#15203A",shadowOpacity:.07,shadowRadius:16,shadowOffset:{width:0,height:6}},
  row:{flexDirection:"row",justifyContent:"space-around",alignItems:"center",gap:8,marginVertical:8},
  goalTop:{flexDirection:"row",justifyContent:"space-between",alignItems:"center"},
  goalValue:{fontSize:27,fontWeight:"900"},
  goalOf:{fontSize:15,fontWeight:"500"},
  muted:{fontSize:12,marginTop:3},
  goalIcon:{width:40,height:40,borderRadius:14,alignItems:"center",justifyContent:"center"},
  progressTrack:{height:9,borderRadius:10,overflow:"hidden",marginTop:15,marginBottom:10},
  progressFill:{height:"100%",borderRadius:10},
  goalControls:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:2},
  goalMalaLabel:{fontSize:13,fontWeight:"800"},
  helperText:{fontSize:11,lineHeight:18,marginTop:9},
  button:{backgroundColor:"#E9A354",paddingHorizontal:15,paddingVertical:12,borderRadius:13,alignItems:"center",justifyContent:"center"},
  buttonSmall:{paddingHorizontal:16,paddingVertical:9},
  buttonText:{fontWeight:"800",fontSize:14},
  dohaCard:{borderRadius:23,padding:19,borderWidth:1,marginBottom:10},
  dohaQuote:{fontSize:40,lineHeight:40,fontWeight:"900"},
  dohaText:{fontFamily:"Tiro",fontSize:19,lineHeight:35,marginVertical:6},
  dohaSource:{fontSize:11,marginTop:10},
  dohaFooter:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:8},
  nextDoha:{paddingHorizontal:13,paddingVertical:9,borderRadius:12,backgroundColor:"rgba(207,153,81,0.18)"},
  meditationBanner:{borderRadius:21,padding:15,flexDirection:"row",alignItems:"center",gap:12},
  bannerIcon:{width:43,height:43,borderRadius:14,backgroundColor:"rgba(255,255,255,0.14)",alignItems:"center",justifyContent:"center"},
  bannerTitle:{fontSize:15,color:"#FFF8ED",fontWeight:"800"},
  bannerSub:{fontSize:10,color:"rgba(255,248,237,0.75)",marginTop:4},
  bannerArrow:{color:"#FFF4E4",fontSize:23},
  targetHero:{padding:22,borderRadius:27,marginBottom:16,overflow:"hidden"},
  targetEyebrow:{fontSize:9,fontWeight:"800",letterSpacing:1.9,color:"#E9CD98"},
  targetNumber:{fontSize:48,fontWeight:"900",color:"#FFF8ED",marginTop:12},
  progressTrackDark:{height:10,borderRadius:9,backgroundColor:"rgba(255,255,255,0.16)",overflow:"hidden",marginTop:8},
  targetSub:{color:"rgba(255,248,237,0.83)",fontSize:13,marginTop:12,fontWeight:"700"},
  targetQuote:{color:"rgba(255,248,237,0.6)",fontSize:12,marginTop:12},
  metricGrid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",rowGap:10,marginBottom:12},
  metricCard:{width:"48.5%",marginBottom:0},
  metricLabel:{fontSize:11,fontWeight:"600"},
  metricValue:{fontSize:22,fontWeight:"900",marginTop:8},
  metricUnit:{fontSize:10,marginTop:1},
  projectionNumber:{fontSize:29,fontWeight:"900"},
  notice:{borderRadius:15,padding:13,flexDirection:"row",alignItems:"center",gap:10,marginTop:14},
  meditationHero:{borderRadius:28,padding:20,alignItems:"center",marginBottom:15},
  meditationHeading:{fontSize:27,fontWeight:"800",color:"#FFF8ED",marginTop:12},
  meditationSub:{color:"rgba(255,248,237,0.68)",fontSize:12,marginTop:4},
  timerRingOuter:{width:222,height:222,borderRadius:120,borderWidth:1,borderColor:"rgba(246,200,121,0.22)",alignItems:"center",justifyContent:"center",marginVertical:18,overflow:"visible"},
  breathingLottie:{position:"absolute",width:292,height:292,opacity:0.88},
  timerRingMiddle:{width:195,height:195,borderRadius:100,borderWidth:2,borderColor:"rgba(246,200,121,0.42)",alignItems:"center",justifyContent:"center"},
  timerRingInner:{width:170,height:170,borderRadius:90,backgroundColor:"rgba(10,16,40,0.35)",alignItems:"center",justifyContent:"center"},
  timerText:{fontSize:43,fontWeight:"300",color:"#FFF8ED",fontVariant:["tabular-nums"]},
  timerCaption:{fontSize:9,color:"#E9CD98",letterSpacing:2,marginTop:2,fontWeight:"800"},
  durationTitle:{fontSize:13,color:"#FFF8ED",fontWeight:"800",marginBottom:11},
  durationGrid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"center",gap:8},
  durationButton:{width:"22%",paddingVertical:10,borderRadius:13,alignItems:"center",backgroundColor:"rgba(255,255,255,0.1)",borderWidth:1,borderColor:"rgba(255,255,255,0.13)"},
  durationSelected:{backgroundColor:"#F4CB80",borderColor:"#F4CB80"},
  durationText:{fontSize:16,fontWeight:"900",color:"#FFF8ED"},
  durationUnit:{fontSize:9,color:"rgba(255,248,237,0.7)",marginTop:1},
  beginButton:{backgroundColor:"#F4CB80",paddingVertical:14,paddingHorizontal:24,borderRadius:15,alignItems:"center",marginTop:16,flex:1},
  beginButtonText:{color:"#251D42",fontWeight:"900",fontSize:14},
  pauseButton:{backgroundColor:"rgba(255,255,255,0.15)",paddingVertical:14,paddingHorizontal:24,borderRadius:15,alignItems:"center",flex:1},
  pauseText:{color:"#FFF8ED",fontWeight:"800"},
  stopButton:{backgroundColor:"rgba(255,160,130,0.16)",paddingVertical:14,paddingHorizontal:20,borderRadius:15,alignItems:"center",flex:1},
  stopText:{color:"#FFD7C8",fontWeight:"800"},
  timerFootnote:{fontSize:10,color:"rgba(255,248,237,0.52)",textAlign:"center",lineHeight:16,marginTop:13},
  historyRow:{flexDirection:"row",alignItems:"center",paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:"#D8D0C5",gap:10},
  historyIcon:{width:34,height:34,borderRadius:12,alignItems:"center",justifyContent:"center"},
  historyTitle:{fontSize:13,fontWeight:"800"},
  historySub:{fontSize:10,marginTop:3},
  historyDuration:{fontSize:18,fontWeight:"900"},
  ringsCard:{borderRadius:24,borderWidth:1,padding:19,marginBottom:14},
  ringPair:{flexDirection:"row",justifyContent:"space-around",marginBottom:10},
  activityPct:{fontSize:24,fontWeight:"800"},
  activityLabel:{fontSize:11,fontWeight:"800",marginTop:2},
  activityValue:{fontSize:10,marginTop:2},
  chart:{height:170,flexDirection:"row",alignItems:"flex-end",justifyContent:"space-around",gap:6,paddingTop:12},
  barColumn:{flex:1,height:155,alignItems:"center",justifyContent:"flex-end"},
  barValue:{fontSize:8,marginBottom:5},
  barTrack:{height:110,width:"72%",borderRadius:9,justifyContent:"flex-end",overflow:"hidden"},
  barFill:{width:"100%",borderRadius:9},
  barDay:{fontSize:9,marginTop:6},
  bestValue:{fontSize:35,fontWeight:"900"},
  noteInput:{minHeight:110,borderWidth:1,borderRadius:16,padding:13,textAlignVertical:"top",fontSize:15,lineHeight:25},
  dayRow:{paddingVertical:11,borderBottomWidth:StyleSheet.hairlineWidth,flexDirection:"row",alignItems:"center"},
  notePreview:{fontSize:11,marginTop:5,lineHeight:17},
  settingLabel:{fontSize:13,fontWeight:"800",marginTop:12,marginBottom:8},
  settingRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
  settingValue:{fontWeight:"900",fontSize:16},
  chipsRow:{flexDirection:"row",flexWrap:"wrap",gap:8},
  chip:{borderWidth:1,paddingHorizontal:15,paddingVertical:9,borderRadius:13},
  settingToggle:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingVertical:13,borderBottomWidth:1},
  togglePill:{paddingHorizontal:13,paddingVertical:6,borderRadius:12},
  photoPreview:{width:"100%",height:180,resizeMode:"contain",borderRadius:16,marginVertical:8},
  photoPlaceholder:{height:100,borderRadius:16,borderWidth:1,borderStyle:"dashed",alignItems:"center",justifyContent:"center",gap:5},
  voiceIntro:{fontSize:11,fontWeight:"900",letterSpacing:.4},
  voiceCardTop:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:8},
  voiceType:{fontSize:10,fontWeight:"900",letterSpacing:.3},
  voiceIndex:{fontSize:10},
  voiceVerse:{fontFamily:"Tiro",fontSize:18,lineHeight:34,marginTop:4},
  voiceMeaning:{fontSize:12,lineHeight:20,marginTop:10},
  premanandPhotoCard:{width:205,borderRadius:18,borderWidth:1,padding:10},
  premanandPhoto:{width:"100%",height:190,borderRadius:13,resizeMode:"cover",backgroundColor:"#2C294E"},
  completionEyebrow:{fontSize:11,color:"#F5DCA8",letterSpacing:1.6,fontWeight:"800",marginTop:12},
  completionTitle:{fontSize:25,color:"#FFF8ED",fontWeight:"900",marginTop:12},
  completionMantra:{fontFamily:"Tiro",fontSize:22,lineHeight:43,color:"#F8D89D",textAlign:"center",marginTop:24},
  completionNote:{fontSize:12,lineHeight:21,color:"rgba(255,248,237,0.75)",textAlign:"center",marginTop:18},
  celebrationBackdrop:{flex:1,backgroundColor:"rgba(4,7,18,0.78)",alignItems:"center",justifyContent:"center",padding:24},
  journeyLinks:{flexDirection:"row",gap:12,marginBottom:14},
  journeyLink:{flex:1,flexDirection:"row",alignItems:"center",gap:10,padding:14,borderRadius:20,borderWidth:1},
  journeyLinkTitle:{fontSize:15,fontWeight:"700"},
  journeyLinkSub:{fontSize:12,marginTop:1},
  modalHeader:{flexDirection:"row",alignItems:"center",paddingHorizontal:16,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth},
  achIcon:{width:36,height:36,borderRadius:18,alignItems:"center",justifyContent:"center",marginRight:12},
  achTrack:{height:6,borderRadius:3,overflow:"hidden"},
  achFill:{height:6,borderRadius:3},
  sessionRow:{flexDirection:"row",alignItems:"center",paddingVertical:10,borderTopWidth:StyleSheet.hairlineWidth},
  sessionStart:{flexDirection:"row",alignItems:"center",alignSelf:"center",gap:7,marginTop:4,marginBottom:10,paddingVertical:9,paddingHorizontal:16,borderRadius:999,borderWidth:1},
  sessionStartText:{fontSize:14,fontWeight:"700"},
  sessionBar:{flexDirection:"row",alignItems:"center",gap:10,marginTop:4,marginBottom:10,paddingVertical:8,paddingHorizontal:14,borderRadius:18,borderWidth:1},
  sessionDot:{width:10,height:10,borderRadius:5},
  sessionClock:{fontSize:20,fontWeight:"700",fontVariant:["tabular-nums"]},
  sessionSub:{fontSize:12,fontWeight:"600"},
  sessionBtn:{width:40,height:40,borderRadius:20,borderWidth:1,alignItems:"center",justifyContent:"center"},
  summaryGrid:{flexDirection:"row",flexWrap:"wrap",justifyContent:"center",marginVertical:14,width:"100%"},
  summaryCell:{width:"50%",alignItems:"center",paddingVertical:10},
  summaryValue:{color:"#FFF8ED",fontSize:26,fontWeight:"700"},
  summaryLabel:{color:"rgba(255,248,237,0.72)",fontSize:12,fontWeight:"600",marginTop:2},
  celebrationCard:{width:"100%",maxWidth:360,borderRadius:28,padding:24,alignItems:"center",borderWidth:1,borderColor:"#EAC47C"},
  celebrationLottie:{width:210,height:150,marginTop:-8,marginBottom:-10},
  celebrationOm:{fontSize:25,color:GOLD,fontWeight:"900"},
  celebrationEyebrow:{fontSize:10,color:"#F5DCA8",letterSpacing:1.1,marginTop:8},
  celebrationTitle:{fontSize:25,color:"#FFF8ED",fontWeight:"900",marginTop:12},
  celebrationNumber:{fontSize:42,color:GOLD,fontWeight:"900",marginTop:8},
  celebrationBody:{fontSize:14,color:"#FFF8ED"},
  celebrationMessage:{fontSize:13,lineHeight:23,textAlign:"center",color:"rgba(255,248,237,0.78)",marginTop:14},
  celebrationButton:{marginTop:20,backgroundColor:"#F4CB80",borderRadius:15,paddingVertical:14,paddingHorizontal:22,width:"100%",alignItems:"center"},
  celebrationButtonText:{color:"#251D42",fontWeight:"900",fontSize:14},
  authGate:{flex:1,alignItems:"center",justifyContent:"center",padding:26},
  authBrandMark:{width:78,height:78,borderRadius:26,borderWidth:1.5,borderColor:"#D9AD61",backgroundColor:"rgba(255,255,255,0.06)",alignItems:"center",justifyContent:"center",marginBottom:16},
  authTitle:{fontSize:28,color:"#FFF7E9",fontWeight:"800"},
  authSubtitle:{fontSize:9,color:"#E7C68E",letterSpacing:2.4,marginTop:5,marginBottom:28},
  authCard:{width:"100%",maxWidth:400,borderRadius:24,padding:20,backgroundColor:"rgba(255,255,255,0.09)",borderWidth:1,borderColor:"rgba(246,200,121,0.28)"},
  authWelcome:{fontSize:21,color:"#FFF7E9",fontWeight:"800",textAlign:"center"},
  authCopy:{fontSize:13,lineHeight:23,color:"rgba(255,248,237,0.77)",textAlign:"center",marginTop:10},
  googleSignInButton:{minHeight:54,marginTop:22,backgroundColor:"#FFF",borderRadius:14,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:12,paddingHorizontal:16},
  googleG:{width:28,height:28,borderRadius:14,backgroundColor:"#F4F6FA",alignItems:"center",justifyContent:"center"},
  googleSignInText:{fontSize:15,fontWeight:"800",color:"#252A34"},
  authSetupNotice:{marginTop:20,padding:14,borderRadius:14,backgroundColor:"rgba(244,203,128,0.12)",borderWidth:1,borderColor:"rgba(244,203,128,0.3)"},
  authSetupTitle:{fontSize:15,fontWeight:"800",color:"#F4CB80",textAlign:"center"},
  authError:{color:"#FFC1B8",fontSize:12,lineHeight:19,textAlign:"center",marginTop:14},
  authFootnote:{color:"rgba(255,248,237,0.6)",fontSize:10,lineHeight:17,textAlign:"center",marginTop:18},
  authFooter:{fontSize:13,color:"#E8C88E",marginTop:22},
  accountHeader:{flexDirection:"row",alignItems:"center",gap:10},
  accountAvatar:{width:42,height:42,borderRadius:15,alignItems:"center",justifyContent:"center"},
  syncBadge:{paddingHorizontal:9,paddingVertical:6,borderRadius:10},
  deleteAccountButton:{paddingVertical:12,alignItems:"center",borderTopWidth:1,borderTopColor:"#E9DCD5",marginTop:10},
  deleteAccountText:{fontSize:12,fontWeight:"800",color:"#B44242"},
  footerNote:{textAlign:"center",fontSize:12,marginVertical:10},
  bottomNav:{flexDirection:"row",borderTopWidth:1,paddingHorizontal:7,paddingTop:7,paddingBottom:5},
  heroPill:{paddingVertical:10,paddingHorizontal:16,borderRadius:999,borderWidth:1,borderColor:"rgba(255,248,237,0.35)",backgroundColor:"rgba(255,248,237,0.08)"},
  navItem:{flex:1,alignItems:"center",justifyContent:"center",gap:3,minWidth:0},
  navIconWrap:{width:40,height:30,borderRadius:11,alignItems:"center",justifyContent:"center"},
  navSymbol:{fontSize:19},
  pressed:{opacity:0.82,transform:[{scale:0.97}]},
  heroActions:{flexDirection:"row",gap:8,marginTop:16},
  heroAction2:{flex:1,alignItems:"center",justifyContent:"center",gap:4,paddingVertical:11,borderRadius:16,borderWidth:1,borderColor:"rgba(255,248,237,0.22)",backgroundColor:"rgba(255,248,237,0.07)"},
  heroAction2Text:{color:"#FFF8ED",fontSize:12,fontWeight:"600"},
  navLabel:{fontSize:11},
});
