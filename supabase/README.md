# PULSE – Supabase Backend Setup

1. Create a free project at https://supabase.com.
2. Open **SQL Editor** in your Supabase dashboard and execute `supabase/schema.sql`.
   - Creates `profiles`, `exercises`, `workout_routines`, `routine_exercises`, `workout_sessions`, `workout_sets`, `activity_daily`, `gps_activities`, `personal_records`, and `reminders`.
   - Enables **Row Level Security (RLS)** on every table so personal health data is strictly isolated per authenticated user.
   - Creates the `handle_new_user` signup trigger and `delete_user_account()` RPC.
3. Copy your Project URL and `anon` public key into `.env` (see `.env.example`):
   ```bash
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
4. In **Authentication → Providers → Email**, keep email/password enabled. Configure password recovery redirect URLs as needed (`pulse://auth/reset-password`).
5. Never put `service_role` keys in the mobile app.
