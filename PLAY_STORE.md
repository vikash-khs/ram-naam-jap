# Publishing RamNaam Sadhana on Google Play

> **Paused (12 Dec 2026).** The app is distributed as a direct APK download (see README). This checklist is kept
> for reference only; the "Build Play Store release (AAB)" workflow was removed. To resume, restore
> `.github/workflows/play-release.yml` from git history.

Everything here can be done from a phone browser (use "Desktop site" for Play Console if pages look cramped).

## What you need first

- A **Google Play Console developer account** (one-time US$25, plus identity verification): https://play.google.com/console/signup
- **Personal accounts created after 13 Nov 2023 must run a closed test with at least 12 testers, each opted in for 14 days in a row,** before production is unlocked (Play Console Help, "App testing requirements for new personal developer accounts"). Start this early: friends, family and satsang group members with Android phones are ideal testers.
- The upload key (`upload-keystore.jks`) and its password, kept privately in your Google Drive.

## Step 1 — Add two GitHub secrets (one time)

In the repo on GitHub: **Settings → Secrets and variables → Actions → New repository secret**.

| Name | Value |
| --- | --- |
| `ANDROID_UPLOAD_STORE_PASSWORD` | the password from your private signing file |
| `ANDROID_UPLOAD_KEYSTORE_BASE64` | the long one-line text from your private signing file |

Never put these values in a file in the repository.

## Step 2 — Build the Play bundle

**Actions → "Build Play Store release (AAB)" → Run workflow.** When it finishes, download the `ram-naam-jap-play-aab` artifact and unzip it to get `app-release.aab`. Each run gets a higher version code automatically (1000 + run number), which Play requires for every upload.

## Step 3 — Create the app in Play Console

Create app → name **राम नाम साधना – Ram Naam Jap** → App → Free → accept declarations.

**Play App Signing:** keep the default (Google manages the app signing key; you upload with your upload key).

## Step 4 — Store listing

**App name (max 30):** `राम नाम साधना – Ram Naam Jap`

**Short description (max 80):**
`Naam jap counter with mala, meditation timer, streaks and daily progress.`

**Full description:**

```
राम नाम साधना is a calm, ad-free companion for daily naam jap and meditation.

• Tap-to-count mala with a 108-bead ring (27, 54, 108 or 216 beads)
• Choose your name: Ram, Sita Ram, Radha, Krishna, Radhe Krishna, Hare Krishna Maha Mantra, Sambh Sadashiv, Hanuman, Ganesh, Durga, Narayan — or type your own
• Screen-off jap mode: count with taps or the volume buttons while the phone is locked
• Log malas done on a physical mala, with Undo
• Daily goal, streaks, a 35-day progress map and big-day badges (10K to 50K jap in a day)
• Meditation timer (12 minutes to 6 hours, or any length) with temple bell, singing bowl, shankh and more
• Daily reminder and an evening streak reminder
• Home-screen widget showing today's jap, like a step counter
• Ramcharitmanas verses on the glory of the Name, with simple meanings
• Full Hindi and English
• Works offline; sign in with Google to back up and sync your sadhana across devices

Your data is private: only your own Google account can read it, and you can delete your account and all cloud data from inside the app at any time.
```

**Graphics** (in the `play-store-assets` folder; on a phone, open each file on GitHub and use *Download* in the ⋯ menu):
- App icon: `icon-512.png` (512×512)
- Feature graphic: `feature-graphic-1024x500.png`
- Phone screenshots: the 8 files in `phone-screenshots/` (1080×2160), in this order: Ram home, Radha home, jap session, screen-off mode, meditation, progress, achievements, Hindi home. They are real screens of version 1.8.0 with sample data.

**Category:** Lifestyle. **Tags:** Meditation, Religion & spirituality (choose what Play offers).

**Contact email:** your email. **Privacy policy:** `https://ramnaam-sadhna.web.app/privacy.html` (open it once to confirm it loads).

## Step 5 — App content forms

- **Privacy policy:** URL above.
- **Ads:** No ads.
- **App access:** Sign-in with Google is required. Choose "All or some functionality is restricted" and explain: "Sign in with any Google account; no special credentials are needed."
- **Content rating:** answer the questionnaire honestly (no violence, no user-to-user communication, no gambling) → expected rating Everyone / 3+.
- **Target audience:** 18 and over is the simplest choice (choosing under-13 brings Families policy requirements).
- **News app:** No.
- **Data safety** (matches what the app stores in Firebase):
  - Data collected: **Personal info → Name, Email address** (from Google sign-in; purpose: Account management). **App activity → Other user-generated content / App interactions** (jap counts, meditation sessions, private notes; purpose: App functionality).
  - Data shared with third parties: **No.**
  - Encrypted in transit: **Yes.**
  - Users can request deletion: **Yes** — in-app, and at `https://ramnaam-sadhna.web.app/account-deletion.html`.
- **Account deletion URL:** `https://ramnaam-sadhna.web.app/account-deletion.html`

## Step 6 — Keep Google sign-in working on the Play version (important)

Google re-signs Play downloads with its own key, so Firebase must know that key's fingerprint or **Google sign-in will fail for Play users**.

1. Play Console → your app → **Test and release → Setup → App signing**. Copy the **SHA-1** and **SHA-256** of the *App signing key certificate*. Also copy those of the *Upload key certificate*.
2. Firebase Console → project **ramnaam-sadhna** → Project settings → your Android app (`com.ramnaamsadhana.jap`) → **Add fingerprint** → add each of them.
3. No app change is needed afterwards.

## Step 7 — Closed test, then production

1. **Test and release → Testing → Closed testing → Create track.** Upload `app-release.aab`, add release notes.
2. Add testers by email (a Google Group is easiest) and share the opt-in link. You need **12 or more testers opted in for 14 consecutive days**.
3. After 14 days: **Dashboard → Apply for production**. Google usually replies within about a week.
4. Once approved: **Production → Create release** → upload the latest AAB → roll out.

## Notes

- The APK from the regular "Build Ram Naam Jap APK" workflow is signed differently from the Play version. Before installing from Play, uninstall the APK version; your jap is safe in your Google account and comes back after you sign in.
- If the upload key is ever lost or leaked, request an upload key reset in Play Console → App signing.

## Release notes for 1.8.0 (paste into "What's new", max 500 characters)

```
• Two phones on one Google account now add up — no jap is lost when both chant on the same day.
• Jap sessions: time one sitting with pause/resume and see jap, malas, time and pace at the end.
• History: every day's jap, malas, chanting time and notes, month by month.
• Achievements: 25 milestones up to 1 crore jap, with the date you earned each.
• Smoother screens and many small fixes.
```

Hindi:

```
• एक Google खाते पर दो फ़ोन का जाप अब जुड़ता है — एक ही दिन जप करने पर भी कोई जाप नहीं खोता।
• जाप सत्र: एक बैठक का समय, रोकें/फिर शुरू करें, और अंत में जाप, माला, समय और गति।
• इतिहास: हर दिन का जाप, माला, समय और नोट, महीने के अनुसार।
• उपलब्धियाँ: 1 करोड़ जाप तक 25 पड़ाव, प्राप्त होने की तारीख के साथ।
```
