# Ram Naam Jap 🙏

An offline-first Hindi Ram Naam jap and meditation companion for Android, built with React Native, Expo and TypeScript.

## What is included

- A calm saffron, gold and deep-indigo interface with system/light/dark themes.
- Interactive 108-bead mala, tactile feedback, undo, daily goal and streak tracking.
- Source-referenced Ramcharitmanas verses and Premanand Ji Maharaj teaching summaries.
- Meditation timers, jap sessions (timer with pause/resume and a summary), day-by-day history, achievements,
  daily notes and JSON backup/restore.
- Local-first persistence with Google sign-in and account-scoped Firestore backup. Several phones on one account
  add up (per-device ledger).

## Code layout

- `src/App.tsx` — screens and app state.
- `src/ui/` — design tokens (`theme.ts`), shared components (`components.tsx`) and styles (`styles.ts`).
- `src/core/` — pure, unit-tested logic: counting (`japCount.ts`), sync ledger (`ledger.ts`), cloud merge
  (`cloudMerge.ts`), storage and migrations (`storage.ts`), sessions, history, achievements, stats, pace, names, tones.
- `src/services/` — Firebase, cloud sync and the install ID.
- `src/widget/` — Android home-screen widget.

## Install on Android (direct APK)

**Download link (always the newest version):**
https://github.com/vikash-khs/ram-naam-jap/releases/latest/download/RamNaam-Sadhana.apk

Open the link on an Android phone, let the download finish, tap the file and allow "Install unknown apps" if asked.
No GitHub account, zip or Play Store is needed. To update, install the newer APK over the old one; your jap stay.

Every push to `main` builds the APK in **Actions → Build Ram Naam Jap APK** and attaches it to the GitHub Release
for the current version (`v<version>` from `app.json`). Bump the version for a new release entry; otherwise the
current release's APK is replaced.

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
- Multi-device sync uses a per-install jap ledger (`src/core/ledger.ts`): every install only changes its own entry,
  merges keep the newest version of each entry, and totals are the sum. Copies from older app versions act as floors.
  The install ID lives in the cache folder, which Android never backs up, so a restored phone gets its own entry.
- The meditation timer and completion alerts should be tested on physical Android devices because OS battery policies can defer notifications.

## Privacy

Firestore rules restrict user documents to their authenticated owner. Device-selected photos are local-only and are not included in cloud sync.
Public privacy and account-deletion pages live under `public/`; deploy Firebase Hosting before using those URLs in a Play Store listing.


## UI refresh branch

The `ui/serene-jap-experience` branch contains a focused first-pass polish of the jap home screen: calmer spacing, a clearer visual hierarchy around the mala, a more compact daily-goal card, and a consistent animated tab transition. Existing accessibility settings (including Reduce Motion), offline storage, counting, undo, and backup flows are intentionally preserved. Review the branch and run the Android workflow before merging.

## Always-On jap mode (AOD-style)

Open it from the home screen via **🌙 एओडी जप मोड**. It shows a pure-black, very dim clock + counter that you can tap to count.

- Shows over the lock screen (`showWhenLocked`) and keeps the screen awake while open.
- **Volume Up / Down count a jap while the phone is locked** (normal volume behaviour when unlocked).
- Lowest window brightness, deeper dimming after 10s idle, light haptic per count, success buzz on mala completion.
- Position drifts every minute to avoid OLED burn-in; auto-exits after 30 min idle to save battery.
- Long-press the bottom hint (or press Back) to close.

Note: Android does not let third-party apps draw on the system's real Always-On Display, so this mode keeps the screen on at minimum brightness instead. Best used while charging. Requires a fresh build (`expo prebuild` applies `plugins/withLockScreenJap.js`).

## Daily jap reminder

Settings → **दैनिक जप स्मरण** turns on a repeating daily notification (default 05:00, adjustable in 30-minute steps). The meditation timer only cancels its own bell, so it never removes your reminder. Android may delay notifications under aggressive battery saving, so exclude the app from battery optimisation on Xiaomi/Oppo/Vivo phones.

## Progress heatmap

