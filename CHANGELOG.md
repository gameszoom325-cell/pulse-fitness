# Changelog

## [1.0.3] — 2026-12-28
### PULSE v1.0.3 — Official Branding, Live AI Entry & Group Competitions
- Integrated the **official supplied PULSE logo** (zero redesign) into Android launcher icon, adaptive icon foreground/background/monochrome (66% safe area, midnight black `#07080D`), splash screen, web favicon, `AuthScreen`, `HomeScreen` header, loading screen, and new `AboutPulseScreen`.
- Added prominent **LIVE AI TRACKING** entry banner inside `WorkoutsScreen`.
- Added Supabase migration `supabase/migrations/005_group_competitions_streaks.sql` (`group_invitations`, `group_competitions`, `group_competition_entries`, server-authoritative `record_verified_competition_progress` RPC with anti-cheat bounds, `group_streaks` with timezone & idempotent updates, and Realtime publication).
- Updated app version to `1.0.3` (`versionCode: 4`), preserving `v1.0.0` and `v1.0.2` releases untouched.

## [1.0.2] — 2026-12-28
### PULSE v1.0.2 — AI Camera Tracking & Co-op Mode (Phase 4)
- Added Live Camera Workout hub, Exercise Selection, Camera Calibration, and Live Pose Tracking screens (`expo-camera` front/rear preview, camera switching, explicit permissions, local camera-active indicator).
- Added pluggable on-device pose detector adapter (`src/services/pose/poseDetector.ts`) and SVG `PoseSkeletonOverlay`.
- Implemented 7 distinct exercise-specific biomechanical rep & form engines (`squats`, `push_ups`, `lunges`, `jumping_jacks`, `bicep_curls`, `shoulder_presses`, `planks`) with joint angle calculation, incomplete-rep detection, debounce protection, and movement consistency scoring.
- Added Co-op Multiplayer Mode (Lobby, Create Room, Join Room, Live Co-op Workout, Co-op Results, Co-op History) supporting up to **6 participants** per room, synchronized timers, team rep goals, quick reactions, preset encouragements, and private local camera indicator (video never streamed).
- Added Supabase migration `supabase/migrations/004_phase4_camera_coop.sql` with hard 6-participant trigger, strict anti-impersonation RLS policies, and Realtime publication.
- Updated Android `versionCode` to `3`, app version to `1.0.2`, and added `CAMERA` / `NSCameraUsageDescription` permissions.
- Extended GitHub Actions workflow to build & verify both Android APK and AAB artifacts.

## [1.0.0] — 2026-12-28
### PULSE v1.0.0 – Official Launch (Phases 1–3)
- Complete core fitness tracking, live GPS, workout tracker, Live Workout Mode, progress dashboard, reminders, offline-first Supabase sync.
- Social hub, friends, buddy streaks, 12-member squad groups, leaderboards, XP/badges/missions, evolving SVG avatar, virtual pet, coarse-grid territory capture, *Zombie Escape* story mode, daily mystery rewards, weekly leagues, Monthly Wrapped.
- Full Customization Center, per-screen private gallery backgrounds, blocking/reporting, Privacy Policy, Terms of Service, JSON/CSV export.
