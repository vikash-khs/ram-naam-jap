import React, {useEffect, useMemo, useRef, useState} from "react";
import {
  Alert, Animated, AppState, Easing, Image, LayoutAnimation, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput,
  UIManager, Vibration, View, useColorScheme
} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import LottieView from "lottie-react-native";
import {SafeAreaProvider, SafeAreaView} from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import {useFonts} from "expo-font";
import {TiroDevanagariHindi_400Regular} from "@expo-google-fonts/tiro-devanagari-hindi";
import {StatusBar} from "expo-status-bar";
import {activateKeepAwakeAsync,deactivateKeepAwake} from "expo-keep-awake";
import {AppData, DayRecord, Session, initialData, loadData, saveData} from "./core/storage";
import {dayKey, en, milestoneCrossings, targetStats, MALA, shiftReminderTime, formatClock, lastNDays, heatLevel, WEEKDAY_HI, longestStreak, averageActive, GOAL_PRESETS, clampGoal, malasRemaining} from "./core/calculations";
import {mergeSadhanaData} from "./core/cloudMerge";
import {firebaseConfigured, auth, signInWithGoogle, signOutFromGoogle, reauthenticateWithGoogle, deleteSignedInUser} from "./services/firebase";
import {googleAuthErrorMessage} from "./core/googleAuthMessages";
import {loadCloudData, syncCloudData, deleteCloudData, getAccountDeletionMarker, clearAccountDeletionMarker, watchAccountDeletion} from "./services/cloudSync";
import {clearData} from "./core/storage";
import {t} from "./core/i18n";
import {NAAMS, naamInfo, centerFontSize, bumpNaam, cleanCustomNaam, CUSTOM_MAX} from "./core/naams";
import AlwaysOnJap from "./components/AlwaysOnJap";
import {onAuthStateChanged, type User} from "firebase/auth";
import {useNetInfo} from "@react-native-community/netinfo";
import {prepareNotifications, scheduleBell, cancelBell, scheduleDailyReminder, cancelDailyReminder} from "./core/notifications";
import dohas from "./data/dohas.json";
import premanandTeachings from "./data/premanand-teachings.json";
import premanandPhotos from "./data/premanand-photos.json";