The **प्रगति** tab shows the last 35 days as a weekday-aligned heatmap. Darker cells mean you got closer to (or reached) your daily goal; today is outlined.

## App icon and branding

Icons live in `assets/`: `icon.png`, `adaptive-icon.png` (+ monochrome for Android 13 themed icons), `splash-icon.png` and a white `notification-icon.png`. They are wired up in `app.json` and applied at `expo prebuild`.

## Progress extras

The Progress tab also shows current and longest streak, average jap per active day (last 30 days) and a one-tap **Share** button for today's jap.

## Choose which Naam to chant

Tap the name at the top-left of the home screen to open the picker: Ram, Sita-Ram, Radha, Krishna, Radhe Krishna, Hare Krishna Maha Mantra, Sambh Sadashiv, Hanuman, Ganesh, Durga, Narayan, or **your own name/mantra** (up to 16 characters). The mala centre, home tag, Always-On screen, reminders and share text all follow your choice. Daily totals, goal and streak count every name together; the Progress tab shows a per-name breakdown. Jap recorded before this feature is counted as Ram Naam.

## Simpler, cleaner screens

- Home is decluttered: one big tap circle, a single row for **Undo** and the screen-off mode, and a goal card with quick goal chips (1, 3, 5, 11, 21, 51, 108 malas) and a live "N malas left" message. (The goal can now be as low as 1 mala; the old home stepper forced it back above 100.)
- Navigation is down to five tabs: Sadhana, Dhyan, Vani, Progress, More. The one-crore Sankalp now lives inside Progress behind a **सफ़र / एक करोड़ संकल्प** switch.
- Settings are grouped into **जप**, **दिखावट और सुविधा** and **ध्यान**, with a new **keep screen on while chanting** option.

## Full English mode

Settings → Language → **English** switches the whole app: every screen, button, alert, notification, the Always-On screen, name picker (names shown as Ram, Radhe Krishna, Sambh Sadashiv…), the share text, and English meanings for all Ramcharitmanas verses and satsang teachings (the verses themselves stay in the original Devanagari). `src/core/i18nCoverage.test.ts` fails the build if untranslated Hindi text is added to the main screen.

## Meditation end tones

Pick the sound for when meditation ends on the **Meditate** tab (or in Settings): Temple bell, Singing bowl, Shankh, Wind chimes, Gong, Soft chime, the phone's default sound, or vibrate only. Tapping a tone plays a preview. With the app open the tone keeps ringing until you close the completion screen (can be turned off); with the phone locked it plays once with the notification on the alarm volume stream. Durations now include 36 minutes, and −5/−1/+1/+5 buttons set any length from 1 to 720 minutes.

Tones are synthesised (no third-party recordings) and live in `assets/sounds/`.

## Jap sounds

Settings → Jap: an optional wooden **bead click** on every jap, and an optional tone when a mala completes. Both mix with other audio, so a bhajan playing in another app keeps playing.

## Font

The UI uses **Google Sans**, the typeface Google Fit and other Google apps use. It covers both English and Hindi (Devanagari). Ramcharitmanas verses keep the Tiro Devanagari serif.

## Log malas from a physical mala

Tap **＋ Add malas** on the home card (or long-press the big circle) to add 1, 3, 5 or 11 malas at once, or type any number of jap. Streak, goal, per-name totals and milestones update exactly as if you had tapped. A notice with **Undo** appears for a few seconds in case of a mistake.

## Goal celebration

When today's count reaches your daily goal, a short notice and a success vibration mark the moment.

## Removed

- The "Hanuman ji picture" setting (the chosen picture was never shown anywhere), along with the gallery permission it needed.
- The meditation banner on Home (the Meditate tab already does this), a duplicate tagline in the home card, and the Health Connect note.

## Visual design pass

