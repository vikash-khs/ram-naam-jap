# Changelog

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
