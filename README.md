# PULSE – Ultimate Fitness & Activity Tracking Application (`v1.0.3`)

A minimalist, privacy-first, open-source fitness application built with **React Native**, **Expo (SDK 58)**, **TypeScript**, and **Supabase**.

## Highlights

- **Official PULSE Branding**: Supplied logo integrated across Android launcher icon, adaptive icon (66% safe zone), splash screen (`#07080D`), Auth, Home header, loading screen, and About PULSE.
- **Phase 1 — Core Foundation**: Email/password auth, encrypted token storage (`expo-secure-store`), profile & unit settings, live foreground/background GPS tracking, pedometer sync, `Measured` vs `Estimated` badges, searchable exercise library (all 15 muscle groups / 7 categories), custom exercises & routines, Live Workout Mode (rest timer, voice cues, haptics, PRs), animated progress rings, daily/weekly/monthly charts, reminders, offline-first sync queue, Health Connect & HealthKit adapters.
- **Phase 2 — Social & Gamification**: Friends & rest-day friendly buddy streaks, private squad groups (hard 12-member cap via DB trigger), global/country/friends leaderboards with anti-cheat checks, verified XP/levels/badges/missions, evolving SVG avatar, positive virtual pet, coarse-grid territory capture, *Zombie Escape* story mode, free deterministic daily mystery rewards, `Bronze`–`Diamond` weekly leagues, and shareable Monthly Wrapped.
- **Phase 3 — Customization, Security & Launch**: Full Customization Center (light/dark/system, surface themes, accent & ring colors, floating/classic/minimal tab bar, button styles, typography scale, low-end animation modes), per-screen private gallery backgrounds (blur, brightness, positioning, readability scrim), dashboard widget reordering & visibility, JSON/CSV data export, user blocking & reporting, built-in Privacy Policy & Terms of Service, and performance indexes.
- **Phase 4 — Live AI Camera Tracking & Co-op Mode**: Live front/rear camera workout preview (`expo-camera`), pluggable on-device pose detector adapter, SVG skeleton overlay, **7 exercise-specific biomechanical rep engines** (`squats`, `push-ups`, `lunges`, `jumping jacks`, `bicep curls`, `shoulder presses`, `planks`) with incomplete-rep & debounce detection, calibration checklist, and real-time Co-op multiplayer workout rooms (up to **6 participants**, room codes, synchronized timer, team rep goals, reactions, encouragement presets, and private local camera indicator — video is never streamed).

See [docs/FEATURES.md](docs/FEATURES.md), [docs/API.md](docs/API.md), and [CHANGELOG.md](CHANGELOG.md) for full details.

## Quick Start

```bash
npm install
cp .env.example .env
# Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY
```

Apply the database SQL files in order via the Supabase SQL Editor:
1. `supabase/schema.sql`
2. `supabase/migrations/002_phase2_social_gamification.sql`
3. `supabase/migrations/003_phase3_safety_security.sql`
4. `supabase/migrations/004_phase4_camera_coop.sql`
5. `supabase/migrations/005_group_competitions_streaks.sql`

> **Offline-first fallback**: Without `.env` keys, PULSE runs cleanly in local on-device mode (SHA-256 hashed credentials, zero fake demo stats or fake competitors).

## Development & Verification

```bash
npm run typecheck   # TypeScript strict check
npm test            # Vitest unit tests
npm start           # Start Expo dev server
```

## Native Builds (Android / iOS)

Permissions and entitlements for background GPS, Health Connect (Android), and HealthKit (iOS) are configured in `app.json` and `eas.json`:

```bash
npx eas build --profile preview --platform android
npx eas build --profile production --platform android
npx eas build --profile production --platform ios
```

## Known Limitations

- Native Android **Health Connect**, iOS **HealthKit**, and locked-screen background GPS require a compiled EAS dev/production build (not available inside Expo Go).
- App Store and Google Play store submissions require the developer's own signing credentials and store review accounts.
- Background image compression uses `expo-image-picker` quality scaling; images remain strictly on-device.

## License

MIT License — see [LICENSE](LICENSE).
