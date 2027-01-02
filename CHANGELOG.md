# Changelog

## 1.16.0 — Insight-led Trends (January 2027)

### New Trends screen
The old Google Fit-style double ring is gone. Trends now explains your sadhana, in the style of Apple Health, Bevel and Gentler Streak:
- **Today**: jap and dhyan against your goals as simple bars, with malas, dhyan sessions and this week's jap.
- **Trends**: is daily jap and dhyan rising, steady or easing off? Compares the last 30 days with the 30 before,
  with a 13-week sparkline. Shows "still learning" until you have 3 weeks of history.
- **What helps your sadhana**: patterns from your own last 90 days. Examples: how much more you chant on days you also meditate,
  the effect of starting before 7 am, your strongest weekday, a day with room to grow, and momentum after a goal day.
  Only clear patterns (10% or more, with enough days on both sides) are shown.
- **Your usual range**: the middle half of your active days in the last month, the last 14 days plotted against it,
  and a gentle line about today. It works for jap or dhyan.
- Daily goals, weekly target, the calendar and Day / Week / Month / Year views stay below.

## 1.15.0 — Saffron temple theme (January 2027)

### New look
- **Saffron temple colours.** Warm ivory pages, saffron highlights and deep maroon text replace the Google Fit blue and grey.
  At night the app turns a dark temple brown with the same saffron.
- **The jap card is now saffron** (pitambar yellow for Radha naam), with a cream centre and cream beads.
  Meditation uses a deep dusk colour instead of teal.
- **New fonts.** Mukta for all text (drawn for Hindi and English together) and the Rozha One display serif for headings,
  the chanted name and big numbers.
- **New icons** in the bottom bar: folded hands (Jap), meditation, trends, trophy (Progress) and more.
- Rounder buttons, pill-shaped choices, cards with a soft warm border.

## 1.14.0 — Two phones, one jap count (January 2027)

### Fixed
- **Jap now appears on your other phone within seconds.** Before, a phone only fetched the other phone's jap when
  the app was reopened, so a phone left open (for example in always-on jap mode) never updated. Now each phone
  listens to your Google account's cloud copy and merges the other phone's jap live, while the app is open.
  Totals add up across both phones; nothing is lost or counted twice.
- Reopening the app now checks the cloud after 5 seconds instead of 30, and there is a full check every
  5 minutes as a fallback.

### New
- **Last synced time** in More → Your Google account, with a reminder that every phone must use the same Google account.

## 1.13.0 — Less clutter, anushthan, year view, Excel export (December 2026)

### New
- **Anushthan lengths.** The niyam card now lets you choose 11, 21, 30, 40 or 108 days before picking the daily jap
  (5,000 / 10,000 / 21,000). When it ends, "Again for N days" restarts the same anushthan.
- **Year view in Trends.** My activity now has Day / Week / Month / **Year**: twelve monthly bars for jap or dhyan,
  days the goal was met, your best month, and a month-by-month list. Tap a month to open it.
- **Daily history as Excel (CSV).** More → Backup → "Daily history as Excel (CSV)": one row per day with jap, malas,
  chanting minutes, dhyan minutes, sessions and your note.

### Removed (duplicates or rarely useful)
- Progress → Journey: today's rings, the today/yesterday/week tiles, the 7-day chart, "This month", "Last 6 months"
  and the 35-day grid. All of this is in **Trends** (Day / Week / Month / Year), which shows it better. Streaks,
  big-day badges, jap by name, chanting time, jap sessions, personal records, history and achievements stay.
- More → "Last seven days" (also in Trends).
- The 8 pm streak reminder: the niyam reminders (6 and 8 pm) and naam mahima (every 2 hours) cover the evening.
  Any already-scheduled streak reminder is cancelled.
- Wisdom → downloadable photo gallery. The verses and teachings stay.

No data is deleted; your jap, days, sessions and settings are unchanged.


## 1.12.0 — Google Fit dark mode and activity screens (December 2026)

