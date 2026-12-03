import AsyncStorage from "@react-native-async-storage/async-storage";
import {getApp, getApps, initializeApp} from "firebase/app";
import {
  GoogleAuthProvider,
  deleteUser,
  getAuth,
  getReactNativePersistence,
  initializeAuth,
  reauthenticateWithCredential,
  signInWithCredential,
  signOut,
  type User
} from "firebase/auth";
import {getFirestore} from "firebase/firestore";
import {
  GoogleOneTapSignIn,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse
} from "react-native-nitro-google-signin";

const env = process.env as Record<string,string|undefined>;
const firebaseConfig = {
  apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY || "",
  authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || "",
  projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || "",
  storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || "",
  messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: env.EXPO_PUBLIC_FIREBASE_APP_ID || ""
};
export const googleWebClientId = env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || "";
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
export const db=firebaseApp?getFirestore(firebaseApp):null;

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
  if(!isSuccessResponse(response))throw new Error("Google sign-in was cancelled. Please try again.");
  if(!response.data.idToken)throw new Error("Google did not return an ID token. Check the Web OAuth client ID and Android SHA-1.");
  return response.data.idToken;
}

export async function signInWithGoogle():Promise<User>{
  if(!auth)throw new Error("Firebase is not configured. Complete FIREBASE_SETUP.md first.");
  const credential=GoogleAuthProvider.credential(await freshGoogleIdToken());
  return (await signInWithCredential(auth,credential)).user;
}

export async function reauthenticateWithGoogle(user:User):Promise<void>{
  if(!auth)throw new Error("Firebase is not configured.");
  const credential=GoogleAuthProvider.credential(await freshGoogleIdToken());
  await reauthenticateWithCredential(user,credential);
}

export async function signOutFromGoogle():Promise<void>{
  if(auth)await signOut(auth);
  try{await GoogleOneTapSignIn.signOut();}catch{/* Firebase sign-out already succeeded. */}
}

export async function deleteSignedInUser(user:User):Promise<void>{
  await deleteUser(user);
}
