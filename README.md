# Kinetiq

**A free, open-source gym app that works offline.** Log workouts, rest between sets with a lock-screen timer, track personal records and progress charts, and log your body weight. No account, no ads, no internet needed.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020.svg?logo=expo)](https://docs.expo.dev)
![Platforms](https://img.shields.io/badge/platforms-Android%20%7C%20iOS-lightgrey.svg)

> **Status:** early development. The core workout tracker (Phase 1) is complete and runs as a standalone Android app. iOS works in development and will ship later.

## Features

### Workout logging

- Start a workout, add exercises and log sets in a few taps.
- Each set shows what you did last time, so you know what to beat.
- Bodyweight exercises log reps only, with optional added weight.
- Edit or delete any set. Unfinished workouts survive the app being closed and can be resumed.
- Name a workout ("Push day") and add a short note. Names you used before are one tap away, and finishing an unnamed workout offers to name it.
- Large tap targets for sweaty hands, and the screen stays awake during a workout.
- The keyboard never covers the field you are typing in; the screen scrolls it into view.

### Train tab

- Start or resume a workout, or log a past one.
- A countdown (quick 30 s to 5 min presets, ±15 s) and a stopwatch for planks, warm-ups and other timed work, no workout needed. The countdown beeps at zero and notifies on the lock screen; both keep running when the app is closed.

### Log a past workout

- Forgot your phone, or forgot to press Start? Enter the workout afterwards with its date, start time and an optional duration. Future times are blocked.
- Start fast: copy a previous workout and adjust, or tap "Log again on another day" on any finished workout.
- "Last time", PR marks and records follow the workout date, not when you entered it. A heavier lift logged for an earlier date takes the PR from later sets.
- No rest timer or notifications; nothing is saved until you tap Save, and leaving asks before throwing your entries away.
- Warns when another workout is already logged around the same time, so nothing gets entered twice.
- Change the date and time of any finished workout later. Only when it happened changes; its sets stay the same.

### Exercise library

- 56 built-in exercises, searchable and filterable by muscle group and equipment.
- Create your own custom exercises.
- Edit a custom exercise (name, muscle group, equipment). Its past sets stay attached and show the new details.
- Create a variation of any exercise, for example a cable version of a dumbbell lift, in a couple of taps:
  - It starts with the original's details, and suggests a name when you pick different equipment ("Lateral Raise (Cable)").
  - It gets its own history, PRs and charts, and stays linked to the original ("Variation of …").
  - Created during a workout, it takes the original's place if you haven't logged any sets yet, otherwise it goes right below it.
- Built-in exercises can't be edited (they're shared across devices); create a variation instead.

### Rest timer

- Starts automatically after each set, using your default rest time.
- Add or remove 15 seconds, or skip it.
- A beep and vibration when rest is over, plus an on-time lock-screen notification.
- Keeps running even if the app is closed.

### Progress and records

- Estimated one-rep max (Epley formula) and most-reps charts for every exercise.
- Personal records:
  - heaviest weight
  - best estimated 1RM
  - most reps at each weight
  - best session volume
- New PRs are celebrated as you log them.
- Workout history with duration, sets and volume.

### History calendar

- A month calendar shows the days you trained, the days you marked as rest days, and missed days (empty days after your first workout, never today or the future).
- Swipe between months; the neighbouring months are drawn ahead of time, so it stays smooth. The week starts on the day your phone's region uses.
- A summary shows how many workouts you did that month, your rest and missed days, and your current streak (days in a row with a workout or rest day).
- Tap a training day to see its workouts; tap an empty day to mark it as a rest day or log a past workout on that date.

### Body weight

- Log your weight once per day, for today or any past day.
- A daily chart with a 7-day average trend line.

### Your data stays yours

- Everything is stored on your phone in a local database and works fully offline.
- Export all your data to a JSON backup file and import it on another phone.
- Backups made with older versions of the app still import.
- No account, no tracking, no ads.

### Design

- A clean, mostly black-and-white look with large numbers and clear headings, set in Inter and Inter Tight.
- One accent color, used only for the rest timer's progress bar and PR markers.
- A floating, frosted-glass tab bar; screens scroll underneath it.
- Light and dark mode (true black, easy on OLED screens).
- App icon and splash screen: a "K." mark (Inter Tight ExtraBold K with one accent dot), on white or true black to match the phone's theme.

### Settings

- kg or lb: weights are stored in kg and converted for display.
- Default rest time.
- Light, dark or system theme.

## Getting started

### Requirements

- [Node.js](https://nodejs.org) (LTS version)
- A phone with [Expo Go](https://expo.dev/go) installed, or an Android emulator or iOS simulator

### Run it

```bash
git clone https://github.com/KEX-03/kinetiq.git
cd kinetiq
npm install
npm run go
```

Scan the QR code with Expo Go (Android) or the Camera app (iOS).

- If your phone isn't on the same Wi-Fi as your computer, use `npm run go:tunnel`.
- `npm start` (without `go`) expects a [development build](https://docs.expo.dev/develop/development-builds/introduction/) instead of Expo Go.

### Build a standalone Android app

Builds use [EAS Build](https://docs.expo.dev/build/introduction/) and need a free Expo account:

```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

Open the link EAS gives you on your Android phone to install the APK.

- **Updating:** installing a new build over the old one keeps your data, as long as both are signed with the same key (EAS reuses it automatically). A differently signed build has to be installed after uninstalling, which deletes all data, so export a backup first.
- **Size:** the preview APK is large (around 120 MB) because it contains native code for every Android processor type. Play Store downloads are much smaller because each phone only gets its own.

Installing a build on an iPhone requires a paid Apple Developer account.

### Check your changes

```bash
npx tsc --noEmit   # type check
npm run lint       # lint
```

## Tech stack

| Area | Library |
| --- | --- |
| App framework | [Expo](https://expo.dev) (React Native) with TypeScript |
| Navigation | [Expo Router](https://docs.expo.dev/router/introduction/) (file-based routes) |
| Storage | [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) |
| Translations | [i18next](https://www.i18next.com) + [expo-localization](https://docs.expo.dev/versions/latest/sdk/localization/) |
| Charts | [react-native-gifted-charts](https://gifted-charts.web.app) |
| Fonts | [Inter and Inter Tight](https://github.com/expo/google-fonts) via `@expo-google-fonts` |
| Timers | expo-notifications, expo-audio, expo-haptics, expo-keep-awake |
| UI | [expo-blur](https://docs.expo.dev/versions/latest/sdk/blur-view/) (tab bar), [react-native-keyboard-controller](https://kirillzyusko.github.io/react-native-keyboard-controller/) (keeps inputs above the keyboard) |
| Backups | expo-file-system, expo-sharing, expo-document-picker |

## Project structure

```text
src/
├── app/           Screens and navigation (Expo Router: one file per route)
├── components/    Small reusable UI pieces (buttons, cards, inputs, charts)
├── features/      Logic and data access, one folder per feature
│   ├── backup/        Export and import
│   ├── bodyweight/    Body weight log
│   ├── exercises/     Exercise library
│   ├── history/       History calendar, rest days and streaks
│   ├── past-workout/  Logging a workout after the fact
│   ├── progress/      Charts and personal records
│   ├── settings/      User preferences
│   ├── timer/         Rest timer, Train timer state and notifications
│   ├── train/         Train tab timer card
│   └── workouts/      Workout logging
├── db/            Database client, migrations and built-in exercise data
├── i18n/          Translations (en.json holds every visible string)
├── theme/         Design tokens (colors, type scale, spacing) and the useTheme() hook
└── utils/         Unit conversion, time formatting, 1RM math
```

### Data model

The app is offline-first and is designed so that optional cloud sync can be added later without changing existing data:

- Every table has a UUID `id`, an `updated_at` timestamp (ms) and a `deleted` flag.
- Rows are never removed; they are marked deleted.
- Weights are always stored in kilograms.
- Schema changes are append-only migrations in [`src/db/migrate.ts`](src/db/migrate.ts).
- Built-in exercises have fixed IDs, the same on every device, and are read-only.
- A variation is a normal custom exercise whose `variation_of` column points to the exercise it was made from. This link deliberately has no database foreign key: a backup restore or a future sync may write a variation before its original, and the app treats a link to a missing exercise as no link.
- Logged sets are never moved between exercises. Editing an exercise changes how it's described; a different movement is a variation with its own history.
- Rest days live in `rest_days`, one live row per local calendar day (`YYYY-MM-DD`). Removing a mark sets `deleted = 1`; marking the day again revives that row. Missed days and streaks are never stored; they are worked out from workouts and rest days.
- History, "last time" and records are ordered by workout start (`started_at`, then `id` as a tie-break) and only count finished workouts. A workout entered after the fact has `logged_at` set; if no duration was given it is stored with `finished_at = started_at`.
- A workout can have an optional `name` and `note` (both `NULL` when not set; blank text is stored as `NULL`). Name suggestions are the distinct names already used, most recent first.

## Roadmap

- [x] **Phase 1: core tracker.** Workouts, exercise library, rest timer, PRs and charts, body weight, backups, standalone Android build.
- [x] **Exercise editing and variations**, and the new design.
- [x] **Log past workouts, History calendar** (rest days, missed days, streaks), swipeable tabs and the first Train overview.
- [x] **Workout names and notes, Train tab timer** (countdown and stopwatch), a simpler Train tab and a floating frosted tab bar.
- [ ] **Training schedule.** Plan which days you train and what. The Train tab then shows today's planned session, a suggested workout and how you're tracking against the plan, and the calendar can tell planned rest days from missed sessions on its own.
- [ ] **Timed sets.** Log duration-based exercises (plank, cycling) inside a workout, with their own records.
- [ ] **Custom circuits.** Build your own circuits with work and rest intervals; the Train timer gains an interval mode with them.
- [ ] **Phase 2: optional account and cloud sync** across devices.
- [ ] **Later**
  - nutrition tracking and recipes
  - an AI workout buddy
  - more languages
  - iOS release

## Contributing

Bug reports and ideas are welcome. Please [open an issue](https://github.com/KEX-03/kinetiq/issues) first to discuss larger changes. If you send a pull request:

- Run `npx tsc --noEmit` and `npm run lint` before submitting.
- Add every visible text to [`src/i18n/en.json`](src/i18n/en.json) and use `t('...')` instead of hardcoding strings.
- Store weights in kg and use parameterized SQL queries.
- Take colors, fonts and spacing from [`src/theme/tokens.ts`](src/theme/tokens.ts) through `useTheme()`. Don't put hex values in components.

**Translations** are a great first contribution: copy `src/i18n/en.json` and translate the values.

## License

[MIT](LICENSE) © 2026 KEX-03
