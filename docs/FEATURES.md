# PULSE v1.0.0 — Feature Documentation

## Phase 1: Core Foundation
- **Account & Profile**: Email/password registration, login/logout, password recovery, age/height/weight, fitness goals, activity level, `kg`/`lb` & `km`/`mi` units, gallery avatar, privacy defaults, and self-service account deletion.
- **Activity & GPS Tracking**: Live GPS walk/run/hike tracker (`expo-location` + `expo-task-manager`), Haversine jitter filtering, live/average pace, duration, distance, route visualization (`RouteMap`), pedometer sync (`expo-sensors`), manual step fallback, explicit `Measured` / `GPS Measured` / `Estimated` labels.
- **Health Platform Architecture**: Android Health Connect & iOS HealthKit adapters with permissions declared in `app.json`.
- **Workout Tracker & Live Mode**: Searchable library covering Chest, Back, Shoulders, Biceps, Triceps, Forearms, Abs, Legs, Glutes, Calves, Full Body, Cardio, Mobility, Stretching, Yoga, Bodyweight, Weight Training, and Sports & Conditioning. Custom exercises, custom routines, Live Workout Mode with pause/resume, skip, add/remove sets, editable reps/weight, automatic/manual rest timer, voice cues, haptics, and PR detection.
- **Progress Dashboard**: Daily/weekly/monthly views, animated SVG rings, bar charts, PRs, streaks, and workout history.
- **Reminders**: Optional local notifications for workouts, walking, water, and custom schedules.
- **Offline-First Storage**: Encrypted auth tokens (`expo-secure-store`), AsyncStorage caching, and deduplicated sync queue.

## Phase 2: Social Fitness & Gamification
- **Friends & Buddy Streaks**: Opt-in user search, friend requests (send/accept/reject/remove), stats comparison, and rest-day friendly buddy streaks.
- **Squad Groups**: Private groups with invite codes, group pictures, challenges, live feed, and a **hard 12-member cap** (enforced both client-side and via PostgreSQL trigger).
- **Global Leaderboards**: 8 categories × Global/Country/Friends × Weekly/Monthly/All-Time with anti-cheat verification trigger.
- **XP, Levels, Badges & Missions**: XP strictly from real recorded workouts/GPS/steps/PRs, level progression curve, daily/weekly/monthly missions, 10 unlockable badges.
- **Avatar & Virtual Pet**: Customizable SVG avatar with level-unlocked accessories and a calm, non-punitive virtual companion.
- **Territory Capture & Story Mode**: Privacy-safe coarse (~110 m) GPS grid cell capture with anti-cheat checks and safety disclaimers, plus *Zombie Escape* story chapters unlocked by real km logged.
- **Daily Mystery Rewards & Weekly Leagues**: Free deterministic daily reward (no gambling/loot boxes) and `Bronze`–`Diamond` leagues.
- **Monthly Wrapped**: Shareable monthly fitness recap via native share sheet.

## Phase 3: Customization, Security & Launch
- **Customization Center**: Light/dark/system mode, primary surface themes (`minimal`, `midnight`, `aurora`, `sand`), 6 accent colors, per-ring colors, navigation bar appearance (`floating`, `classic`, `minimal`), button styles (`pill`, `rounded`, `sharp`), typography scale, low-end animation modes (`full`, `reduced`, `none`), dashboard widget reordering/visibility, sound & vibration toggles.
- **Private Gallery Backgrounds**: App-wide and per-screen (Home, Workout, Profile) backgrounds with blur, brightness veil, positioning, clamped readability overlay (55%–92%), and reset. Strictly local-only; never uploaded.
- **Privacy, Safety & Legal**: User blocking & reporting (`SafetyScreen`), built-in Privacy Policy & Terms of Service (`LegalScreen`), JSON/CSV fitness history export, and database performance indexes.
