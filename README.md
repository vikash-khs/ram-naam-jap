# Ram Naam Jap 🙏

An offline-first Hindi devotional jap and meditation companion for Android, built with Expo, React Native and TypeScript.

## Build an installable APK from a phone

1. Open **Actions** in this GitHub repository.
2. Choose **Build Ram Naam Jap APK**.
3. Tap **Run workflow**, then confirm on branch `main`.
4. Wait for tests, TypeScript validation and the Android release build to finish.
5. Open the run's **Artifacts** section and download `ram-naam-jap-release-apk`.
6. Extract the ZIP and install `app-release.apk` on Android.

The release build bundles its JavaScript locally. It does not need Metro, ChatGPT, Expo EAS or a laptop to run. GitHub is used only to compile and distribute the APK.

## Experience

- A meditation-first home screen with a deep indigo devotional hero, gold accents, 108-bead mala visualization and one-touch Ram Naam counter.
- Saffron/gold daily intention progress, daily goal controls and milestone celebrations.
- A one-crore jap sankalp through 31 December 2027 with projected completion.
- Guided self-timed meditation choices: 12, 24, 48, 60, 120, 240 and 360 minutes.
- Scheduled local meditation completion notification, pause/resume/stop and session history.
- Jap and Dhyan activity rings, daily/weekly comparisons, seven-day chart and best day.
- Daily reflection notes, seven-day history, curated doha card with editable JSON verse collection.
- Personal Hanuman image from gallery, vibration/theme preferences and JSON backup/restore.
- Tiro Devanagari Hindi typography, system/light/dark themes, responsive safe-area layout.
- Offline local persistence; no account, analytics, ads, paid APIs or tracking SDK.

## Development

```bash
npm install
npm test
npm run typecheck
npx expo prebuild --platform android
```

## Known limitations

This remains a personal prototype requiring real-device testing. Meditation uses scheduled Android notifications, not a dedicated Android foreground service; Android battery management can delay notifications. Health Connect writing is not integrated and no health information is accessed. The exact textual recension and source references in `src/data/dohas.json` should be verified before extending. Streak and historic comparisons are straightforward local calculations and should be checked across date-boundary cases.

## Local data and backup

Records are stored on-device using AsyncStorage. Export a JSON backup before uninstalling or clearing app data, then restore it after reinstalling. The app does not sync your data to a server.
