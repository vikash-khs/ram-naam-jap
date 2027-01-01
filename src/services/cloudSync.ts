import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  collection,deleteDoc,doc,getDoc,getDocs,limit,onSnapshot,query,serverTimestamp,setDoc,writeBatch,
  type DocumentData, type DocumentReference, type Unsubscribe
} from "firebase/firestore";
import type {AppData,DayRecord,Session} from "../core/storage";
import {db} from "./firebase";

const manifestKey=(uid:string)=>`ram-naam-cloud-manifest-v1:${uid}`;
type Manifest={days:string[];sessions:string[]};
type WriteOperation={ref:DocumentReference<DocumentData>;data:DocumentData};
// Serialize cloud writes per account. Debounced UI writes may otherwise race one another.
const writeQueues=new Map<string,Promise<void>>();
type SadhanaUser={displayName:string|null;email:string|null;photoURL:string|null};

function requireDb(){if(!db)throw new Error("Firebase is not configured yet.");return db;}
async function getManifest(uid:string):Promise<Manifest>{
  try{
    const raw=await AsyncStorage.getItem(manifestKey(uid));
    if(!raw)return {days:[],sessions:[]};
    const parsed=JSON.parse(raw) as Partial<Manifest>;
    return {days:Array.isArray(parsed.days)?parsed.days.filter(x=>typeof x==="string"):[],sessions:Array.isArray(parsed.sessions)?parsed.sessions.filter(x=>typeof x==="string"):[]};
  }catch{return {days:[],sessions:[]};}
}

export async function loadCloudData(uid:string):Promise<AppData|null>{
  const firestore=requireDb();
  const [profileSnap,stateSnap,daysSnap,sessionsSnap]=await Promise.all([
    getDoc(doc(firestore,"users",uid)),
    getDoc(doc(firestore,"users",uid,"state","current")),
    getDocs(collection(firestore,"users",uid,"days")),
    getDocs(collection(firestore,"users",uid,"sessions"))
  ]);
  if(!profileSnap.exists()&&!stateSnap.exists()&&daysSnap.empty&&sessionsSnap.empty)return null;
  const state=stateSnap.exists()?stateSnap.data():{};
  const days:Record<string,DayRecord>={};
  daysSnap.forEach(item=>{days[item.id]=item.data() as DayRecord;});
  const sessions:Session[]=[];
  sessionsSnap.forEach(item=>sessions.push(item.data() as Session));
  return {...state,days,sessions,photo:null,maharajPhotoUris:{}} as AppData;
}

async function performCloudSync(uid:string,user:SadhanaUser,data:AppData):Promise<void>{
  const firestore=requireDb();
  const manifest=await getManifest(uid);
  const {days,sessions,photo,maharajPhotoUris,...state}=data;
  void photo; void maharajPhotoUris;

  await setDoc(doc(firestore,"users",uid),{
    uid,displayName:user.displayName||"",email:user.email||"",photoURL:user.photoURL||"",
    provider:"google.com",updatedAt:serverTimestamp()
  },{merge:true});
  await setDoc(doc(firestore,"users",uid,"state","current"),{...state,updatedAt:serverTimestamp()},{merge:true});

  const operations:WriteOperation[]=[
    ...Object.entries(days||{}).filter(([date])=>!manifest.days.includes(date)||date===data.todayKey).map(([date,record])=>({
      ref:doc(firestore,"users",uid,"days",date),data:record as unknown as DocumentData
    })),
    ...(sessions||[]).filter(session=>!manifest.sessions.includes(session.id)).map(session=>({
      ref:doc(firestore,"users",uid,"sessions",session.id),data:session as unknown as DocumentData
    }))
  ];
  for(let start=0;start<operations.length;start+=400){
    const batch=writeBatch(firestore);
    for(const operation of operations.slice(start,start+400))batch.set(operation.ref,operation.data,{merge:true});
    await batch.commit();
  }
  await AsyncStorage.setItem(manifestKey(uid),JSON.stringify({
    days:[...new Set([...manifest.days,...Object.keys(days||{})])],
    sessions:[...new Set([...manifest.sessions,...(sessions||[]).map(session=>session.id)])]
  } satisfies Manifest));
}