const GOLD="#F6C879";
const SAFFRON="#E87932";
const durations=[12,24,48,60,120,240,360];
type Running={start:number;planned:number;pausedAt:number|null;elapsedBefore:number};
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
  const [ready,setReady]=useState(false);
  const [tab,setTab]=useState("साधना");
  const [aod,setAod]=useState(false);
  const [progressView,setProgressView]=useState<"journey"|"sankalp">("journey");
  const [naamOpen,setNaamOpen]=useState(false);
  const [customDraft,setCustomDraft]=useState("");
  const [session,setSession]=useState<Running|null>(null);
  const [now,setNow]=useState(Date.now());
  const [medChoice,setMedChoice]=useState(24);
  const [celebration,setCelebration]=useState<number|null>(null);
  const [meditationCompleted,setMeditationCompleted]=useState(false);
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
  const [fontsLoaded]=useFonts({Tiro:TiroDevanagariHindi_400Regular});
  const dark=data.theme==="dark"||(data.theme==="system"&&scheme==="dark");
  const basePalette=dark?night:light;
  const c=data.highContrast?{...basePalette,muted:dark?"#D6DFEE":"#514B58"}:basePalette;
  const info=naamInfo(data.naam,data.customNaam);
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
    if(on)void activateKeepAwakeAsync("jap-screen").catch(()=>{});
    return()=>{void deactivateKeepAwake("jap-screen");};
  },[data.keepAwake,tab,aod,ready]);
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

  useEffect(()=>{(async()=>{
    const loaded=await loadData(initialData(dayKey(new Date())));
    setData(loaded);setReady(true);await prepareNotifications();
  })()},[]);
  useEffect(()=>{
    if(!ready)return;
    (async()=>{
      try{
        if(data.reminderEnabled)await scheduleDailyReminder(data.reminderHour,data.reminderMinute,data.language,info.title);
        else await cancelDailyReminder();
      }catch{}
    })();
  },[ready,data.reminderEnabled,data.reminderHour,data.reminderMinute,data.language,info.title]);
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
            Alert.alert("खाता पहले ही हटाया जा चुका है","यह Google खाता हटाया गया था। पुराना ऑफलाइन डेटा भी मिटा दिया गया है।");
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
          Alert.alert("खाता हटाया गया","यह Google खाता दूसरे डिवाइस से हटाया गया है। इस फ़ोन का ऑफलाइन जाप डेटा भी मिटा दिया गया।");
        }catch{
          setSyncStatus("pending");
          setSyncNote("खाता हटाया गया है। इस फ़ोन का स्थानीय डेटा साफ करने के लिए पुनः खोलें।");
        }finally{remoteDeletionRef.current=false;}
      })();
    });
  },[authUser?.uid,authReady]);
  // First Google login claims the old unowned local history. Later logins load
  // only that UID's local copy, then merge it with the same UID's Firestore data.
  useEffect(()=>{
    if(!ready||!authReady||!authUser)return;
    let cancelled=false;
    const uid=authUser.uid;
    setDataOwnerUid(null);
    setCloudBaselineUid(null);
    (async()=>{
      const local=await loadData(initialData(dayKey(new Date())),uid);
      if(cancelled)return;
      setData(local);
      setDataOwnerUid(uid);
      if(!online){
        setSyncStatus("pending");
        setSyncNote("इंटरनेट मिलने पर आपका डेटा क्लाउड से मिलाया जाएगा।");
        return;
      }
      setSyncStatus("syncing");
      try{
        const cloud=await loadCloudData(uid);
        const merged=cloud?mergeSadhanaData(local,cloud):local;
        await saveData(merged,uid);
        if(cancelled)return;
        setData(merged);
        await syncCloudData(uid,authUser,merged);
        if(cancelled)return;
        setCloudBaselineUid(uid);
        setSyncStatus("synced");
        setSyncNote("");
      }catch{
        if(cancelled)return;
        setSyncStatus("pending");
        setSyncNote("क्लाउड सिंक लंबित है। Firebase project और Firestore Rules जाँचें, फिर Sync now दबाएँ।");
      }
    })().catch(()=>{
      if(!cancelled){
        setSyncStatus("pending");
        setSyncNote("स्थानीय जाप सुरक्षित है। क्लाउड सिंक के लिए पुनः प्रयास करें।");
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
        setSyncNote("जाप इस फ़ोन में सुरक्षित है; इंटरनेट मिलने पर क्लाउड सिंक फिर होगा।");
      }
    },1600);
    return()=>clearTimeout(timer);
  },[data,ready,authUser?.uid,dataOwnerUid,cloudBaselineUid,online]);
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
        const old:DayRecord={date:d.todayKey,jap:d.todayJap,malas:d.malasToday,note:d.note,milestones:[]};
        const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);
        const streak=d.lastActive===dayKey(yesterday)?d.streak:0;
        return {...d,todayKey:key,todayJap:0,malasToday:0,note:"",streak,days:{...d.days,[d.todayKey]:old}};
      });
    }
  },[now,ready,data.todayKey]);

  const handleGoogleLogin=async()=>{
    setAuthError("");
    if(!firebaseConfigured){setAuthError("Firebase project details अभी जोड़े नहीं गए हैं। FIREBASE_SETUP.md के चरण पूरे करें।");return;}
    setSignInBusy(true);
    try{await signInWithGoogle();}
    catch(error){setAuthError(googleAuthErrorMessage(error));}
    finally{setSignInBusy(false);}
  };
  const handleGoogleSignOut=async()=>{
    try{await saveData(data,authUser?.uid);await signOutFromGoogle();setSyncStatus("pending");}
    catch(error){Alert.alert("Sign out नहीं हुआ",error instanceof Error?error.message:"कृपया पुनः प्रयास करें।");}
  };
  const handleDeleteAccount=()=>{
    if(!authUser)return;
    Alert.alert(
      "खाता और डेटा स्थायी रूप से हटाएँ?",
      "आपका Cloud Firestore जाप इतिहास, ध्यान सत्र, प्रोफ़ाइल और इस फ़ोन की इस Google खाते वाली कॉपी हट जाएगी। यह वापस नहीं किया जा सकेगा।",
      [
        {text:"रद्द करें",style:"cancel"},
        {text:"स्थायी रूप से हटाएँ",style:"destructive",onPress:()=>{void (async()=>{
          deletingAccountRef.current=true;
          try{
            // Fresh Google authentication happens before deleting any user data.
            await reauthenticateWithGoogle(authUser);
            await deleteCloudData(authUser.uid);
            await deleteSignedInUser(authUser);
            await clearData(authUser.uid);
            setData(initialData(dayKey(new Date())));
            setDataOwnerUid(null);
            Alert.alert("खाता हटा दिया गया","आपका Google खाता, Cloud Data और इस फ़ोन की स्थानीय कॉपी हटा दी गई है।");
          }catch(error){
            deletingAccountRef.current=false;
            Alert.alert("खाता नहीं हटाया गया",googleAuthErrorMessage(error));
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
      const end=Date.now();
      const done:Session={id:String(end),start:session.start,end,planned:session.planned,minutes:session.planned};
      setData(d=>({...d,sessions:[done,...d.sessions]}));
      if(data.vibration)Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSession(null);
      setMeditationCompleted(true);
    }
  },[remainingMs,session]);

  const tap=()=>{
    const crossed=milestoneCrossings(data.totalJap,data.totalJap+1);
    const malaCompletes=data.beadIndex===(data.malaSize||108)-1;
    setData(d=>{
      const firstToday=d.lastActive!==d.todayKey;
      const previous=new Date();previous.setDate(previous.getDate()-1);
      const streak=firstToday?(d.lastActive===dayKey(previous)?d.streak+1:1):d.streak;
      let note=d.note;
      crossed.forEach(n=>note+=(note?"\\n":"")+"🙏 "+en(n)+" कुल जाप पूर्ण — "+dayKey(new Date()));
      const next=d.beadIndex+1;
      return {
        ...d,
        totalJap:d.totalJap+1,
        todayJap:d.todayJap+1,
        naamTotals:bumpNaam(d.naamTotals||{},d.naam,1),
        lastNaam:d.naam,
        beadIndex:next>=(d.malaSize||MALA)?0:next,
        malasToday:next>=(d.malaSize||MALA)?d.malasToday+1:d.malasToday,
        streak,
        lastActive:d.todayKey,
        note,
        dohaIndex:d.dohaIndex+(next>=(d.malaSize||MALA)?1:0),
        milestoneHistory:crossed.length
          ?[...(d.milestoneHistory||[]),...crossed.map(total=>({total,date:d.todayKey}))]
          :(d.milestoneHistory||[]),
        milestoneDates:crossed.length
          ?[...d.milestoneDates,...crossed.map(()=>d.todayKey)]
          :d.milestoneDates
      };
    });
    if(data.vibration){
      if(crossed.length){
        // 1.3–1.5 sec celebration pattern for each 5,000-jap milestone.
        Vibration.vibrate([0,250,120,250,120,250,120,250],false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }else if(malaCompletes){
        // One continuous ~1.2 second Android vibration; no modal or extra haptic pulse.
        Vibration.vibrate(1200);
      }else{
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    }
    if(crossed.length)setCelebration(crossed[crossed.length-1]);
  };
  const undo=()=>{
    if(!data.totalJap)return;
    setData(d=>{
      const boundary=d.beadIndex===0;
      return {...d,naamTotals:bumpNaam(d.naamTotals||{},d.lastNaam||d.naam,-1),totalJap:d.totalJap-1,todayJap:Math.max(0,d.todayJap-1),
        beadIndex:boundary?(d.malaSize||MALA)-1:d.beadIndex-1,malasToday:boundary?Math.max(0,d.malasToday-1):d.malasToday,
        dohaIndex:boundary?Math.max(0,d.dohaIndex-1):d.dohaIndex};
    });
    if(data.vibration)Haptics.selectionAsync();
  };
  const pickPhoto=async()=>{
    const p=await ImagePicker.requestMediaLibraryPermissionsAsync();
    if(!p.granted){Alert.alert("अनुमति आवश्यक","फोटो चुनने के लिए गैलरी की अनुमति दें।");return;}
    const r=await ImagePicker.launchImageLibraryAsync({mediaTypes:["images"],quality:.9});
    if(!r.canceled)setData(d=>({...d,photo:r.assets[0].uri}));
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
      Alert.alert("चित्र सेव हो गए 🙏",saved+" चित्र फ़ोन में सेव हैं और अगली बार ऑफलाइन भी खुलेंगे।");
    }catch{
      Alert.alert("चित्र डाउनलोड नहीं हो पाए","पहली बार चित्र सेव करने के लिए इंटरनेट चालू करें। डाउनलोड होने के बाद चित्र ऑफलाइन उपलब्ध रहेंगे।");
    }finally{setPhotoBusy(false);}
  };
  const shareVerse=async(text:string,source:string)=>{
    try{await Share.share({message:text+"\n\n— "+source+"\nराम नाम साधना"});}catch{}
  };
  const startMeditation=async()=>{
    const start=Date.now();
    setMeditationCompleted(false);
    setSession({start,planned:medChoice,pausedAt:null,elapsedBefore:0});
    await scheduleBell(start+medChoice*60000,data.meditationSound);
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
    await scheduleBell(start+Math.max(0,session.planned*60000-session.elapsedBefore),data.meditationSound);
  };
  const stopMeditation=async()=>{
    if(!session)return;
    const end=Date.now(),mins=Math.floor(elapsed/60000);
    setData(d=>({...d,sessions:[{id:String(end),start:session.start,end,planned:session.planned,minutes:mins},...d.sessions]}));
    await cancelBell();setSession(null);
  };
  const exportData=async()=>{
    if(!FileSystem.documentDirectory){Alert.alert("त्रुटि","Backup storage उपलब्ध नहीं है।");return;}
    const uri=FileSystem.documentDirectory+"ram-naam-jap-backup.json";
    await FileSystem.writeAsStringAsync(uri,JSON.stringify(data,null,2));
    await Sharing.shareAsync(uri);
  };
  const importData=async()=>{
    const r=await DocumentPicker.getDocumentAsync({type:"application/json",copyToCacheDirectory:true});
    if(r.canceled)return;
    try{
      const raw=await FileSystem.readAsStringAsync(r.assets[0].uri),parsed=JSON.parse(raw);
      if(typeof parsed.totalJap!=="number"||!parsed.days)throw Error();
      const base=initialData(dayKey(new Date()));
      const legacyTodayJap=typeof parsed.todayJap==="number"
        ? parsed.todayJap
        : Math.max(0,Number(parsed.malas||0)*MALA+Number(parsed.count||0));
      const migratedDays=Object.fromEntries(Object.entries(parsed.days||{}).map(([key,value])=>{
        const v=value as any;
        const jap=typeof v.jap==="number"?v.jap:
          (typeof v.totalJap==="number"?v.totalJap:Number(v.malas||0)*MALA+Number(v.count||0));
        return [key,{
          date:v.date||key,
          jap,
          malas:typeof v.malas==="number"?v.malas:Math.floor(jap/MALA),
          note:typeof v.note==="string"?v.note:"",
          milestones:Array.isArray(v.milestones)?v.milestones:[]
        }];
      }));
      setData(current=>mergeSadhanaData(current,{
        ...base,
        ...parsed,
        todayJap:typeof parsed.todayJap==="number"?parsed.todayJap:legacyTodayJap,
        beadIndex:typeof parsed.beadIndex==="number"?parsed.beadIndex:Number(parsed.count??legacyTodayJap%MALA),
        malasToday:typeof parsed.malasToday==="number"?parsed.malasToday:Number(parsed.malas??Math.floor(legacyTodayJap/MALA)),
        days:migratedDays
      }));
    }catch{Alert.alert("त्रुटि","यह backup file सही नहीं है।");}
  };
  const updateGoal=(delta:number)=>setData(d=>({...d,dailyGoal:clampGoal(d.dailyGoal+delta)}));
  const setGoal=(n:number)=>setData(d=>({...d,dailyGoal:clampGoal(n)}));
  const malaSize=data.malaSize||108;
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
  const bestDay=Math.max(0,...Object.values(data.days).map(x=>x.jap),data.todayJap);
  const verses=dohas as {text:string;source:string;verseType?:string;meaning?:string;sourceUrl?:string}[];
  const teachings=premanandTeachings as {text:string;label:string;topic:string;source:string;sourceUrl:string}[];
  const gallery=premanandPhotos as {id:string;title:string;caption:string;fileName:string;url:string;credit:string;license:string;page:string}[];
  const doha=verses[data.dohaIndex%verses.length];
  const timerText=String(Math.floor(remainingMs/60000)).padStart(2,"0")+":"+String(Math.floor(remainingMs/1000)%60).padStart(2,"0");

  const Card=({children,style}: {children:React.ReactNode;style?:any})=>
    <View style={[s.card,{backgroundColor:c.surface,borderColor:c.line},style]}>{children}</View>;
  const SectionTitle=({children,sub}: {children:string;sub?:string})=>
    <View style={{marginBottom:14}}>
      <Text style={[s.sectionTitle,{color:c.ink}]}>{children}</Text>
      {!!sub&&<Text style={[s.sectionSub,{color:c.muted}]}>{sub}</Text>}
    </View>;
  const Button=({label,onPress,small=false,quiet=false}: {label:string;onPress:()=>void;small?:boolean;quiet?:boolean})=>
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[s.button,small&&s.buttonSmall,quiet&&{backgroundColor:c.soft}]}>
      <Text style={[s.buttonText,{color:quiet?c.ink:"#201B42"},small&&{fontSize:13}]}>{label}</Text>
    </Pressable>;
  const Chip=({label,active,onPress}: {label:string;active?:boolean;onPress:()=>void})=>
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected:!!active}} onPress={onPress} style={[s.chip,{backgroundColor:active?c.ink:c.surface2,borderColor:active?c.ink:c.line}]}>
      <Text style={{color:active?"#FFF8ED":c.ink,fontSize:13,fontWeight:"700"}}>{label}</Text>
    </Pressable>;
  const ActivityRing=({label,value,goal,color,unit}:{label:string;value:number;goal:number;color:string;unit:string})=>{
    const progress=Math.min(1,value/Math.max(1,goal));
    return <View style={s.activityRing}>
      {Array.from({length:36},(_,i)=>{
        const angle=(i/36)*Math.PI*2-Math.PI/2,r=62,x=71+Math.cos(angle)*r,y=71+Math.sin(angle)*r;
        return <View key={i} style={{position:"absolute",left:x-3,top:y-3,width:6,height:6,borderRadius:4,backgroundColor:i<Math.round(progress*36)?color:c.line}}/>;
      })}
      <Text style={[s.activityPct,{color:c.ink}]}>{Math.min(100,Math.round(progress*100))}%</Text>
      <Text style={[s.activityLabel,{color:c.muted}]}>{label}</Text>
      <Text style={[s.activityValue,{color:c.ink}]}>{en(value)} {unit}</Text>
    </View>;
  };
  const navItems=[
    {key:"साधना",symbol:"राम",label:"साधना"},
        {key:"ध्यान",symbol:"☾",label:"ध्यान"},
    {key:"वाणी",symbol:"❖",label:"वाणी"},
    {key:"प्रगति",symbol:"◉",label:"प्रगति"},
    {key:"अधिक",symbol:"⋯",label:"अधिक"}
  ];

  if(!ready||!fontsLoaded||!authReady||(authUser&&dataOwnerUid!==authUser.uid))return <View style={{flex:1,justifyContent:"center",alignItems:"center",backgroundColor:night.bg}}><Text style={{color:"#FFF8ED",fontFamily:"Tiro"}}>राम नाम साधना तैयार हो रही है…</Text></View>;

  if(!authUser){
    return <SafeAreaView edges={["top","bottom"]} style={{flex:1,backgroundColor:night.bg}}>
      <StatusBar style="light"/>
      <LinearGradient colors={["#10172C","#24214D","#69412F"]} style={s.authGate}>
        <View style={s.authBrandMark}><Text style={s.authBrandRam}>राम</Text></View>
        <Text style={s.authTitle}>राम नाम साधना</Text>
        <Text style={s.authSubtitle}>YOUR PERSONAL SADHANA JOURNEY</Text>
        <View style={s.authCard}>
          <Text style={s.authWelcome}>अपनी साधना सुरक्षित रखें</Text>
          <Text style={s.authCopy}>अपने Google खाते से जुड़ें। आपका जाप इतिहास, माला, ध्यान और प्रगति आपके निजी खाते में बैकअप होंगे।</Text>
          {firebaseConfigured?
            <Pressable accessibilityRole="button" accessibilityLabel="Continue with Google" accessibilityState={{disabled:signInBusy,busy:signInBusy}} disabled={signInBusy} onPress={handleGoogleLogin} style={[s.googleSignInButton,signInBusy&&{opacity:0.65}]}>
              <View style={s.googleG}><Text style={{fontSize:20,fontWeight:"900",color:"#4285F4"}}>G</Text></View>
              <Text style={s.googleSignInText}>{signInBusy?"जुड़ रहे हैं…":"Continue with Google"}</Text>
            </Pressable>
            :
            <View style={s.authSetupNotice}>
              <Text style={s.authSetupTitle}>Firebase setup बाकी है</Text>
              <Text style={s.authCopy}>Firebase Console से प्रोजेक्ट बनाकर build variables जोड़ें। चरण FIREBASE_SETUP.md में हैं।</Text>
            </View>
          }
          {!!authError&&<Text accessibilityRole="alert" accessibilityLiveRegion="assertive" style={s.authError}>{authError}</Text>}
          <Text style={s.authFootnote}>आपके पुराने इस-फ़ोन वाले जाप पहले Google खाते में सुरक्षित रूप से migrate होंगे।</Text>
        </View>
        <Text style={s.authFooter}>श्री रामाय नमः  •  जय श्री राम</Text>
      </LinearGradient>
    </SafeAreaView>;
  }

  return <SafeAreaView edges={["top","bottom"]} style={{flex:1,backgroundColor:c.bg}}>
    <StatusBar style={dark?"light":"dark"}/>
    {aod&&<AlwaysOnJap bead={data.beadIndex} malaSize={malaSize} todayJap={data.todayJap} malasToday={data.malasToday} goalJap={data.dailyGoal*malaSize} vibration={data.vibration} naamLabel={info.center} onTap={tap} onClose={()=>setAod(false)}/>}
    <Animated.ScrollView style={{flex:1,opacity:screenMotion,transform:[{translateY:screenMotion.interpolate({inputRange:[0,1],outputRange:[12,0]})}]}} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:18,paddingTop:10,paddingBottom:24}}>
      <View style={s.topbar}>
        <Pressable accessibilityRole="button" accessibilityLabel={"नाम चुनें। अभी "+info.title+" चुना है"} accessibilityHint="दूसरा नाम या मंत्र चुनने के लिए खोलें" onPress={()=>{setCustomDraft(data.customNaam);setNaamOpen(true);}} style={{flex:1,flexDirection:"row",alignItems:"center",gap:11}}>
          <View style={s.brandMark}><LottieView source={require("./assets/animations/ram-aura.json")} autoPlay={!data.reduceMotion} loop={!data.reduceMotion} style={s.brandLottie}/><Text style={[s.brandRam,{fontSize:info.mark.length>3?12:16}]} numberOfLines={1} adjustsFontSizeToFit>{info.mark}</Text></View>
          <View style={{flex:1}}>
            <View style={{flexDirection:"row",alignItems:"center",gap:6}}><Text numberOfLines={1} style={[s.brandTitle,{color:c.ink,flexShrink:1}]}>{info.title} साधना</Text><Text style={{color:c.gold,fontSize:14,fontWeight:"900"}}>▾</Text></View>
            <Text style={[s.brandSubtitle,{color:c.muted}]}>नाम बदलने के लिए दबाएँ</Text>
          </View>
        </Pressable>
        <View style={[s.streakPill,{backgroundColor:c.surface,borderColor:c.line}]}>
          <Text style={{fontSize:15}}>✦</Text><Text style={{color:c.ink,fontWeight:"800"}}>{data.streak}</Text>
        </View>
      </View>

      {tab==="साधना"&&<>
        <View style={s.welcomeRow}>
          <View>
            <Text style={[s.greeting,{color:c.muted}]}>{greeting(clock,data.language)}</Text>
            <Text style={[s.dateLine,{color:c.ink}]}>{hindiDate(clock,data.language)}</Text>
          </View>
          <Text style={[s.mantraTag,{color:c.gold}]}>{info.tag}</Text>
        </View>

        <LinearGradient colors={dark?["#182341","#262957","#53345E"]:["#24214D","#3E3567","#815044"]} start={{x:0,y:0}} end={{x:1,y:1}} style={[s.hero,{marginBottom:18}]}>
          <View style={s.heroGlowOne}/><View style={s.heroGlowTwo}/>
          <View style={s.heroTop}>
            <View>
                            <Text style={s.heroHeading}>नाम में ही शांति है</Text>
            </View>
                      </View>
          <Text style={s.heroInstruction}>एकाग्र मन से नाम का स्मरण करें</Text>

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
              <View style={s.malaGuruThread}/>
              <View style={s.malaGuruBead}><View style={s.malaGuruBeadHighlight}/></View>
              <View style={s.malaGuruFeather}>
                <View style={s.malaGuruFeatherVein}/>
                <View style={s.malaGuruFeatherBarbLeft}/>
                <View style={s.malaGuruFeatherBarbRight}/>
              </View>
            </Animated.View>
            <Animated.View style={{transform:[{scale:japScale}]}}>
              <Pressable accessibilityRole="button" accessibilityLabel={`${info.title} जप जोड़ें। आज की माला में ${todayMalaValue} में से ${malaSize} नाम। आज कुल ${data.todayJap} जाप।`} accessibilityHint="एक जाप जोड़ने के लिए टैप करें।" onPress={handleJapTap} style={s.malaTap}>
                                <Text style={[s.malaRam,{fontSize:centerFontSize(info.center),lineHeight:Math.round(centerFontSize(info.center)*1.3),textAlign:"center"}]}>{info.center}</Text>
                <Text style={s.malaNumber}>{todayMalaValue}<Text style={s.malaDenom}> / {malaSize}</Text></Text>
                <Text style={s.malaTapHint}>जप के लिए दबाएँ</Text>
              </Pressable>
            </Animated.View>
          </View>

          <View style={s.heroBottom}>
            <View><Text style={s.heroMetric}>{en(data.malasToday)} माला</Text><Text style={s.heroMetricSub}>आज पूर्ण</Text></View>
            <View style={s.heroDivider}/>
            <View><Text style={s.heroMetric}>{en(data.todayJap)}</Text><Text style={s.heroMetricSub}>आज के जाप</Text></View>
            <View style={s.heroDivider}/>
            <View><Text style={s.heroMetric}>{en(data.totalJap)}</Text><Text style={s.heroMetricSub}>कुल जाप</Text></View>
          </View>
          <View style={{flexDirection:"row",justifyContent:"center",gap:10,marginTop:14,flexWrap:"wrap"}}>
<Pressable accessibilityRole="button" accessibilityLabel="पिछला जाप वापस लें" onPress={undo} style={s.heroPill}><Text style={{color:"#FFF8ED",fontWeight:"700",fontSize:13}}>↶  वापस</Text></Pressable>
<Pressable accessibilityRole="button" accessibilityLabel="स्क्रीन बंद जैसा जप मोड खोलें" accessibilityHint="स्क्रीन लगभग काली दिखेगी, फिर भी टैप या वॉल्यूम बटन से जाप गिना जाएगा" onPress={()=>setAod(true)} style={s.heroPill}><Text style={{color:"#FFF8ED",fontWeight:"700",fontSize:13}}>🌙  स्क्रीन बंद जैसा मोड</Text></Pressable>
</View>
{data.distractionFree&&<Pressable accessibilityRole="button" onPress={()=>setData(d=>({...d,distractionFree:false}))} style={s.undoLink}><Text style={s.undoText}>{t(data.language,"focusOff")}</Text></Pressable>}
        </LinearGradient>

        {!data.distractionFree&&<>
          <Card>
            <View style={[s.sectionRow,{marginBottom:12}]}>
              <View><Text style={[s.sectionTitle,{color:c.ink}]}>आज का संकल्प</Text><Text style={[s.sectionSub,{color:c.muted}]}>हर श्वास के साथ एक स्मरण</Text></View>
              <Text style={[s.percentLabel,{color:c.gold}]}>{Math.round(todayGoalPct)}%</Text>
            </View>
            <View style={s.goalTop}>
              <View><Text style={[s.goalValue,{color:c.ink}]}>{en(data.todayJap)} <Text style={[s.goalOf,{color:c.muted}]}>/ {en(data.dailyGoal*malaSize)}</Text></Text><Text style={[s.muted,{color:c.muted}]}>जाप • {en(data.dailyGoal)} माला का दैनिक लक्ष्य</Text></View>
              <View style={[s.goalIcon,{backgroundColor:c.soft}]}><Text style={{fontSize:20}}>✧</Text></View>
            </View>
            <View style={[s.progressTrack,{backgroundColor:c.soft}]}><LinearGradient colors={["#E99A4E","#F6CF83"]} style={[s.progressFill,{width:(Math.max(todayGoalPct>0?2:0,todayGoalPct)+"%") as `${number}%`}]}/></View>
<Text style={{color:c.muted,fontSize:13,marginTop:10,fontWeight:"600"}}>{malasRemaining(data.todayJap,data.dailyGoal,malaSize)>0?"लक्ष्य में "+en(malasRemaining(data.todayJap,data.dailyGoal,malaSize))+" माला शेष":"🎉 आज का लक्ष्य पूर्ण — बहुत सुंदर 🙏"}</Text>
<Text style={[s.settingLabel,{color:c.ink,marginTop:14}]}>रोज़ का लक्ष्य (माला)</Text>
<View style={s.chipsRow}>{GOAL_PRESETS.map(n=><Chip key={n} label={String(n)} active={data.dailyGoal===n} onPress={()=>setGoal(n)}/>)}</View>
<View style={s.goalControls}><Button label="− 1" small quiet onPress={()=>updateGoal(-1)}/><Text style={[s.goalMalaLabel,{color:c.ink}]}>{en(data.dailyGoal)} माला</Text><Button label="+ 1" small quiet onPress={()=>updateGoal(1)}/></View>
          </Card>

          <View style={s.sectionRow}>
            <View><Text style={[s.sectionTitle,{color:c.ink}]}>मन का एक विचार</Text><Text style={[s.sectionSub,{color:c.muted}]}>राम जी का आज का दोहा</Text></View>
            <Text style={{color:c.gold,fontSize:22}}>✺</Text>
          </View>
          <LinearGradient colors={dark?["#18223A","#202B45"]:["#FFF9F0","#F4EADD"]} start={{x:0,y:0}} end={{x:1,y:1}} style={[s.dohaCard,{borderColor:c.line}]}>
            <Text style={[s.dohaQuote,{color:c.gold}]}>“</Text>
            <Text style={[s.dohaText,{color:c.ink}]}>{doha.text}</Text>
            <Text style={[s.dohaSource,{color:c.muted}]}>{doha.source}</Text>
            <View style={s.dohaFooter}><Text style={[s.helperText,{color:c.muted}]}>शब्दों को धीरे पढ़ें, भाव को महसूस करें</Text><Pressable onPress={()=>setData(d=>({...d,dohaIndex:d.dohaIndex+1}))} style={s.nextDoha}><Text style={{color:c.ink,fontWeight:"700"}}>अगला  →</Text></Pressable></View>
          </LinearGradient>
          <Pressable onPress={()=>selectTab("ध्यान")} style={{marginTop:8,marginBottom:8}}>
            <LinearGradient colors={["#D87832","#B84E2F"]} start={{x:0,y:0}} end={{x:1,y:0}} style={s.meditationBanner}>
              <View style={s.bannerIcon}><Text style={{fontSize:21,color:"#FFF5E8"}}>☾</Text></View>
              <View style={{flex:1}}><Text style={s.bannerTitle}>कुछ पल स्वयं के लिए</Text><Text style={s.bannerSub}>ध्यान शुरू करें · 12 से 360 मिनट</Text></View>
              <Text style={s.bannerArrow}>→</Text>
            </LinearGradient>
          </Pressable>
        </>}
      </>}

      {tab==="प्रगति"&&<View style={{flexDirection:"row",backgroundColor:c.soft,borderRadius:999,padding:4,marginBottom:14}}>
{([["journey","सफ़र"],["sankalp","एक करोड़ संकल्प"]] as const).map(([k,label])=><Pressable key={k} accessibilityRole="tab" accessibilityState={{selected:progressView===k}} onPress={()=>setProgressView(k)} style={{flex:1,paddingVertical:10,borderRadius:999,alignItems:"center",backgroundColor:progressView===k?c.gold:"transparent"}}><Text style={{fontWeight:"800",color:progressView===k?"#201B42":c.muted}}>{label}</Text></Pressable>)}
</View>}
{tab==="प्रगति"&&progressView==="sankalp"&&<>
        <SectionTitle children="एक करोड़ का संकल्प" sub="31 दिसंबर 2027 तक • हर नाम एक कदम"/>
        <LinearGradient colors={dark?["#182341","#272755"]:["#24214D","#4A3C70"]} style={s.targetHero}>
          <Text style={s.targetEyebrow}>YOUR RAM NAAM JOURNEY</Text>
          <Text style={s.targetNumber}>{stats.percent.toFixed(2)}%</Text>
          <View style={s.progressTrackDark}><LinearGradient colors={["#ECA04D","#F7D68A"]} style={[s.progressFill,{width:(Math.max(stats.percent>0?1:0,stats.percent)+"%") as `${number}%`}]}/></View>
          <Text style={s.targetSub}>{en(data.totalJap)} / 1,00,00,000 जाप</Text>
          <Text style={s.targetQuote}>धीरे चलें, पर श्रद्धा से चलते रहें।</Text>
        </LinearGradient>
        <View style={s.metricGrid}>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>शेष जाप</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(stats.remaining)}</Text></Card>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>दिन शेष</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(stats.daysLeft)}</Text></Card>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>रोज़ ज़रूरी</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(stats.neededMalasPerDay)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>माला / दिन</Text></Card>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>वर्तमान लक्ष्य</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(data.dailyGoal)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>माला / दिन</Text></Card>
        </View>
        <Card><SectionTitle children="आपकी अनुमानित यात्रा" sub="वर्तमान दैनिक लक्ष्य जारी रखने पर"/>
          <Text style={[s.projectionNumber,{color:c.ink}]}>{en(stats.projected)} <Text style={[s.goalOf,{color:c.muted}]}>जाप</Text></Text>
          <View style={[s.notice,{backgroundColor:stats.shortfall?(dark?"#482E32":"#FFF0E9"):(dark?"#203F38":"#EAF6EF")}]}>
            <Text style={{fontSize:18}}>{stats.shortfall?"↗":"✦"}</Text>
            <Text style={{flex:1,color:stats.shortfall?"#D66C4C":"#3C9A6C",fontWeight:"700"}}>{stats.shortfall?"वर्तमान दैनिक लक्ष्य से 1 करोड़ पूरा नहीं होगा। आवश्यक माला बढ़ाने पर विचार करें।":"आपकी वर्तमान गति लक्ष्य तक पहुँच सकती है।"}</Text>
          </View>
          <Text style={[s.helperText,{color:c.muted}]}>यह अनुमान हर दिन आपके कुल जाप और शेष दिनों के आधार पर बदलता है।</Text>
        </Card>
        <Card>
          <SectionTitle children="5,000 नाम के उत्सव" sub="हर पड़ाव आपकी साधना की एक स्मृति है"/>
          {(data.milestoneHistory||[]).length
            ?(data.milestoneHistory||[]).slice(-10).reverse().map((m,i)=><View key={m.total+"-"+i} style={[s.dayRow,{borderBottomColor:c.line}]}>
                <View style={{flex:1}}><Text style={[s.historyTitle,{color:c.ink}]}>{en(m.total)} जाप पूरे</Text><Text style={[s.historySub,{color:c.muted}]}>{m.date}</Text></View>
                <Text style={{color:c.gold,fontWeight:"900"}}>✦</Text>
              </View>)
            :<Text style={[s.helperText,{color:c.muted}]}>पहला उत्सव 5,000 कुल जाप पर दर्ज होगा।</Text>}
        </Card>
      </>}

      {tab==="ध्यान"&&<>
        <SectionTitle children="ध्यान में उतरें" sub="श्वास को सहज रहने दें • मन को स्थिर होने दें"/>
        <LinearGradient colors={dark?["#171E3A","#262654","#402F55"]:["#29234E","#4B3B70","#795044"]} style={s.meditationHero}>
          <Text style={s.targetEyebrow}>SILENCE IS A PRACTICE</Text>
          <Text style={s.meditationHeading}>शांत हो जाएँ।</Text>
          <Text style={s.meditationSub}>यह समय केवल आपका है।</Text>
          <View style={s.timerRingOuter}><LottieView source={require("./assets/animations/breathing-orbit.json")} autoPlay={!data.reduceMotion} loop={!data.reduceMotion} style={s.breathingLottie}/><View style={s.timerRingMiddle}><View style={s.timerRingInner}>
            <Text style={s.timerText}>{session?timerText:String(medChoice).padStart(2,"0")+":00"}</Text>
            <Text style={s.timerCaption}>{session?(session.pausedAt?"PAUSED":"REMAINING"):"MINUTES"}</Text>
          </View></View></View>
          {!session?<><Text style={s.durationTitle}>ध्यान की अवधि चुनें</Text><View style={s.durationGrid}>{durations.map(n=><Pressable key={n} onPress={()=>setMedChoice(n)} style={[s.durationButton,medChoice===n&&s.durationSelected]}><Text style={[s.durationText,medChoice===n&&{color:"#251D42"}]}>{n}</Text><Text style={[s.durationUnit,medChoice===n&&{color:"#5C4B59"}]}>मिनट</Text></Pressable>)}</View><Pressable onPress={startMeditation} style={s.beginButton}><Text style={s.beginButtonText}>ध्यान आरंभ करें  →</Text></Pressable></>:<View style={s.row}>
            {session.pausedAt?<Pressable onPress={resumeMeditation} style={s.beginButton}><Text style={s.beginButtonText}>जारी रखें</Text></Pressable>:<Pressable onPress={pauseMeditation} style={s.pauseButton}><Text style={s.pauseText}>विराम दें</Text></Pressable>}
            <Pressable onPress={stopMeditation} style={s.stopButton}><Text style={s.stopText}>समाप्त करें</Text></Pressable>
          </View>}
          <Text style={s.timerFootnote}>स्क्रीन लॉक होने पर भी समय की गणना जारी रहती है। समाप्ति पर फ़ोन सूचना और घंटी देगा।</Text>
        </LinearGradient>
        <Card><View style={s.sectionRow}><View><Text style={[s.sectionTitle,{color:c.ink}]}>आज का ध्यान</Text><Text style={[s.sectionSub,{color:c.muted}]}>आपके शांत पलों का लेखा</Text></View><Text style={{color:c.gold,fontSize:21}}>☾</Text></View><Text style={[s.goalValue,{color:c.ink}]}>{en(minutesToday)} <Text style={[s.goalOf,{color:c.muted}]}>/ {en(data.dhyanGoal)} मिनट</Text></Text><View style={[s.progressTrack,{backgroundColor:c.soft}]}><View style={[s.progressFill,{backgroundColor:"#7778D8",width:(Math.min(100,minutesToday/Math.max(1,data.dhyanGoal)*100)+"%") as `${number}%`}]}/></View><Text style={[s.helperText,{color:c.muted}]}>{data.sessions.length} सत्र पूरे • शांत अभ्यास, बिना जल्दबाज़ी</Text></Card>
        <Card><SectionTitle children="आपके ध्यान सत्र" sub="अभ्यास का इतिहास"/>{data.sessions.slice(0,10).length?data.sessions.slice(0,10).map(x=><View key={x.id} style={s.historyRow}><View style={[s.historyIcon,{backgroundColor:c.soft}]}><Text style={{color:c.gold}}>☾</Text></View><View style={{flex:1}}><Text style={[s.historyTitle,{color:c.ink}]}>{x.minutes} मिनट ध्यान</Text><Text style={[s.historySub,{color:c.muted}]}>{new Date(x.start).toLocaleString("hi-IN")}</Text></View><Text style={[s.historyDuration,{color:c.gold}]}>✓</Text></View>):<Text style={[s.helperText,{color:c.muted}]}>आपका पहला ध्यान सत्र यहाँ दिखाई देगा।</Text>}</Card>

      </>}

      {tab==="वाणी"&&<>
        <SectionTitle children="नाम की वाणी" sub="रामचरितमानस • संत-वचन • स्मरण"/>
        <View style={s.chipsRow}>
          <Chip label="रामचरितमानस" active={voiceTab==="मानस"} onPress={()=>setVoiceTab("मानस")}/>
          <Chip label="प्रेमानंद जी महाराज" active={voiceTab==="महाराज जी"} onPress={()=>setVoiceTab("महाराज जी")}/>
        </View>
        {voiceTab==="मानस"?<>
          <Card>
            <Text style={[s.voiceIntro,{color:c.gold}]}>गोस्वामी तुलसीदास जी • बालकाण्ड</Text>
            <Text style={[s.sectionTitle,{color:c.ink,marginTop:5}]}>श्रीराम-नाम की महिमा</Text>
            <Text style={[s.helperText,{color:c.muted}]}>दोहा और चौपाइयाँ • मूल पद, प्रसंग और सरल भावार्थ</Text>
          </Card>
          {verses.map((v,i)=><Card key={"manas-"+i}>
            <View style={s.voiceCardTop}>
              <Text style={[s.voiceType,{color:c.gold}]}>{v.verseType||"पद"}</Text>
              <Text style={[s.voiceIndex,{color:c.muted}]}>{i+1} / {verses.length}</Text>
            </View>
            <Text style={[s.voiceVerse,{color:c.ink}]}>{v.text}</Text>
            {!!v.meaning&&<Text style={[s.voiceMeaning,{color:c.muted}]}>{v.meaning}</Text>}
            <Text style={[s.dohaSource,{color:c.muted}]}>{v.source}</Text>
            <View style={s.dohaFooter}>
              <Pressable onPress={()=>shareVerse(v.text,v.source)} style={s.nextDoha}><Text style={{color:c.ink,fontWeight:"700"}}>↗ साझा करें</Text></Pressable>
              {!!v.sourceUrl&&<Pressable onPress={()=>Linking.openURL(v.sourceUrl!)} style={s.nextDoha}><Text style={{color:c.ink,fontWeight:"700"}}>मूल स्रोत</Text></Pressable>}
            </View>
          </Card>)}
        </>:<>
          <Card>
            <Text style={[s.voiceIntro,{color:c.gold}]}>श्री हित प्रेमानंद गोविंद शरण जी महाराज</Text>
            <Text style={[s.sectionTitle,{color:c.ink,marginTop:5}]}>नाम-जप पर सत्संग से प्रेरणा</Text>
            <Text style={[s.helperText,{color:c.muted}]}>नीचे दिए वाक्य प्रकाशित सत्संग-लेखों का हिन्दी भाव-सार हैं, शब्दशः उद्धरण नहीं। हर कार्ड में मूल लेख का लिंक दिया है।</Text>
          </Card>
          {teachings.map((q,i)=><Card key={"teach-"+i}>
            <View style={s.voiceCardTop}>
              <Text style={[s.voiceType,{color:c.gold}]}>{q.topic}</Text>
              <Text style={[s.voiceIndex,{color:c.muted}]}>{i+1}</Text>
            </View>
            <Text style={[s.voiceVerse,{color:c.ink}]}>{q.text}</Text>
            <Text style={[s.voiceType,{color:c.muted,marginTop:10}]}>{q.label}</Text>
            <Text style={[s.dohaSource,{color:c.muted}]}>{q.source}</Text>
            <View style={s.dohaFooter}>
              <Pressable onPress={()=>shareVerse(q.text,"प्रेमानंद जी महाराज के सत्संग का भाव-सार")} style={s.nextDoha}><Text style={{color:c.ink,fontWeight:"700"}}>↗ साझा करें</Text></Pressable>
              <Pressable onPress={()=>Linking.openURL(q.sourceUrl)} style={s.nextDoha}><Text style={{color:c.ink,fontWeight:"700"}}>मूल लेख</Text></Pressable>
            </View>
          </Card>)}
        </>}
        <Card>
          <SectionTitle children="प्रेमानंद जी महाराज के चित्र" sub="सार्वजनिक CC0 चित्र • Beenu2024"/>
          <Text style={[s.helperText,{color:c.muted,marginTop:0}]}>चित्र Wikimedia Commons पर CC0 1.0 के अंतर्गत उपलब्ध हैं। एक बार डाउनलोड करने के बाद इन्हें बिना इंटरनेट के देखा जा सकेगा।</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:12,paddingVertical:10}}>
            {gallery.map(photo=><View key={photo.id} style={[s.premanandPhotoCard,{backgroundColor:c.surface2,borderColor:c.line}]}>
              <Image source={{uri:data.maharajPhotoUris?.[photo.id]||photo.url}} style={s.premanandPhoto}/>
              <Text style={[s.historyTitle,{color:c.ink,marginTop:8}]}>{photo.title}</Text>
              <Text style={[s.historySub,{color:c.muted}]}>{photo.caption}</Text>
              <Text style={[s.historySub,{color:c.muted}]}>श्रेय: {photo.credit} • {photo.license}</Text>
              <Pressable onPress={()=>Linking.openURL(photo.page)} style={{marginTop:7}}><Text style={{color:c.gold,fontSize:11,fontWeight:"800"}}>लाइसेंस / स्रोत ↗</Text></Pressable>
            </View>)}
          </ScrollView>
          <Button label={photoBusy?"चित्र डाउनलोड हो रहे हैं…":"चित्र ऑफलाइन सेव करें"} onPress={downloadMaharajGallery}/>
          <Text style={[s.helperText,{color:c.muted}]}>पहली बार डाउनलोड के लिए इंटरनेट चाहिए।</Text>
        </Card>
      </>}

      {tab==="प्रगति"&&progressView==="journey"&&<>
        <SectionTitle children="आपकी साधना का सफ़र" sub="छोटे अभ्यास, गहरी शांति"/>
        <View style={[s.ringsCard,{backgroundColor:c.surface,borderColor:c.line}]}>
          <View style={s.ringPair}>
            <ActivityRing label="Jap" value={data.todayJap} goal={data.dailyGoal*malaSize} color={c.gold} unit="जाप"/>
            <ActivityRing label="Dhyan" value={minutesToday} goal={data.dhyanGoal} color="#7778D8" unit="मिनट"/>
          </View>
          <Text style={[s.helperText,{color:c.muted,textAlign:"center"}]}>आज की साधना • दैनिक लक्ष्य के सापेक्ष</Text>
        </View>
        <View style={s.metricGrid}>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>आज</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(data.todayJap)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>जाप</Text></Card>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>कल</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(yesterdayJap)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>जाप</Text></Card>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>इस सप्ताह</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(this7)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>जाप</Text></Card>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>पिछला सप्ताह</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(previous7)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>जाप</Text></Card>
        </View>
        <Card><SectionTitle children="सात दिनों की लय" sub="हर बार लौटना ही अभ्यास है"/>
          <View style={s.chart}>{days.map(d=>{
            const max=Math.max(1,...days.map(x=>x.jap));
            return <View key={d.key} style={s.barColumn}>
              <Text style={[s.barValue,{color:c.muted}]}>{d.jap?en(d.jap):"·"}</Text>
              <View style={[s.barTrack,{backgroundColor:c.soft}]}><LinearGradient colors={["#E69A4B","#F4CC7C"]} style={[s.barFill,{height:Math.max(d.jap?6:2,105*d.jap/max)}]}/></View>
              <Text style={[s.barDay,{color:c.muted}]}>{d.key.slice(8)}</Text>
            </View>;
          })}</View>
        </Card>
        <View style={s.metricGrid}>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>वर्तमान क्रम</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(data.streak)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>दिन</Text></Card>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>सबसे लंबा क्रम</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(Math.max(data.streak,longestStreak(data.days,data.todayKey,data.todayJap)))}</Text><Text style={[s.metricUnit,{color:c.muted}]}>दिन</Text></Card>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>औसत / सक्रिय दिन</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(averageActive(lastNDays(data.days,30,new Date(),data.todayJap)))}</Text><Text style={[s.metricUnit,{color:c.muted}]}>जाप</Text></Card>
          <Card><Text style={[s.metricLabel,{color:c.muted}]}>कुल जाप</Text><Text style={[s.metricValue,{color:c.ink}]}>{en(data.totalJap)}</Text><Text style={[s.metricUnit,{color:c.muted}]}>नाम</Text></Card>
        </View>
        {Object.keys(data.naamTotals||{}).length>0&&<Card><SectionTitle children="नाम अनुसार जाप" sub="आपने किस नाम का कितना जप किया"/>
          {(()=>{
            const entries=Object.entries(data.naamTotals).sort((a,b)=>b[1]-a[1]);
            const max=Math.max(1,entries[0][1]);
            return entries.map(([id,count])=>{
              const n=naamInfo(id,data.customNaam);
              return <View key={id} style={{marginBottom:10}}>
                <View style={{flexDirection:"row",justifyContent:"space-between",marginBottom:4}}><Text style={{color:c.ink,fontWeight:"700"}}>{id==="custom"?(data.customNaam||"मेरा नाम"):n.title}</Text><Text style={{color:c.muted,fontWeight:"700"}}>{en(count)}</Text></View>
                <View style={{height:8,borderRadius:4,backgroundColor:c.soft,overflow:"hidden"}}><View style={{height:8,width:`${Math.max(4,Math.round(100*count/max))}%` as `${number}%`,backgroundColor:c.gold,borderRadius:4}}/></View>
              </View>;
            });
          })()}
        </Card>}
        <Card><SectionTitle children="पिछले 35 दिन" sub="गहरा रंग = लक्ष्य के निकट या पूर्ण"/>
          {(()=>{
            const goalJap=data.dailyGoal*(data.malaSize||108);
            const cells=lastNDays(data.days,35,new Date(),data.todayJap);
            const active=cells.filter(x=>x.jap>0).length;
            const hit=cells.filter(x=>heatLevel(x.jap,goalJap)===3).length;
            const opacity=[0,0.28,0.6,1];
            return <>
              <View style={{flexDirection:"row",justifyContent:"space-between",marginBottom:6}}>{WEEKDAY_HI.map((w,i)=><Text key={i} style={{width:"13%",textAlign:"center",fontSize:11,color:c.muted}}>{w}</Text>)}</View>
              <View style={{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between"}} accessibilityLabel={"पिछले 35 दिनों में "+active+" दिन जप हुआ, "+hit+" दिन लक्ष्य पूर्ण"}>
                {Array.from({length:cells[0].weekday}).map((_,i)=><View key={"pad"+i} style={{width:"13%",aspectRatio:1,marginBottom:6}}/>)}
                {cells.map(cell=>{
                  const lvl=heatLevel(cell.jap,goalJap);
                  return <View key={cell.key} style={{width:"13%",aspectRatio:1,marginBottom:6,borderRadius:8,backgroundColor:c.soft,overflow:"hidden",borderWidth:cell.key===cells[cells.length-1].key?1.5:0,borderColor:c.accent}}>
                    <View style={{flex:1,backgroundColor:c.gold,opacity:opacity[lvl]}}/>
                  </View>;
                })}
              </View>
              <Text style={[s.helperText,{color:c.muted,marginTop:4}]}>{active} दिन जप किया  ·  {hit} दिन लक्ष्य पूर्ण</Text>
            </>;
          })()}
        </Card>
        <Card><SectionTitle children="आपका सर्वश्रेष्ठ दिन" sub="अब तक का सबसे अधिक जाप"/>
          <Text style={[s.bestValue,{color:c.ink}]}>{en(bestDay)} <Text style={[s.goalOf,{color:c.muted}]}>जाप</Text></Text>
          <Text style={[s.helperText,{color:c.muted}]}>आपकी निरंतरता ही आपकी उपलब्धि है।</Text>
        </Card>
        <Pressable accessibilityRole="button" accessibilityLabel="अपनी साधना साझा करें" onPress={()=>{void Share.share({message:"🙏 राम राम! आज मैंने "+en(data.todayJap)+" "+info.title+" जप किया।\nकुल जाप: "+en(data.totalJap)+"  ·  निरंतरता: "+data.streak+" दिन\nजय श्री राम 🚩"}).catch(()=>{});}} style={{alignSelf:"center",marginTop:4,marginBottom:12,paddingVertical:12,paddingHorizontal:28,borderRadius:999,backgroundColor:c.gold}}><Text style={{color:"#201B42",fontWeight:"800"}}>📤  अपनी साधना साझा करें</Text></Pressable>
      </>}

      {tab==="अधिक"&&<>
        <SectionTitle children="आपकी निजी साधना" sub="नोट्स • स्मृतियाँ • प्राथमिकताएँ"/>
        <Card><SectionTitle children="आज का मनन" sub="अपने विचार लिखें — अपने लिए"/>
          <TextInput accessibilityLabel="आज का मनन, निजी नोट" multiline value={data.note} onChangeText={note=>setData(d=>({...d,note}))}
            placeholder="आज मन में क्या चल रहा है? किस बात के लिए कृतज्ञ हैं?" placeholderTextColor={c.muted}
            style={[s.noteInput,{color:c.ink,borderColor:c.line,backgroundColor:c.surface2}]}/>
          <Text accessibilityLiveRegion="polite" style={[s.helperText,{color:c.muted}]}>आपके नोट अपने आप इसी फ़ोन में सेव होते हैं। यह निजी नोट आपके Google खाते के क्लाउड बैकअप में भी शामिल है।</Text>
        </Card>
        <Card><SectionTitle children="पिछले सात दिन" sub="आपकी साधना डायरी"/>
          {days.slice().reverse().map(d=><View key={d.key} style={[s.dayRow,{borderBottomColor:c.line}]}>
            <View style={{flex:1}}><Text style={[s.historyTitle,{color:c.ink}]}>{d.key===data.todayKey?"आज":d.key} · {en(d.malas)} माला</Text><Text style={[s.historySub,{color:c.muted}]}>{en(d.jap)} जाप</Text>{!!d.note&&<Text style={[s.notePreview,{color:c.muted}]} numberOfLines={2}>{d.note}</Text>}</View>
            <Text style={{color:c.gold,fontWeight:"800"}}>{d.jap>0?"✦":"—"}</Text>
          </View>)}
        </Card>
        <Card><SectionTitle children="सेटिंग और अनुभव" sub="अपने अभ्यास को अपनी तरह रखें"/>
<Text style={[s.sectionSub,{color:c.gold,fontWeight:"800",letterSpacing:0.6,marginTop:12,marginBottom:6}]}>जप</Text>
          <Text style={[s.settingLabel,{color:c.ink}]}>{t(data.language,"malaSize")}</Text>
          <View style={s.chipsRow}>{([27,54,108,216] as const).map(n=><Chip key={n} label={String(n)} active={malaSize===n} onPress={()=>setData(d=>({...d,malaSize:n,beadIndex:d.todayJap%n,malasToday:Math.floor(d.todayJap/n)}))}/>)}</View>
          <Pressable accessibilityRole="switch" accessibilityLabel="स्पर्श कंपन" accessibilityState={{checked:data.vibration}} onPress={()=>setData(d=>({...d,vibration:!d.vibration}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700"}}>स्पर्श कंपन</Text><View style={[s.togglePill,{backgroundColor:data.vibration?c.gold:c.soft}]}><Text style={{color:data.vibration?"#221B3A":c.muted,fontSize:12,fontWeight:"800"}}>{data.vibration?"ON":"OFF"}</Text></View></Pressable>
<Pressable accessibilityRole="switch" accessibilityLabel="जप करते समय स्क्रीन चालू रखें" accessibilityState={{checked:data.keepAwake}} onPress={()=>setData(d=>({...d,keepAwake:!d.keepAwake}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700",flex:1,paddingRight:8}}>जप करते समय स्क्रीन चालू रखें</Text><Text style={{color:c.gold,fontWeight:"800"}}>{data.keepAwake?"ON":"OFF"}</Text></Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel="दैनिक जप स्मरण" accessibilityState={{checked:data.reminderEnabled}} onPress={()=>setData(d=>({...d,reminderEnabled:!d.reminderEnabled}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700"}}>दैनिक जप स्मरण</Text><Text style={{color:c.gold,fontWeight:"800"}}>{data.reminderEnabled?"ON":"OFF"}</Text></Pressable>
          {data.reminderEnabled&&<View style={[s.settingToggle,{borderColor:c.line}]}>
            <Text style={{color:c.ink,fontWeight:"700"}}>स्मरण समय</Text>
            <View style={{flexDirection:"row",alignItems:"center"}}>
              <Pressable accessibilityRole="button" accessibilityLabel="स्मरण समय 30 मिनट पहले करें" hitSlop={10} onPress={()=>setData(d=>({...d,...(()=>{const r=shiftReminderTime(d.reminderHour,d.reminderMinute,-30);return {reminderHour:r.hour,reminderMinute:r.minute};})()}))}><Text style={{color:c.gold,fontWeight:"800",fontSize:22,paddingHorizontal:12}}>−</Text></Pressable>
              <Text style={{color:c.ink,fontWeight:"800",fontSize:16,minWidth:56,textAlign:"center"}}>{formatClock(data.reminderHour,data.reminderMinute)}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="स्मरण समय 30 मिनट बाद करें" hitSlop={10} onPress={()=>setData(d=>({...d,...(()=>{const r=shiftReminderTime(d.reminderHour,d.reminderMinute,30);return {reminderHour:r.hour,reminderMinute:r.minute};})()}))}><Text style={{color:c.gold,fontWeight:"800",fontSize:22,paddingHorizontal:12}}>+</Text></Pressable>
            </View>
          </View>}
<Text style={[s.sectionSub,{color:c.gold,fontWeight:"800",letterSpacing:0.6,marginTop:12,marginBottom:6}]}>दिखावट और सुविधा</Text>
          <Text style={[s.settingLabel,{color:c.ink}]}>{t(data.language,"language")}</Text>
          <View style={s.chipsRow}><Chip label="हिन्दी" active={data.language==="hi"} onPress={()=>setData(d=>({...d,language:"hi"}))}/><Chip label="English" active={data.language==="en"} onPress={()=>setData(d=>({...d,language:"en"}))}/></View>
          <Text style={[s.settingLabel,{color:c.ink}]}>रंग रूप</Text>
          <View style={s.chipsRow}>{(["system","light","dark"] as const).map(v=><Chip key={v} label={v==="system"?"Auto":v==="light"?"Light":"Dark"} active={data.theme===v} onPress={()=>setData(d=>({...d,theme:v}))}/>)}</View>
          <Pressable accessibilityRole="switch" accessibilityLabel="High contrast" accessibilityState={{checked:data.highContrast}} onPress={()=>setData(d=>({...d,highContrast:!d.highContrast}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700"}}>High contrast</Text><Text style={{color:c.gold,fontWeight:"800"}}>{data.highContrast?"ON":"OFF"}</Text></Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel={t(data.language,"reduceMotion")} accessibilityState={{checked:data.reduceMotion}} onPress={()=>setData(d=>({...d,reduceMotion:!d.reduceMotion}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700"}}>{t(data.language,"reduceMotion")}</Text><Text style={{color:c.gold,fontWeight:"800"}}>{data.reduceMotion?t(data.language,"on"):t(data.language,"off")}</Text></Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel={t(data.language,"distractionFree")} accessibilityState={{checked:data.distractionFree}} onPress={()=>{setData(d=>({...d,distractionFree:!d.distractionFree}));if(!data.distractionFree)setTab("साधना");}} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700"}}>{t(data.language,"distractionFree")}</Text><Text style={{color:c.gold,fontWeight:"800"}}>{data.distractionFree?t(data.language,"on"):t(data.language,"off")}</Text></Pressable>
<Text style={[s.sectionSub,{color:c.gold,fontWeight:"800",letterSpacing:0.6,marginTop:12,marginBottom:6}]}>ध्यान</Text>
          <Text style={[s.settingLabel,{color:c.ink}]}>ध्यान का दैनिक लक्ष्य</Text>
          <View style={s.settingRow}><Button label="− 5" small quiet onPress={()=>setData(d=>({...d,dhyanGoal:Math.max(5,d.dhyanGoal-5)}))}/><Text style={[s.settingValue,{color:c.ink}]}>{data.dhyanGoal} मिनट</Text><Button label="+ 5" small quiet onPress={()=>setData(d=>({...d,dhyanGoal:d.dhyanGoal+5}))}/></View>
          <Pressable accessibilityRole="switch" accessibilityLabel="ध्यान पूर्ण होने पर ध्वनि" accessibilityState={{checked:data.meditationSound}} onPress={()=>setData(d=>({...d,meditationSound:!d.meditationSound}))} style={[s.settingToggle,{borderColor:c.line}]}><Text style={{color:c.ink,fontWeight:"700"}}>ध्यान पूर्ण होने पर ध्वनि</Text><Text style={{color:c.gold,fontWeight:"800"}}>{data.meditationSound?"ON":"OFF"}</Text></Pressable>
          <View style={{height:1,backgroundColor:c.line,marginVertical:14}}/>
          <Text style={[s.settingLabel,{color:c.ink}]}>हनुमान जी का चित्र</Text>
          {data.photo?<Image source={{uri:data.photo}} style={s.photoPreview}/>:<View style={[s.photoPlaceholder,{backgroundColor:c.surface2,borderColor:c.line}]}><Text style={{fontSize:12,color:c.muted}}>अपना प्रिय चित्र चुनें</Text></View>}
          <View style={s.row}><View style={{flex:1}}><Button label="गैलरी से चुनें" onPress={pickPhoto}/></View>{!!data.photo&&<Button label="हटाएँ" quiet small onPress={()=>setData(d=>({...d,photo:null}))}/>}</View>
          <View style={{height:1,backgroundColor:c.line,marginVertical:14}}/>
          <Text style={[s.settingLabel,{color:c.ink}]}>आपका डेटा</Text>
          <Text style={[s.helperText,{color:c.muted,marginBottom:8}]}>आपका jap डेटा इस फ़ोन पर सेव होता है और Google खाते में अपने आप sync होता है।</Text>
          <View style={s.row}><View style={{flex:1}}><Button label="Backup export" onPress={exportData}/></View><View style={{flex:1}}><Button label="Backup import" quiet onPress={importData}/></View></View>
          <Text style={[s.helperText,{color:c.muted,marginTop:8}]}>Health Connect से कोई डेटा साझा नहीं किया जाता।</Text>
        </Card>
        <Card>
          <SectionTitle children="आपका Google खाता" sub="निजी जाप • सुरक्षित Cloud Backup"/>
          <View style={s.accountHeader}>
            <View style={[s.accountAvatar,{backgroundColor:c.soft}]}><Text style={{fontSize:20,color:c.gold}}>G</Text></View>
            <View style={{flex:1}}>
              <Text style={[s.historyTitle,{color:c.ink}]}>{authUser.displayName||"Google account"}</Text>
              <Text style={[s.historySub,{color:c.muted}]}>{authUser.email||authUser.uid}</Text>
            </View>
            <View accessibilityRole="text" accessibilityLiveRegion="polite" style={[s.syncBadge,{backgroundColor:syncStatus==="synced"?"#DDF2E1":c.soft}]}>
              <Text style={{fontSize:10,fontWeight:"800",color:syncStatus==="synced"?"#27643C":c.ink}}>{syncStatus==="synced"?"SYNCED":syncStatus==="syncing"?"SYNCING":"PENDING"}</Text>
            </View>
          </View>
          {!!syncNote&&<Text style={[s.helperText,{color:c.muted}]}>{syncNote}</Text>}
          <View style={s.row}>
            <View style={{flex:1}}>
              <Button label={syncStatus==="syncing"?"Syncing…":"Sync now"} onPress={retryCloudSync}/>
            </View>
            <View style={{flex:1}}><Button label="Sign out" quiet onPress={handleGoogleSignOut}/></View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="खाता और Cloud Data स्थायी रूप से हटाएँ" onPress={handleDeleteAccount} style={s.deleteAccountButton}>
            <Text style={s.deleteAccountText}>खाता और Cloud Data स्थायी रूप से हटाएँ</Text>
          </Pressable>
          <Text style={[s.helperText,{color:c.muted}]}>आपके डेटा पर केवल आपका Firebase UID access कर सकता है। डिवाइस-विशिष्ट फोटो और डाउनलोडेड चित्र Cloud पर नहीं भेजे जाते।</Text>
        </Card>
        <Text style={[s.footerNote,{color:c.muted}]}>शांति बाहर नहीं, भीतर मिलती है।  ·  जय श्री राम</Text>
      </>}
    </Animated.ScrollView>
    {!data.distractionFree&&<View style={[s.bottomNav,{backgroundColor:c.nav,borderTopColor:c.line}]}>
      {navItems.map(item=>{
        const active=tab===item.key;
        return <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={item.label} accessibilityState={{selected:active}} onPress={()=>selectTab(item.key)} style={s.navItem}>
          <View style={[s.navIconWrap,active&&{backgroundColor:dark?"#32324E":"#F5E8D8"}]}>
            <Text style={[s.navSymbol,{color:active?c.gold:c.muted}]}>{item.symbol}</Text>
          </View>
          <Text style={[s.navLabel,{color:active?c.ink:c.muted,fontWeight:active?"800":"500"}]}>{item.label}</Text>
          {active&&<View style={[s.navActiveDot,{backgroundColor:c.gold}]}/>}
        </Pressable>;
      })}
    </View>}
    <Modal transparent visible={naamOpen} animationType="slide" onRequestClose={()=>setNaamOpen(false)}>
      <Pressable accessibilityLabel="बंद करें" onPress={()=>setNaamOpen(false)} style={{flex:1,backgroundColor:"rgba(0,0,0,0.5)",justifyContent:"flex-end"}}>
        <Pressable onPress={()=>{}} style={{backgroundColor:c.surface,borderTopLeftRadius:26,borderTopRightRadius:26,padding:18,paddingBottom:28,maxHeight:"85%"}}>
          <Text accessibilityRole="header" style={{color:c.ink,fontSize:19,fontWeight:"800",fontFamily:"Tiro",marginBottom:2}}>कौन सा नाम जपना है?</Text>
          <Text style={{color:c.muted,fontSize:12,marginBottom:12}}>आपका कुल जाप, लक्ष्य और क्रम सब नामों के साथ गिना जाता है।</Text>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {NAAMS.map(n=>{
              const selected=data.naam===n.id;
              const shown=n.id==="custom"?naamInfo("custom",customDraft||data.customNaam):n;
              return <View key={n.id}>
                <Pressable accessibilityRole="radio" accessibilityState={{selected}} accessibilityLabel={n.id==="custom"?"अपना नाम":n.english} onPress={()=>{
                  if(n.id==="custom"){
                    const text=cleanCustomNaam(customDraft||data.customNaam);
                    if(!text)return;
                    setData(d=>({...d,naam:"custom",customNaam:text}));
                  }else setData(d=>({...d,naam:n.id}));
                  setNaamOpen(false);
                }} style={{flexDirection:"row",alignItems:"center",paddingVertical:12,paddingHorizontal:12,borderRadius:16,marginBottom:6,borderWidth:1,borderColor:selected?c.gold:c.line,backgroundColor:selected?c.soft:"transparent"}}>
                  <View style={{width:46,height:46,borderRadius:14,backgroundColor:"#24214D",alignItems:"center",justifyContent:"center",marginRight:12}}><Text numberOfLines={1} adjustsFontSizeToFit style={{color:GOLD,fontFamily:"Tiro",fontSize:shown.mark.length>3?12:16,paddingHorizontal:2}}>{shown.mark}</Text></View>
                  <View style={{flex:1}}>
                    <Text style={{color:c.ink,fontWeight:"800",fontSize:15}}>{n.id==="custom"?"अपना नाम / मंत्र":n.title}</Text>
                    <Text style={{color:c.muted,fontSize:12}}>{n.id==="custom"?"जो भी नाम आप जपना चाहें":n.tag+"  ·  "+n.english}</Text>
                  </View>
                  {selected&&<Text style={{color:c.gold,fontSize:18,fontWeight:"900"}}>✓</Text>}
                </Pressable>
                {n.id==="custom"&&<TextInput value={customDraft} onChangeText={setCustomDraft} maxLength={CUSTOM_MAX} placeholder="जैसे: साईं राम, वाहे गुरु…" placeholderTextColor={c.muted} accessibilityLabel="अपना नाम लिखें" style={{borderWidth:1,borderColor:c.line,borderRadius:14,paddingHorizontal:14,paddingVertical:10,color:c.ink,marginBottom:10,fontFamily:"Tiro",fontSize:16}}/>}
              </View>;
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
    <Modal visible={!data.onboardingComplete} animationType="fade" onRequestClose={()=>{}}>
      <SafeAreaView style={{flex:1,backgroundColor:night.bg,justifyContent:"center",padding:24}}>
        <LinearGradient colors={["#10172C","#24214D","#69412F"]} style={{borderRadius:28,padding:24}}>
          <Text style={{fontSize:30,color:GOLD,textAlign:"center",fontFamily:"Tiro"}}>श्री राम</Text>
          <Text accessibilityRole="header" style={[s.authTitle,{textAlign:"center",marginTop:12}]}>{t(data.language,"onboardingTitle")}</Text>
          <Text style={[s.authCopy,{marginBottom:18}]}>{t(data.language,"onboardingBody")}</Text>
          <Text style={[s.settingLabel,{color:"#FFF8ED"}]}>{t(data.language,"language")}</Text>
          <View style={s.chipsRow}><Chip label="हिन्दी" active={data.language==="hi"} onPress={()=>setData(d=>({...d,language:"hi"}))}/><Chip label="English" active={data.language==="en"} onPress={()=>setData(d=>({...d,language:"en"}))}/></View>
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
    <Modal transparent visible={meditationCompleted} animationType="fade" onRequestClose={()=>setMeditationCompleted(false)}>
      <View style={s.celebrationBackdrop}>
        <LinearGradient colors={["#10172C","#29234E","#76513F"]} style={s.celebrationCard}>
          <Text style={s.completionEyebrow}>ध्यान पूर्ण हुआ</Text>
          <Text style={s.completionTitle}>शांति और स्मरण 🙏</Text>
          <Text style={s.completionMantra}>हरे राम हरे राम{ "\n" }राम राम हरे हरे।{ "\n\n" }हरे कृष्ण हरे कृष्ण{ "\n" }कृष्ण कृष्ण हरे हरे॥</Text>
          <Text style={s.completionNote}>कुछ क्षण इस नाम-स्मरण के साथ शांत रहें।</Text>
          <Pressable onPress={()=>setMeditationCompleted(false)} style={s.celebrationButton}><Text style={s.celebrationButtonText}>जय श्री राम</Text></Pressable>
        </LinearGradient>
      </View>
    </Modal>
    <Modal transparent visible={celebration!==null} animationType="fade" onRequestClose={()=>setCelebration(null)}>
      <View style={s.celebrationBackdrop}>
        <LinearGradient colors={["#24214D","#58416D","#9B542F"]} style={s.celebrationCard}>
          <LottieView key={celebration===null?"five-thousand":String(celebration)} source={require("./assets/animations/jap-celebration.json")} autoPlay={!data.reduceMotion} loop={false} style={s.celebrationLottie}/>
          <Text style={s.celebrationOm}>श्री राम</Text>
          <Text style={s.celebrationEyebrow}>नाम-स्मरण का सुंदर पड़ाव</Text>
          <Text style={s.celebrationTitle}>जय श्री राम 🙏</Text>
          <Text style={s.celebrationNumber}>{celebration===null?"":en(celebration)}</Text>
          <Text style={s.celebrationBody}>कुल जाप पूरे हुए</Text>
          <Text style={s.celebrationMessage}>एक-एक नाम से मन को प्रभु-स्मरण की ओर लौटाते रहें। आपकी साधना मंगलमय हो।</Text>
          <Pressable onPress={()=>setCelebration(null)} style={s.celebrationButton}><Text style={s.celebrationButtonText}>राम नाम जारी रखें</Text></Pressable>
        </LinearGradient>
      </View>
    </Modal>
  </SafeAreaView>;
}

const s=StyleSheet.create({
  topbar:{flexDirection:"row",alignItems:"center",gap:11,marginBottom:16},
  brandMark:{width:42,height:42,borderRadius:15,backgroundColor:"#24214D",alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:"#B98C52",overflow:"hidden"},
  brandLottie:{position:"absolute",width:66,height:66,opacity:0.85},
  brandRam:{fontSize:16,color:GOLD,fontFamily:"Tiro",fontWeight:"900"},
  authBrandRam:{fontSize:27,color:GOLD,fontFamily:"Tiro",fontWeight:"900"},
  brandTitle:{fontSize:17,fontWeight:"800",fontFamily:"Tiro"},
  brandSubtitle:{fontSize:8,letterSpacing:1.1,marginTop:2,fontWeight:"700"},
  streakPill:{paddingHorizontal:12,paddingVertical:8,borderRadius:16,borderWidth:1,flexDirection:"row",alignItems:"center",gap:6},
  welcomeRow:{flexDirection:"row",alignItems:"flex-end",justifyContent:"space-between",marginBottom:13},
  greeting:{fontSize:13},dateLine:{fontSize:15,fontWeight:"800",fontFamily:"Tiro",marginTop:3},
  mantraTag:{fontSize:11,fontWeight:"700",letterSpacing:.4,paddingBottom:2},
  hero:{borderRadius:28,padding:19,overflow:"hidden",marginBottom:18,borderWidth:1,borderColor:"rgba(255,255,255,0.13)"},
  heroGlowOne:{position:"absolute",width:230,height:230,borderRadius:120,backgroundColor:"rgba(230,173,99,0.12)",top:85,left:-90},
  heroGlowTwo:{position:"absolute",width:180,height:180,borderRadius:100,backgroundColor:"rgba(143,130,220,0.12)",right:-70,bottom:10},
  heroTop:{flexDirection:"row",alignItems:"flex-start",justifyContent:"space-between"},
  heroEyebrow:{color:"#E8C88E",fontSize:9,fontWeight:"800",letterSpacing:2},
  heroHeading:{color:"#FFF8ED",fontSize:21,fontWeight:"800",fontFamily:"Tiro",marginTop:5},
  liveBadge:{flexDirection:"row",alignItems:"center",gap:6,paddingHorizontal:9,paddingVertical:6,borderRadius:12,backgroundColor:"rgba(255,255,255,0.1)",borderWidth:1,borderColor:"rgba(255,255,255,0.14)"},
  liveDot:{width:6,height:6,borderRadius:5,backgroundColor:"#A6D9A7"},
  liveText:{color:"#E8E8F0",fontSize:8,fontWeight:"800",letterSpacing:1},
  heroInstruction:{color:"rgba(255,248,237,0.68)",fontSize:12,marginTop:8,fontFamily:"Tiro"},
  malaWrap:{width:250,height:250,alignSelf:"center",marginTop:8,marginBottom:7,alignItems:"center",justifyContent:"center"},
  malaBeadOrbit:{position:"absolute",width:250,height:250},
  malaBead:{position:"absolute",borderRadius:8,borderWidth:1,alignItems:"center",justifyContent:"center",shadowColor:"#3E2415",shadowOpacity:0.48,shadowRadius:3,elevation:3},
  malaBeadGloss:{position:"absolute",left:1.2,top:1.1,width:3.2,height:2.5,borderRadius:3,backgroundColor:"#F0C99B",transform:[{rotate:"-28deg"}]},
  malaGuruThread:{position:"absolute",left:123,top:23,width:4,height:8,borderRadius:3,backgroundColor:"#9D2330"},
  malaGuruBead:{position:"absolute",left:116,top:8,width:18,height:18,borderRadius:10,backgroundColor:"#B51F36",borderWidth:1.5,borderColor:"#F2B86B",alignItems:"center",justifyContent:"center",shadowColor:"#3D101B",shadowOpacity:0.55,shadowRadius:4,elevation:5},
  malaGuruBeadHighlight:{width:5,height:5,borderRadius:3,backgroundColor:"#F28B79",position:"absolute",left:3,top:3},
  malaGuruFeather:{position:"absolute",left:120,top:-15,width:11,height:24,borderTopLeftRadius:10,borderTopRightRadius:10,borderBottomLeftRadius:10,borderBottomRightRadius:2,backgroundColor:"#D1263B",borderWidth:1,borderColor:"#F4A15E",transform:[{rotate:"34deg"}],shadowColor:"#3D101B",shadowOpacity:0.4,shadowRadius:2,elevation:3},
  malaGuruFeatherVein:{position:"absolute",left:4,top:3,width:1.4,height:17,borderRadius:2,backgroundColor:"#FFD08A",transform:[{rotate:"-18deg"}]},
  malaGuruFeatherBarbLeft:{position:"absolute",left:1,top:8,width:4,height:1.3,backgroundColor:"#FFB0A0",transform:[{rotate:"-28deg"}]},
  malaGuruFeatherBarbRight:{position:"absolute",right:1,top:12,width:4,height:1.3,backgroundColor:"#FFB0A0",transform:[{rotate:"-28deg"}]},
  malaTap:{width:168,height:168,borderRadius:100,backgroundColor:"rgba(13,20,48,0.72)",borderWidth:1,borderColor:"rgba(246,200,121,0.42)",alignItems:"center",justifyContent:"center",shadowColor:"#000",shadowOpacity:.35,shadowRadius:22,elevation:8},
  malaTapHint:{fontSize:8,color:"rgba(255,248,237,0.62)",letterSpacing:1.7,fontWeight:"800"},
  malaRam:{fontSize:51,fontFamily:"Tiro",color:"#F8CE86",lineHeight:66},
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
  sectionTitle:{fontSize:18,fontWeight:"800",fontFamily:"Tiro"},
  sectionSub:{fontSize:11,marginTop:3},
  percentLabel:{fontSize:18,fontWeight:"900"},
  card:{borderRadius:22,padding:16,marginBottom:12,borderWidth:1,elevation:2,shadowColor:"#15203A",shadowOpacity:.05,shadowRadius:10,shadowOffset:{width:0,height:4}},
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
  dohaText:{fontSize:19,lineHeight:35,fontFamily:"Tiro",marginVertical:6},
  dohaSource:{fontSize:11,marginTop:10,fontFamily:"Tiro"},
  dohaFooter:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginTop:8},
  nextDoha:{paddingHorizontal:13,paddingVertical:9,borderRadius:12,backgroundColor:"rgba(207,153,81,0.18)"},
  meditationBanner:{borderRadius:21,padding:15,flexDirection:"row",alignItems:"center",gap:12},
  bannerIcon:{width:43,height:43,borderRadius:14,backgroundColor:"rgba(255,255,255,0.14)",alignItems:"center",justifyContent:"center"},
  bannerTitle:{fontSize:15,color:"#FFF8ED",fontFamily:"Tiro",fontWeight:"800"},
  bannerSub:{fontSize:10,color:"rgba(255,248,237,0.75)",marginTop:4},
  bannerArrow:{color:"#FFF4E4",fontSize:23},
  targetHero:{padding:22,borderRadius:27,marginBottom:16,overflow:"hidden"},
  targetEyebrow:{fontSize:9,fontWeight:"800",letterSpacing:1.9,color:"#E9CD98"},
  targetNumber:{fontSize:48,fontWeight:"900",color:"#FFF8ED",marginTop:12},
  progressTrackDark:{height:10,borderRadius:9,backgroundColor:"rgba(255,255,255,0.16)",overflow:"hidden",marginTop:8},
  targetSub:{color:"rgba(255,248,237,0.83)",fontSize:13,marginTop:12,fontWeight:"700"},
  targetQuote:{color:"rgba(255,248,237,0.6)",fontSize:12,marginTop:12,fontFamily:"Tiro"},
  metricGrid:{flexDirection:"row",flexWrap:"wrap",gap:9,marginBottom:8},
  metricLabel:{fontSize:11,fontWeight:"600"},
  metricValue:{fontSize:22,fontWeight:"900",marginTop:8},
  metricUnit:{fontSize:10,marginTop:1},
  projectionNumber:{fontSize:29,fontWeight:"900"},
  notice:{borderRadius:15,padding:13,flexDirection:"row",alignItems:"center",gap:10,marginTop:14},
  meditationHero:{borderRadius:28,padding:20,alignItems:"center",marginBottom:15},
  meditationHeading:{fontSize:27,fontFamily:"Tiro",fontWeight:"800",color:"#FFF8ED",marginTop:12},
  meditationSub:{color:"rgba(255,248,237,0.68)",fontSize:12,marginTop:4},
  timerRingOuter:{width:222,height:222,borderRadius:120,borderWidth:1,borderColor:"rgba(246,200,121,0.22)",alignItems:"center",justifyContent:"center",marginVertical:18,overflow:"visible"},
  breathingLottie:{position:"absolute",width:292,height:292,opacity:0.88},
  timerRingMiddle:{width:195,height:195,borderRadius:100,borderWidth:2,borderColor:"rgba(246,200,121,0.42)",alignItems:"center",justifyContent:"center"},
  timerRingInner:{width:170,height:170,borderRadius:90,backgroundColor:"rgba(10,16,40,0.35)",alignItems:"center",justifyContent:"center"},
  timerText:{fontSize:43,fontWeight:"300",color:"#FFF8ED",fontVariant:["tabular-nums"]},
  timerCaption:{fontSize:9,color:"#E9CD98",letterSpacing:2,marginTop:2,fontWeight:"800"},
  durationTitle:{fontSize:13,color:"#FFF8ED",fontFamily:"Tiro",fontWeight:"800",marginBottom:11},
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
  activityRing:{width:139,height:139,borderRadius:72,borderWidth:8,alignItems:"center",justifyContent:"center",position:"relative"},
  activityPct:{fontSize:25,fontWeight:"900"},
  activityLabel:{fontSize:11,fontWeight:"800",marginTop:2},
  activityValue:{fontSize:10,marginTop:2},
  chart:{height:170,flexDirection:"row",alignItems:"flex-end",justifyContent:"space-around",gap:6,paddingTop:12},
  barColumn:{flex:1,height:155,alignItems:"center",justifyContent:"flex-end"},
  barValue:{fontSize:8,marginBottom:5},
  barTrack:{height:110,width:"72%",borderRadius:9,justifyContent:"flex-end",overflow:"hidden"},
  barFill:{width:"100%",borderRadius:9},
  barDay:{fontSize:9,marginTop:6},
  bestValue:{fontSize:35,fontWeight:"900"},
  noteInput:{minHeight:110,borderWidth:1,borderRadius:16,padding:13,textAlignVertical:"top",fontSize:15,fontFamily:"Tiro",lineHeight:25},
  dayRow:{paddingVertical:11,borderBottomWidth:StyleSheet.hairlineWidth,flexDirection:"row",alignItems:"center"},
  notePreview:{fontSize:11,marginTop:5,lineHeight:17},
  settingLabel:{fontSize:13,fontWeight:"800",marginTop:12,marginBottom:8},
  settingRow:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},
  settingValue:{fontWeight:"900",fontSize:16},
  chipsRow:{flexDirection:"row",gap:8},
  chip:{borderWidth:1,paddingHorizontal:15,paddingVertical:9,borderRadius:13},
  settingToggle:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingVertical:13,borderBottomWidth:1},
  togglePill:{paddingHorizontal:13,paddingVertical:6,borderRadius:12},
  photoPreview:{width:"100%",height:180,resizeMode:"contain",borderRadius:16,marginVertical:8},
  photoPlaceholder:{height:100,borderRadius:16,borderWidth:1,borderStyle:"dashed",alignItems:"center",justifyContent:"center",gap:5},
  voiceIntro:{fontSize:11,fontWeight:"900",letterSpacing:.4},
  voiceCardTop:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:8},
  voiceType:{fontSize:10,fontWeight:"900",letterSpacing:.3},
  voiceIndex:{fontSize:10},
  voiceVerse:{fontSize:18,lineHeight:34,fontFamily:"Tiro",marginTop:4},
  voiceMeaning:{fontSize:12,lineHeight:20,marginTop:10,fontFamily:"Tiro"},
  premanandPhotoCard:{width:205,borderRadius:18,borderWidth:1,padding:10},
  premanandPhoto:{width:"100%",height:190,borderRadius:13,resizeMode:"cover",backgroundColor:"#2C294E"},
  completionEyebrow:{fontSize:11,color:"#F5DCA8",letterSpacing:1.6,fontWeight:"800",marginTop:12},
  completionTitle:{fontSize:25,color:"#FFF8ED",fontWeight:"900",fontFamily:"Tiro",marginTop:12},
  completionMantra:{fontSize:22,lineHeight:43,color:"#F8D89D",fontFamily:"Tiro",textAlign:"center",marginTop:24},
  completionNote:{fontSize:12,lineHeight:21,color:"rgba(255,248,237,0.75)",textAlign:"center",marginTop:18},
  celebrationBackdrop:{flex:1,backgroundColor:"rgba(4,7,18,0.78)",alignItems:"center",justifyContent:"center",padding:24},
  celebrationCard:{width:"100%",maxWidth:360,borderRadius:28,padding:24,alignItems:"center",borderWidth:1,borderColor:"#EAC47C"},
  celebrationLottie:{width:210,height:150,marginTop:-8,marginBottom:-10},
  celebrationOm:{fontSize:25,color:GOLD,fontFamily:"Tiro",fontWeight:"900"},
  celebrationEyebrow:{fontSize:10,color:"#F5DCA8",letterSpacing:1.1,marginTop:8},
  celebrationTitle:{fontSize:25,color:"#FFF8ED",fontWeight:"900",fontFamily:"Tiro",marginTop:12},
  celebrationNumber:{fontSize:42,color:GOLD,fontWeight:"900",marginTop:8},
  celebrationBody:{fontSize:14,color:"#FFF8ED",fontFamily:"Tiro"},
  celebrationMessage:{fontSize:13,lineHeight:23,textAlign:"center",color:"rgba(255,248,237,0.78)",marginTop:14,fontFamily:"Tiro"},
  celebrationButton:{marginTop:20,backgroundColor:"#F4CB80",borderRadius:15,paddingVertical:14,paddingHorizontal:22,width:"100%",alignItems:"center"},
  celebrationButtonText:{color:"#251D42",fontWeight:"900",fontSize:14},
  authGate:{flex:1,alignItems:"center",justifyContent:"center",padding:26},
  authBrandMark:{width:78,height:78,borderRadius:26,borderWidth:1.5,borderColor:"#D9AD61",backgroundColor:"rgba(255,255,255,0.06)",alignItems:"center",justifyContent:"center",marginBottom:16},
  authTitle:{fontFamily:"Tiro",fontSize:28,color:"#FFF7E9",fontWeight:"800"},
  authSubtitle:{fontSize:9,color:"#E7C68E",letterSpacing:2.4,marginTop:5,marginBottom:28},
  authCard:{width:"100%",maxWidth:400,borderRadius:24,padding:20,backgroundColor:"rgba(255,255,255,0.09)",borderWidth:1,borderColor:"rgba(246,200,121,0.28)"},
  authWelcome:{fontFamily:"Tiro",fontSize:21,color:"#FFF7E9",fontWeight:"800",textAlign:"center"},
  authCopy:{fontFamily:"Tiro",fontSize:13,lineHeight:23,color:"rgba(255,248,237,0.77)",textAlign:"center",marginTop:10},
  googleSignInButton:{minHeight:54,marginTop:22,backgroundColor:"#FFF",borderRadius:14,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:12,paddingHorizontal:16},
  googleG:{width:28,height:28,borderRadius:14,backgroundColor:"#F4F6FA",alignItems:"center",justifyContent:"center"},
  googleSignInText:{fontSize:15,fontWeight:"800",color:"#252A34"},
  authSetupNotice:{marginTop:20,padding:14,borderRadius:14,backgroundColor:"rgba(244,203,128,0.12)",borderWidth:1,borderColor:"rgba(244,203,128,0.3)"},
  authSetupTitle:{fontFamily:"Tiro",fontSize:15,fontWeight:"800",color:"#F4CB80",textAlign:"center"},
  authError:{color:"#FFC1B8",fontSize:12,lineHeight:19,textAlign:"center",marginTop:14},
  authFootnote:{color:"rgba(255,248,237,0.6)",fontSize:10,lineHeight:17,textAlign:"center",marginTop:18},
  authFooter:{fontFamily:"Tiro",fontSize:13,color:"#E8C88E",marginTop:22},
  accountHeader:{flexDirection:"row",alignItems:"center",gap:10},
  accountAvatar:{width:42,height:42,borderRadius:15,alignItems:"center",justifyContent:"center"},
  syncBadge:{paddingHorizontal:9,paddingVertical:6,borderRadius:10},
  deleteAccountButton:{paddingVertical:12,alignItems:"center",borderTopWidth:1,borderTopColor:"#E9DCD5",marginTop:10},
  deleteAccountText:{fontSize:12,fontWeight:"800",color:"#B44242"},
  footerNote:{textAlign:"center",fontSize:12,marginVertical:10,fontFamily:"Tiro"},
  bottomNav:{flexDirection:"row",borderTopWidth:1,paddingHorizontal:7,paddingTop:7,paddingBottom:5},
  heroPill:{paddingVertical:10,paddingHorizontal:16,borderRadius:999,borderWidth:1,borderColor:"rgba(255,248,237,0.35)",backgroundColor:"rgba(255,248,237,0.08)"},
  navItem:{flex:1,alignItems:"center",justifyContent:"center",gap:3,minWidth:0},
  navIconWrap:{width:40,height:30,borderRadius:11,alignItems:"center",justifyContent:"center"},
  navSymbol:{fontSize:19},
  navLabel:{fontSize:8},
  navActiveDot:{width:4,height:4,borderRadius:4,marginTop:1}
});
