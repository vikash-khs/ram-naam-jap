# Ram Naam Jap 🙏

An offline-first Hindi Ram Naam jap and meditation companion for Android, built with React Native, Expo and TypeScript.

## Build an installable APK using only a phone

1. Open **Actions** in this repository.
2. Choose **Build Ram Naam Jap APK**.
3. Tap **Run workflow**, then confirm on branch `main`.
4. Wait for tests, TypeScript validation and the Android release build.
5. Open the successful run's **Artifacts** section and download `ram-naam-jap-release-apk`.
6. Extract the ZIP and install `app-release.apk`.

The release APK embeds the JavaScript bundle; no Metro server, ChatGPT app, Expo EAS account or laptop is needed to run it. GitHub is used only to build the APK.

## Devotional features

- Meditation-first saffron, gold and deep-indigo UI with system/light/dark themes.
- Interactive 108-bead mala, per-tap soft feedback and a distinct ~1.2-second completion vibration on the 108th jap.
- Automatic daily rollover, continuing incomplete mala, undo, daily goal (minimum 100 malas), streak and local history.
- Celebration vibration and a celebration screen at every 5,000 total jap; each milestone is saved in the day note and milestone ledger.
- A source-referenced collection of 19 Ramcharitmanas Bal Kand verses connected with Ram Naam, with simple meanings.
- A dedicated **वाणी** tab with 11 Premanand Ji Maharaj naam-jap teaching summaries. These are clearly marked as *भाव-सार*, not verbatim quotations, and link back to the Bhajan Marg articles attributed to Maharaj Ji.
- A four-photo Premanand Ji gallery using Wikimedia Commons CC0 1.0 material. The gallery can download/cache the pictures on the device so they are available offline after the first download. Credits and source links are shown in the app.
- One-crore goal through 31 December 2027 with projection, required daily jap and mala count.
- Meditation durations: 12, 24, 48, 60, 120, 240 and 360 minutes, timestamp-based pause/resume/stop, scheduled local notification and session history.
- Jap and Dhyan rings, seven-day charts, daily notes, doha-of-the-mala, personal Hanuman Ji photo selection, and JSON backup/restore.
- Offline-first local persistence with Google sign-in, per-account Firebase Authentication and private Firestore backup. Jap remains usable locally after sign-in when connectivity is unavailable; failed cloud writes are retried when connectivity returns.

## Source notes

- Ramcharitmanas text is referenced to the Bal Kand Naam Mahima/Naam Vandana section on Avadhya: https://avadhya.in/reading/gosvami-tulasidasa/shriramcharitmanas/baal-kand
- Maharaj Ji teaching summaries link to Bhajan Marg pages credited to Shri Hit Premanand Ji Maharaj. They are not presented as exact quotations.
- Gallery photos are attributed to Beenu2024 on Wikimedia Commons and marked CC0 1.0 in their Commons file pages. The app links each image to its source and license.

## Developer checks

```bash
npm install
npm test
npm run typecheck
npx expo prebuild --platform android
```

## Known limitations

This is a personal devotional prototype and still needs testing on a physical phone. Meditation completion uses scheduled Android notifications, not a dedicated foreground service; Android battery policies can defer alerts. Health Connect writing is not included. The photo gallery requires an initial internet connection to download its CC0 images; once cached, those local copies can be viewed offline. Exact verse spelling may vary between printed editions; source labels are included for comparison.

## Account, privacy and backups

Google sign-in is currently required to enter the app. On first sign-in, unclaimed local jap history is migrated into that account and future local data is namespaced by Firebase UID. Cloud sync uses Firestore user-owned paths; local storage remains the immediate source of truth while offline. Users can export/import a JSON backup from the More tab and can request permanent account deletion in-app. Public privacy and account-deletion pages are maintained under `public/` and must be deployed to Firebase Hosting before they are used in a Play Store listing.

## Local data

Jap totals, notes, session history, milestone ledger, photo cache references and settings are stored on-device. Export a JSON backup before uninstalling or clearing app data.