- Ionicons throughout: bottom navigation (with readable 11 pt labels), streak flame, home actions, goal edit and share.
- Home card actions are one even row of icon buttons (Add malas · Undo · Screen off).
- A golden sumeru bead replaces the red tassel at the top of the mala.
- Daily-goal editing is folded behind an edit button; goal chips wrap instead of overflowing.
- Progress stats are an even 2×2 grid; the 35-day heatmap now places every day under its weekday.
- Real toggle switches in Settings, pressed-state feedback on buttons and chips, softer card shadows.
- Remaining English-only labels (theme, backup, sync, sign out, high contrast) now follow the app language.

## Home-screen widget

Long-press your home screen → Widgets → **राम नाम जप**. It shows today's jap like a step counter, your goal progress, malas and streak, follows your chosen name and language, resets at midnight (refreshes at least every 30 minutes), and opens the app when tapped. The app updates it a moment after each jap.

## Google Play (paused)

The app is distributed as a direct APK download for now. [PLAY_STORE.md](PLAY_STORE.md) and `play-store-assets/`
are kept for reference if Play publishing is picked up again; the Play bundle workflow was removed.

## Niyam and naam mahima reminders

- **Niyam:** Home → *30-day niyam* → pick a daily target. Evening reminders at 6 pm and 8 pm until today's target is met.
- **Naam mahima:** a reminder every 2 hours from 6 am to 10 pm. Messages come from `src/data/naam-mahima.json`:
  Gita verse text from the public-domain [gita/gita](https://github.com/gita/gita) dataset (linked to IIT Kanpur's
  Gita Supersite), Ramcharitmanas verses with their source links, and Premanand Ji teachings as labelled summaries with
  links to Bhajan Marg. Meanings are the app's own. `src/core/mahima.ts` pairs each source with six different nudges
  (600 unique messages) and schedules a week ahead.

## Streaks and badges

- Evening 8 pm reminder, only on days with no jap yet (Settings → Jap; on by default).
- Streak celebrations at 7, 21, 40, 108 and 365 days; the streak can be hidden in Settings.
- Big-day badges for 10K, 20K, 30K, 40K and 50K jap in a single day, with a celebration and a Progress card.
- The header cloud icon shows Google sync status; the app also re-syncs every time it is opened.

## Colours by name

The jap card, mala centre and page tint follow the name being chanted: saffron *bhagwa* for Ram and Sita-Ram, *pitambar* yellow (as worn by Premanand Ji Maharaj) for Radha and Radhe Krishna, and the original indigo for other names. The name inside the mala stays in Devanagari in both languages.

## Chant with the meditation timer

On the Meditate tab, **Chant with mala** (default) opens a full-screen focus view when the session starts: the countdown on top, the tappable mala below, and Pause / End at the bottom. Tabs are hidden for the session, the screen stays on, and the Back button asks before ending. **Timer only** keeps the classic timer.

## Chanting time, pace and weekly summary

- **Chanting time** counts only while you tap (gaps over 30 seconds are left out). Progress shows today's time, your pace in jap per minute and this week's time; the home goal card estimates how long is left to your goal at your pace.
- **Tap any day** in the 35-day map to see that day's jap, malas and chanting time.
- **Sunday 7:30 pm weekly summary** notification with the week's jap, malas, active days and time (Settings → Jap).
- The first-launch screen now also asks which name you'll chant.

## Reliability fixes (Dec 2026)

- Celebrations and the goal notice no longer re-appear on every app launch or after a cloud sync.
- Taps made while the cloud copy is loading are kept, and a network reconnect no longer reloads the account.
- Syncing two phones on different days keeps the older phone's day in history; a stale device can no longer revive a broken streak.
- The bead ring restarts each day with today's count.
- Undo can't go below today's zero, restores the streak if today's only jap is undone, and Undo after "Add malas" removes only that addition.
- A meditation that ended while the app was closed is recorded at its real end time and doesn't ring again; a running session survives Android closing the app.
- Reminders are scheduled only after their notification channels exist.


## Development checks

Run everything CI runs before the Android build:

```
npm run verify   # type check + ESLint (no new warnings) + config validation + unit tests
```

`scripts/validate-config.js` fails fast on broken configuration (missing icons, sounds or plugins, mismatched versions or package ids, missing Firebase settings). See [CHANGELOG.md](CHANGELOG.md) for release notes.
