# Ram Naam Jap 🙏

Offline-first personal Android jap and meditation companion built with React Native, Expo and TypeScript.

## Build the APK from your phone (no Expo account or laptop)

1. Open the repository's **Actions** tab: https://github.com/vikash-khs/ram-naam-jap/actions
2. Select **Build Ram Naam Jap APK**.
3. Tap **Run workflow** and confirm on branch `main`.
4. Wait for the run to complete successfully.
5. Open the run, then download the `ram-naam-jap-debug-apk` artifact.
6. Extract the artifact ZIP and install `app-debug.apk` on Android.

No EAS / Expo account is used. GitHub Actions performs the Android build. The app itself does not connect to ChatGPT, a remote database, or a paid service.

## Included in this initial prototype

- Local jap counter with undo, 108-bead progress ring and haptic feedback.
- Daily goal of at least 100 malas; unfinished mala progress carries over at midnight.
- Local day rollover, history, seven-day notes and lakh milestone notes/celebration.
- One-crore goal calculations through 31 December 2027, using Indian number formatting.
- Meditation timer with timestamp-based countdown, pause/resume/stop and scheduled notification.
- Basic Jap and Dhyan activity rings, comparisons and seven-day bar chart.
- Editable doha JSON collection, gallery photo selection and JSON backup/import.
- Tiro Devanagari Hindi font, saffron/indigo styling and light/dark/system theme selection.
- Unit tests for date rollover, lakh milestones and one-crore target maths.

## Developer commands

```bash
npm install
npm test
npx expo prebuild --platform android
```

## Known limitations / QA

This is an initial prototype. The APK has not yet been built or tested on a physical phone. Meditation completion uses scheduled Android notifications rather than a dedicated foreground service; Android battery policies can defer delivery. Health Connect integration is not enabled. Streak/history edge cases and photo persistence should be tested on the target device. Confirm the exact textual recension and source references in `src/data/dohas.json` before extending the verses. The app includes no analytics, advertisements, tracking SDK, paid API or login.

## Local data

Records are stored on-device using AsyncStorage. Export a JSON backup periodically. Clearing app storage or uninstalling the app may delete local data.
