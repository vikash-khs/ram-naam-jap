import AsyncStorage from "@react-native-async-storage/async-storage";
import {getApp, getApps, initializeApp} from "firebase/app";
import {
  GoogleAuthProvider,
  deleteUser,
  getAuth,
  initializeAuth,
  reauthenticateWithCredential,
  signInWithCredential,
  signOut,
  type User
} from "firebase/auth";
import {getFirestore, initializeFirestore} from "firebase/firestore";
import {googleAuthResponseMessage} from "../core/googleAuthMessages";
// @ts-ignore Firebase exposes this only from its React Native runtime entry point; shared .d.ts omits it.
import {getReactNativePersistence} from "firebase/auth";
import {
  GoogleOneTapSignIn,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse
} from "react-native-nitro-google-signin";

// Expo inlines only direct, dot-notation EXPO_PUBLIC_ references at bundle time.
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || ""
};
export const googleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "";
export const firebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId &&
  firebaseConfig.appId && firebaseConfig.messagingSenderId && googleWebClientId
);

const firebaseApp = firebaseConfigured
  ? (getApps().length ? getApp() : initializeApp(firebaseConfig))
  : null;

let authInstance:ReturnType<typeof getAuth>|null=null;
if(firebaseApp){
  try{
    authInstance=initializeAuth(firebaseApp,{persistence:getReactNativePersistence(AsyncStorage)});
  }catch{
    // Fast refresh can evaluate this module more than once.
    authInstance=getAuth(firebaseApp);
  }
}
export const auth=authInstance;
// React Native has no browser streaming transport; long polling avoids the slow "is the connection streaming?" probe
// that can delay the first Firestore read by many seconds on some phones and networks.
function makeDb(){
  if(!firebaseApp)return null;
  try{return initializeFirestore(firebaseApp,{experimentalForceLongPolling:true});}
  catch{return getFirestore(firebaseApp);} // already initialised (fast refresh)
}
export const db=makeDb();

if(firebaseConfigured){
  // Explicit Web client ID lets Android use the native Credential Manager flow
  // without checking a generated google-services.json into the repository.
  GoogleOneTapSignIn.configure({
    webClientId:googleWebClientId,
    offlineAccess:false,
    autoSelectOnSignIn:false
  });
}

async function freshGoogleIdToken():Promise<string>{
  if(!firebaseConfigured)throw new Error("Firebase / Google sign-in details are not configured.");
  await GoogleOneTapSignIn.checkPlayServices();
  let response=await GoogleOneTapSignIn.signIn();
  if(isNoSavedCredentialFoundResponse(response))response=await GoogleOneTapSignIn.createAccount();
  if(isNoSavedCredentialFoundResponse(response))response=await GoogleOneTapSignIn.presentExplicitSignIn();
  if(!isSuccessResponse(response))throw new Error(googleAuthResponseMessage(response.type));
  if(!response.data.idToken)throw new Error("Google did not return an ID token. Check the Web OAuth client ID and Android SHA-1.");
  return response.data.idToken;
}

export async function signInWithGoogle():Promise<User>{
  if(!auth)throw new Error("Firebase is not configured. Complete FIREBASE_SETUP.md first.");
  const credential=GoogleAuthProvider.credential(await freshGoogleIdToken());
  return (await signInWithCredential(auth,credential)).user;
}

export async function reauthenticateWithGoogle(user:User):Promise<void>{
  if(!auth||!firebaseConfigured)throw new Error("Firebase is not configured.");
  // Account deletion is destructive, so require the explicit interactive Google picker.
  await GoogleOneTapSignIn.checkPlayServices();
  const response=await GoogleOneTapSignIn.presentExplicitSignIn();
  if(!isSuccessResponse(response))throw new Error(googleAuthResponseMessage(response.type,"reauthentication"));
  if(!response.data.idToken)throw new Error("Google did not return an ID token. No account data was deleted. Check the Web OAuth client ID and Android SHA-1.");
  const credential=GoogleAuthProvider.credential(response.data.idToken);
  await reauthenticateWithCredential(user,credential);
}

export async function signOutFromGoogle():Promise<void>{
  if(auth)await signOut(auth);
  try{await GoogleOneTapSignIn.signOut();}catch{/* Firebase sign-out already succeeded. */}
}

export async function deleteSignedInUser(user:User):Promise<void>{
  await deleteUser(user);
}
