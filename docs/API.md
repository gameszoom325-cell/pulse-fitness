# PULSE v1.0.0 — Supabase Schema & API Reference

All tables enforce **Row Level Security (RLS)** so users can only access their own private health data or opt-in public projections.

## Migrations
Apply in order via the Supabase SQL Editor:
1. `supabase/schema.sql` — Phase 1 core tables (`profiles`, `exercises`, `workout_routines`, `routine_exercises`, `workout_sessions`, `workout_sets`, `activity_daily`, `gps_activities`, `personal_records`, `reminders`, `delete_user_account()` RPC).
2. `supabase/migrations/002_phase2_social_gamification.sql` — Phase 2 tables (`user_public_profiles`, `friendships`, `groups`, `group_members` with `enforce_group_member_limit()` trigger capping at 12, `group_challenges`, `group_feed`, `leaderboard_entries` with `validate_leaderboard_entry()` anti-cheat trigger, `gamification_state`, `territories`, `buddy_streaks`) + Realtime publication.
3. `supabase/migrations/003_phase3_safety_security.sql` — Phase 3 tables (`user_blocks`, `user_reports`) + query performance indexes.

## RPC Functions
- `delete_user_account()` (`SECURITY DEFINER`, `authenticated` only): permanently deletes `auth.users` row and cascades to all user-owned tables.

## Environment Variables
Only public client variables belong in the mobile app (`.env`):
- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Never ship `service_role` keys or private credentials in the client.
