# Ram Naam Jap 🙏

An offline-first Hindi Ram Naam jap and meditation companion for Android, built with React Native, Expo and TypeScript.

## What is included

- A calm saffron, gold and deep-indigo interface with system/light/dark themes.
- Interactive 108-bead mala, tactile feedback, undo, daily goal and streak tracking.
- Source-referenced Ramcharitmanas verses and Premanand Ji Maharaj teaching summaries.
- Meditation timers, progress history, daily notes and JSON backup/restore.
- Local-first persistence with Google sign-in and account-scoped Firestore backup.

## Build an installable Android APK

1. Open **Actions** and choose **Build Ram Naam Jap APK**.
2. Run the workflow on the branch you want to build.
3. Download `ram-naam-jap-release-apk` from the successful run's Artifacts.
4. Extract and install `app-release.apk`.

The APK embeds the JavaScript bundle, so the app does not need a Metro server.

## Developer checks

```bash
npm ci
npm test -- --watchAll=false
npm run typecheck
npx expo prebuild --platform android
```

## Reliability notes

- Local jap history remains available when offline.
- Google-account data is isolated by Firebase UID on the device and in Firestore.
- Cloud writes are serialized per account to prevent overlapping snapshots racing.
- Invalid or outdated local preference/count fields are normalized to safe defaults on read.
- Export a JSON backup before uninstalling or clearing app data.
- The meditation timer and completion alerts should be tested on physical Android devices because OS battery policies can defer notifications.

## Privacy

Firestore rules restrict user documents to their authenticated owner. Device-selected photos are local-only and are not included in cloud sync.
Public privacy and account-deletion pages live under `public/`; deploy Firebase Hosting before using those URLs in a Play Store listing.


## UI refresh branch

The `ui/serene-jap-experience` branch contains a focused first-pass polish of the jap home screen: calmer spacing, a clearer visual hierarchy around the mala, a more compact daily-goal card, and a consistent animated tab transition. Existing accessibility settings (including Reduce Motion), offline storage, counting, undo, and backup flows are intentionally preserved. Review the branch and run the Android workflow before merging.
