# Firebase + Google sign-in setup for RamNaam Sadhana

The app is prepared for mandatory Google sign-in and private Firestore backup. The Firebase project and OAuth clients belong to your Google account.

## 1. Firebase project

1. Firebase project ID: `ramnaam-sadhna`.
2. Android app package: `com.ramnaamsadhana.jap`.
3. Enable **Google** in Authentication → Sign-in method.
4. Create a **Cloud Firestore** database in production mode.
5. Register the SHA-1 fingerprints for each Android signing certificate in Firebase Project settings → Your apps → Android app.

## 2. Android Google configuration

The repository includes `google-services.json` for project `ramnaam-sadhna`. Its Android package must remain exactly `com.ramnaamsadhana.jap`. The Expo config points to it with `expo.android.googleServicesFile`; the native Google sign-in config plugin consumes this file during prebuild.

The current JSON includes both OAuth clients:
- Android OAuth client (`client_type: 1`) for package `com.ramnaamsadhana.jap` and the current CI APK signing certificate SHA-1 `5e8f16062ea3cd2c4a0d547876baa6f38cabf625`.
- Web OAuth client (`client_type: 3`), used as `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` by the app.

The app must be signed with the matching certificate for the Android OAuth client to accept sign-in. If the signing key changes, register its SHA-1 in Firebase / Google Cloud Console and download a fresh `google-services.json`. After Play App Signing is enabled, also register the **Play App Signing certificate SHA-1** from Play Console → App integrity, then refresh the JSON. Do not replace the Web client ID with the Android client ID. Never commit OAuth client secrets, service-account JSON files, or private keys.

## 3. Deploy Firestore security rules

```bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only firestore:rules
```

The checked-in rules allow each authenticated Firebase UID to read/write only `users/{uid}/...`; all other paths are denied.

## 4. Build configuration

For local builds, copy `.env.example` to `.env.local` and fill in the values.

The production Firebase client configuration and Google OAuth Web client ID are read from `.env.production` in the repository root. These are public client configuration values embedded in the app bundle, not server credentials. Expo CLI loads `.env.production` during production bundle generation. Keep service-account JSON files, OAuth client secrets, and private keys out of this repository.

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

The repository includes Firebase Hosting pages:

- `https://ramnaam-sadhna.web.app/account-deletion.html`
- `https://ramnaam-sadhna.web.app/privacy.html`

Enable Hosting and add the Hosting domain `ramnaam-sadhna.web.app` under Authentication → Settings → Authorized domains, then deploy:

```bash
npm install -g firebase-tools
firebase login
firebase use --add
firebase deploy --only firestore:rules,hosting
```

Enter the resulting account-deletion URL in Play Console → App content → Account deletion, and the privacy-policy URL in the Store listing / App content fields. The web page re-confirms the user's identity before deleting their Firestore profile, daily records, sessions, current state and Firebase Authentication account. A content-free deletion marker lets other devices remove their cached local data when they next reconnect.