### Changed
- **Trends laid out like Google Fit.** Today's double ring (dhyan minutes outside in teal, jap inside in blue) with the
  numbers in the middle; malas, sessions and this week's jap underneath; "Your daily goals" with a mini ring for each of
  the last 7 days and a tick on days both goals were met; "Your weekly target" with progress bars for jap and dhyan.
- **My activity with Day / Week / Month tabs.** Week: bars with a tick on every day that met the goal, a dashed goal
  line and a day-by-day list. Month: a calendar where each date's bubble grows with that day's minutes or jap, and
  weekly totals below. A Dhyan min / Jap switch chooses what the charts show. Tapping a bar, row or date opens that day.
- **Lighter typography.** Google Sans Regular for almost all text and Medium for emphasis, as in Google Fit.
- **Dark mode matches Google Fit**: #202124 page, #2A2B2F cards, Fit's teal (#00D9B1) and blue (#6E9CF7).
- Goal chips moved behind the edit button on the weekly target card.
- Adds react-native-svg for the rings.

## 1.11.0 — Modern look (December 2026)

### Changed
- **New Google Fit-style design.** Clean light-grey page with white cards (or dark grey in dark mode), Google blue as
  the main colour, rounded pill buttons and tonal chips, and a blue highlight on the active tab. Jap is shown in blue
  and dhyan in teal everywhere (rings, charts, calendar); goals met turn green. The meditation screen is teal; the
  1-crore card and celebrations are blue.
- The mala card is now white with a clean ring of beads in the chosen name's colour: saffron for Ram, yellow for
  Radha, blue for the others. The page background no longer changes colour with the name.

### Fixed
- **Calendar:** dates and their numbers overlapped on phones, and empty days were filled with dots. Each date now has
  a fixed-size cell showing only real values; today is highlighted and green means both goals were met.
- **Cloud sync status:** when sync is pending, More → Account now shows the reason (for example a Firebase error
  code) instead of a general message, so a stuck sync can be diagnosed.

## 1.10.0 — Trends and calendar (December 2026)

### New
- **Trends tab** (like Google Fit): choose your daily goals — dhyan 12, 24, 48, 60, 72, 84 or 120 minutes, and jap of
  at least 10,000 (10,000 / 21,600 / 50,000 / 1,00,000). See each week (Mon–Sun) and month as bar charts with the goal
  line, totals, daily average, days the goal was met, and the change from the week or month before. Go back to
  earlier weeks and months.
- **Calendar:** every date shows that day's jap and dhyan minutes; green means both goals were met. Tap a date to see
  jap, malas, dhyan time, sessions and your note.

### Changed
- The bottom bar is now Jap · Meditate · Trends · Progress · More. **Wisdom** moved into More (first item), with a
  back button; nothing in it was removed.

## 1.9.1 — Faster start (December 2026)

### Fixed
- **The app could take 1–2 minutes to open.** Before showing Home it waited for a Firestore check (was this account
  deleted on another phone?). That check now gets 2.5 seconds at most; a live listener still clears the phone's copy
  if the account was deleted. Firestore now uses long polling on React Native, which avoids slow connection probing.
- Naam-mahima reminders are no longer rebuilt every time the app opens: only missing ones are added, a few seconds
  after start, so the first taps stay smooth.

## 1.9.0 — Niyam and naam mahima (December 2026)

Install over 1.8.0 from the same link; your jap stay.

### New
- **30-day niyam.** On Home, choose a daily target (5,000, 10,000 or 21,000 jap) for 30 days. The card shows the day
  (e.g. day 3 of 30), today's count, how many are left, and the days completed and missed. If today's target is not
  met, reminders come at **6 pm and 8 pm** with a Gita verse on steady practice; once it is met they stop for the day.
