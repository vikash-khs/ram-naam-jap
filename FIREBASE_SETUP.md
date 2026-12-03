# Firebase + Google sign-in setup for RamNaam Sadhana

The app is prepared for mandatory Google sign-in and private Firestore backup. A Firebase project and OAuth client belong to your Google account, so create them in the Firebase / Google Cloud Console before enabling sign-in.

## 1. Create Firebase project

1. Open https://console.firebase.google.com/ and create a project (for example `ramnaam-sadhana`).
2. Add an Android app using the exact package name `com.ramnaamsadhana.jap`.
3. In Authentication → Sign-in method, enable **Google**.
4. Create a **Cloud Firestore** database in production mode.
5. In Project settings, add a **Web app** and copy its Firebase config values into `.env.local` (see `.env.example`).

## 2. Configure Google OAuth

1. In Google Cloud Console → APIs & Services → Credentials, create an OAuth client ID of type **Web application**. Set it as `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
2. Create/register an **Android OAuth client** with package `com.ramnaamsadhana.jap` and the matching SHA-1.
3. Register the SHA-1 for your test/upload key and, after Play App Signing is enabled, the **Play App Signing certificate SHA-1** from Play Console → App integrity.
4. Use the **Web** client ID in the app. Do not use the Android client ID for `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.

The app passes an explicit Web client ID to the native Google Credential Manager integration, so the Android build does not need a checked-in `google-services.json`. Google still validates the Android package name and signing SHA-1.

## 3. Deploy Firestore security rules

```bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only firestore:rules
```

The checked-in rules allow each authenticated Firebase UID to read/write only `users/{uid}/...`; all other paths are denied.

## 4. Add build variables

For local builds, copy `.env.example` to `.env.local` and fill in the values.

The production client configuration is read from `.env.production` in the repository root. These values are Firebase client configuration and a Google OAuth Web client ID; they are embedded in the app bundle and are not server credentials. Expo CLI loads `.env.production` during production bundle generation. Keep service-account JSON files, OAuth client secrets, and private keys out of this repository.

For local development, copy `.env.production` to `.env.local` (or copy `.env.example` and fill in the same values). Do not commit `.env.local`. The GitHub Actions workflow validates `.env.production` before building.

## 5. Local history, account separation, and deletion

- On first Google sign-in, the existing unclaimed local jap history is merged with that account's cloud data and uploaded.
- Aggregate counters use the larger snapshot value to avoid counting the same old backup twice. Daily entries merge by date and meditation sessions merge by session ID.
- Device photo paths and downloaded gallery images remain local; those URIs cannot be restored on another phone.
- After migration, local storage is namespaced by Firebase UID. Switching Google accounts on the same phone does not upload the previous account's local data.
- Automatic sync runs after changes and when connectivity returns. AsyncStorage remains the immediate store and failed uploads remain pending until a retry.
- Account deletion requires a fresh Google confirmation, deletes this app's Firestore profile/state/days/sessions, then deletes the Firebase Authentication user and this phone's account-specific local copy.

No Google password, OAuth client secret, or service-account private key belongs in the app or repository.


## 6. Public account deletion and privacy pages

Google Play requires both an in-app account deletion action and an external web resource where users can initiate deletion. This repository includes Firebase Hosting pages:

- `https://<FIREBASE_PROJECT_ID>.web.app/account-deletion.html`
- `https://<FIREBASE_PROJECT_ID>.web.app/privacy.html`

After your Firebase project exists, enable Hosting and Google as a sign-in provider, add the Hosting domain (for example `<project-id>.web.app`) under Authentication → Settings → Authorized domains, then deploy:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only firestore:rules,hosting
```

Enter the resulting account-deletion URL in Play Console → App content → Account deletion, and the privacy-policy URL in the Store listing / App content fields. The web page uses Firebase Hosting's automatic configuration and Google popup sign-in. It re-confirms the user's identity before deleting their Firestore profile, daily records, sessions, current state and Firebase Authentication account. A content-free deletion marker lets other devices remove their cached local data when they next reconnect.