/** Queue writes by UID so an older snapshot cannot finish after and overwrite a newer snapshot. */
export function syncCloudData(uid:string,user:SadhanaUser,data:AppData):Promise<void>{
  const previous=writeQueues.get(uid)||Promise.resolve();
  const next=previous.catch(()=>undefined).then(()=>performCloudSync(uid,user,data));
  writeQueues.set(uid,next);
  void next.finally(()=>{if(writeQueues.get(uid)===next)writeQueues.delete(uid);}).catch(()=>undefined);
  return next;
}

/** Calls back whenever another device has saved this account's state, so this phone can pull at once. */
/** The state document carries the per-phone ledger, so it alone is enough to bring in the other phone's jap (one read per change). */
export function watchCloudState(uid:string,onRemoteState:(writer:string,state:AppData)=>void,onError?:(e:unknown)=>void):Unsubscribe{
  return onSnapshot(doc(requireDb(),"users",uid,"state","current"),snapshot=>{
    if(!snapshot.exists()||snapshot.metadata.hasPendingWrites||snapshot.metadata.fromCache)return;
    const state=snapshot.data();
    const writer=state.ledgerWriter;
    if(typeof writer==="string")onRemoteState(writer,{...state,days:{},sessions:[],photo:null,maharajPhotoUris:{}} as unknown as AppData);
  },e=>onError?.(e));
}

const deletionMarkerRef=(uid:string)=>doc(requireDb(),"accountDeletionTombstones",uid);

/** Publicly readable, content-free deletion marker lets other signed-in devices clear offline caches. */
export async function getAccountDeletionMarker(uid:string):Promise<number|null>{
  const snapshot=await getDoc(deletionMarkerRef(uid));
  if(!snapshot.exists())return null;
  const deletedAt=snapshot.get("deletedAt");
  return deletedAt?.toMillis?.()??null;
}

export async function clearAccountDeletionMarker(uid:string):Promise<void>{
  await deleteDoc(deletionMarkerRef(uid));
}

export function watchAccountDeletion(uid:string,onDeleted:(deletedAt:number)=>void):Unsubscribe{
  return onSnapshot(deletionMarkerRef(uid),snapshot=>{
    if(snapshot.exists()){
      const deletedAt=snapshot.get("deletedAt");
      const timestamp=deletedAt?.toMillis?.();
      if(typeof timestamp==="number")onDeleted(timestamp);
    }
  });
}

async function deleteCollectionDocuments(uid:string,name:"days"|"sessions"):Promise<void>{
  const firestore=requireDb();
  const target=collection(firestore,"users",uid,name);
  while(true){
    const page=await getDocs(query(target,limit(400)));
    if(page.empty)break;
    const batch=writeBatch(firestore);
    page.docs.forEach(item=>batch.delete(item.ref));
    await batch.commit();
    if(page.size<400)break;
  }
}

/** Delete every app-owned Firestore path before the Firebase Auth account is removed. */
export async function deleteCloudData(uid:string):Promise<void>{
  const firestore=requireDb();
  await deleteCollectionDocuments(uid,"days");
  await deleteCollectionDocuments(uid,"sessions");
  await deleteDoc(doc(firestore,"users",uid,"state","current"));
  await deleteDoc(doc(firestore,"users",uid));
  // Written while the authenticated session is still valid. If a prior
  // deletion attempt already wrote it, leave that immutable marker untouched.
  const marker=deletionMarkerRef(uid);
  if(!(await getDoc(marker)).exists()){
    await setDoc(marker,{deletedAt:serverTimestamp()});
  }
  await AsyncStorage.removeItem(manifestKey(uid));
}