- **Naam mahima every 2 hours (6 am–10 pm).** 600 different reminders, each pairing a verse quoted exactly from the
  Bhagavad Gita (68 verses) or Ramcharitmanas (21), or a summarised Premanand Ji teaching (11, labelled "भाव-सार",
  not word for word), with its reference and meaning, plus a short nudge in the app's own words. On by default;
  switch off in More → Reminders. Silent while a meditation is open.

### Changed
- Total-jap celebrations now come every **1 lakh** instead of every 5,000. Earlier 5,000-step entries stay in your
  data; the Progress card lists only the lakh milestones and shows how far the next one is.


### Distribution
- Direct APK download: every build of `main` is attached to a GitHub Release, with a permanent link to the newest
  APK (`releases/latest/download/RamNaam-Sadhana.apk`). No GitHub sign-in or zip needed.
- Google Play publishing is paused; the Play bundle workflow was removed (the checklist stays in PLAY_STORE.md).

## 1.8.0 — Sync you can trust, sessions, history (December 2026)

Upgrading is safe: existing counts, history and settings are kept exactly. Install over 1.7.0 (same signing key) and
sign in as before.

### New
- **Jap sessions.** Tap ⏱ *Start jap session* on Home to time one sitting: a live clock and count, Pause/Resume
  (chanting also resumes it), and Finish with a summary of jap, malas, time and pace. Sessions are saved, synced and
  listed in Progress. A running session survives closing the app and stays on the phone it was started on.
- **History.** Progress → *History* shows every day's jap, malas, chanting time, sessions and notes, grouped by
  month, with a tick on days the goal was met.
- **Achievements.** Progress → *Achievements*: 25 milestones (total jap up to 1 crore, big days, malas in a day,
  streaks, jap sessions) with the date each was first earned and progress toward the next ones. Computed from existing
  data, so nothing new is stored.

### Architecture
- Design tokens (`src/ui/theme.ts`: palettes, spacing, radius, type scale, touch size) with a theme context.
- Shared components (`src/ui/components.tsx`: Card, SectionTitle, Button, Chip, Toggle, ActivityRing, ModalHeader)
  and the style sheet (`src/ui/styles.ts`) moved out of `App.tsx` (about 330 lines smaller). These components were
  previously re-created on every render, which also re-mounted their children; they are now stable.

### Fixed
- **Two phones on one account now add up.** Jap chanted on two phones on the same day (or while one was offline)
  used to keep only the larger phone's count. Each install now keeps its own count per day and per name (a per-device
  ledger) and the cloud copy sums them. Undo stays per phone and survives syncing. (QA-02)

### Data safety
- Existing counts are migrated without change: old totals become the starting base, and copies written by older
  app versions are only ever used as a "never lower than" floor, so mixing versions can't lose more than before.
- 15 new tests cover migration, two-phone offline chanting, Undo across phones, old-version copies, backup re-import
  and 40 randomised two-phone sync histories.

### Quality
- Unit tests: 117 (from 87). End-to-end regression suite: 62 cases (from 56).
- An ESLint rule blocks importing every icon font at once (it would add about 4 MB to the APK).

## 1.7.0 — Experience and quality (December 2026)

### New
- **Vibration strength** for each jap: Off, Light, Medium or Strong, with a preview; also used in screen-off mode.
- **This month** on Progress: jap, malas, active days, average per day, how often the daily goal was met, and last month's total.
- **Last 6 months** chart of monthly jap.
- **Personal records**: best day, best week, best month, most malas in a day, longest streak and total active days.
- **Daily verse is optional**: hide it from Home in Settings.

### Fixed
- A milestone celebration could appear twice when two taps landed in the same moment.
- Backup import now validates and cleans the file and asks before merging (from 1.6.x QA).

### Quality
- ESLint with Expo's rules runs in CI and blocks new warnings; configuration is validated before the Android build.
- `npm run verify` runs type check, lint, config validation and all unit tests.
- Unit tests: 87. End-to-end regression suite: 56 cases.

### Data safety
- No stored data is removed or renamed. The old vibration on/off setting migrates to a strength (off → Off, on → Light), covered by a migration test.
