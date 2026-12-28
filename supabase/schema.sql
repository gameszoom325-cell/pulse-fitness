-- ============================================================================
-- PULSE – Ultimate Fitness & Activity Tracking Application
-- Phase 1 Supabase Database Schema & Row Level Security (RLS)
-- ============================================================================
-- Run this script in the Supabase SQL Editor (Dashboard -> SQL Editor).
-- Every personal health table is strictly isolated per authenticated user via RLS.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper: updated_at trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (1:1 with auth.users, strictly private by default)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  display_name TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  age INTEGER CHECK (age IS NULL OR (age >= 13 AND age <= 120)),
  height_cm NUMERIC(5,2) CHECK (height_cm IS NULL OR (height_cm >= 50 AND height_cm <= 280)),
  weight_kg NUMERIC(5,2) CHECK (weight_kg IS NULL OR (weight_kg >= 20 AND weight_kg <= 400)),
  fitness_goal TEXT NOT NULL DEFAULT 'general_fitness'
    CHECK (fitness_goal IN ('lose_weight', 'build_muscle', 'improve_endurance', 'stay_active', 'general_fitness')),
  activity_level TEXT NOT NULL DEFAULT 'moderately_active'
    CHECK (activity_level IN ('sedentary', 'lightly_active', 'moderately_active', 'very_active', 'athlete')),
  weight_unit TEXT NOT NULL DEFAULT 'kg' CHECK (weight_unit IN ('kg', 'lb')),
  distance_unit TEXT NOT NULL DEFAULT 'km' CHECK (distance_unit IN ('km', 'mi')),
  daily_step_goal INTEGER NOT NULL DEFAULT 8000 CHECK (daily_step_goal >= 500 AND daily_step_goal <= 100000),
  daily_active_minutes_goal INTEGER NOT NULL DEFAULT 30 CHECK (daily_active_minutes_goal >= 5 AND daily_active_minutes_goal <= 600),
  daily_calorie_goal INTEGER NOT NULL DEFAULT 400 CHECK (daily_calorie_goal >= 50 AND daily_calorie_goal <= 10000),
  daily_distance_goal_km NUMERIC(5,2) NOT NULL DEFAULT 5.0 CHECK (daily_distance_goal_km >= 0.5 AND daily_distance_goal_km <= 100),
  privacy_settings JSONB NOT NULL DEFAULT '{
    "profileVisibility": "private",
    "shareActivityStats": false,
    "shareWorkoutHistory": false,
    "shareLocationRoutes": false,
    "analyticsOptIn": false
  }'::jsonb,
  theme_preferences JSONB NOT NULL DEFAULT '{
    "mode": "dark",
    "accentColor": "emerald",
    "backgroundImageUri": null,
    "backgroundOpacity": 0.25
  }'::jsonb,
  health_sync_enabled BOOLEAN NOT NULL DEFAULT false,
  onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS profiles_updated_at ON public.profiles;
CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can delete own profile" ON public.profiles;
CREATE POLICY "Users can delete own profile"
  ON public.profiles FOR DELETE
  USING (auth.uid() = id);

-- Auto-create private profile row on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(COALESCE(NEW.email, ''), '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. EXERCISES (shared built-ins + strictly private user custom exercises)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id TEXT UNIQUE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  is_custom BOOLEAN NOT NULL DEFAULT false,
  name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  category TEXT NOT NULL,
  equipment TEXT NOT NULL DEFAULT 'None',
  difficulty TEXT NOT NULL DEFAULT 'beginner' CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  instructions TEXT NOT NULL DEFAULT '',
  default_sets INTEGER NOT NULL DEFAULT 3 CHECK (default_sets >= 1 AND default_sets <= 30),
  default_reps INTEGER NOT NULL DEFAULT 10 CHECK (default_reps >= 0 AND default_reps <= 500),
  default_weight_kg NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (default_weight_kg >= 0),
  default_duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (default_duration_sec >= 0),
  default_rest_sec INTEGER NOT NULL DEFAULT 60 CHECK (default_rest_sec >= 0 AND default_rest_sec <= 600),
  met_value NUMERIC(4,2) NOT NULL DEFAULT 5.0 CHECK (met_value > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exercises_user_id ON public.exercises(user_id);
CREATE INDEX IF NOT EXISTS idx_exercises_muscle_group ON public.exercises(muscle_group);

DROP TRIGGER IF EXISTS exercises_updated_at ON public.exercises;
CREATE TRIGGER exercises_updated_at
  BEFORE UPDATE ON public.exercises
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view built-in and own exercises" ON public.exercises;
CREATE POLICY "Users can view built-in and own exercises"
  ON public.exercises FOR SELECT
  USING (is_custom = false OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own custom exercises" ON public.exercises;
CREATE POLICY "Users can create own custom exercises"
  ON public.exercises FOR INSERT
  WITH CHECK (is_custom = true AND auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own custom exercises" ON public.exercises;
CREATE POLICY "Users can update own custom exercises"
  ON public.exercises FOR UPDATE
  USING (is_custom = true AND auth.uid() = user_id)
  WITH CHECK (is_custom = true AND auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own custom exercises" ON public.exercises;
CREATE POLICY "Users can delete own custom exercises"
  ON public.exercises FOR DELETE
  USING (is_custom = true AND auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 3. WORKOUT ROUTINES & ROUTINE EXERCISES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workout_routines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id TEXT UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  target_muscle_groups TEXT[] NOT NULL DEFAULT '{}',
  estimated_duration_min INTEGER NOT NULL DEFAULT 30 CHECK (estimated_duration_min >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_routines_user_id ON public.workout_routines(user_id);

DROP TRIGGER IF EXISTS workout_routines_updated_at ON public.workout_routines;
CREATE TRIGGER workout_routines_updated_at
  BEFORE UPDATE ON public.workout_routines
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.workout_routines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own routines" ON public.workout_routines;
CREATE POLICY "Users manage own routines"
  ON public.workout_routines FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.routine_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  routine_id UUID NOT NULL REFERENCES public.workout_routines(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  sets INTEGER NOT NULL DEFAULT 3 CHECK (sets >= 1),
  reps INTEGER NOT NULL DEFAULT 10 CHECK (reps >= 0),
  weight_kg NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (weight_kg >= 0),
  duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  rest_sec INTEGER NOT NULL DEFAULT 60 CHECK (rest_sec >= 0),
  notes TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_routine_exercises_routine_id ON public.routine_exercises(routine_id);

ALTER TABLE public.routine_exercises ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own routine exercises" ON public.routine_exercises;
CREATE POLICY "Users manage own routine exercises"
  ON public.routine_exercises FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 4. WORKOUT SESSIONS & WORKOUT SETS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.workout_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id TEXT UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  routine_id TEXT,
  name TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ,
  duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  total_volume_kg NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (total_volume_kg >= 0),
  total_sets INTEGER NOT NULL DEFAULT 0 CHECK (total_sets >= 0),
  completed_sets INTEGER NOT NULL DEFAULT 0 CHECK (completed_sets >= 0),
  estimated_calories INTEGER NOT NULL DEFAULT 0 CHECK (estimated_calories >= 0),
  calories_source TEXT NOT NULL DEFAULT 'estimated' CHECK (calories_source IN ('measured', 'estimated')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_sessions_user_started
  ON public.workout_sessions(user_id, started_at DESC);

ALTER TABLE public.workout_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own workout sessions" ON public.workout_sessions;
CREATE POLICY "Users manage own workout sessions"
  ON public.workout_sessions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TABLE IF NOT EXISTS public.workout_sets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.workout_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  set_number INTEGER NOT NULL CHECK (set_number >= 1),
  reps INTEGER NOT NULL DEFAULT 0 CHECK (reps >= 0),
  weight_kg NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (weight_kg >= 0),
  duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  rest_sec INTEGER NOT NULL DEFAULT 60 CHECK (rest_sec >= 0),
  completed BOOLEAN NOT NULL DEFAULT false,
  is_personal_record BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_workout_sets_session_id ON public.workout_sets(session_id);
CREATE INDEX IF NOT EXISTS idx_workout_sets_user_exercise ON public.workout_sets(user_id, exercise_id);

ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own workout sets" ON public.workout_sets;
CREATE POLICY "Users manage own workout sets"
  ON public.workout_sets FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. DAILY ACTIVITY LOGS (measured vs estimated source tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_daily (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_date DATE NOT NULL,
  steps INTEGER NOT NULL DEFAULT 0 CHECK (steps >= 0),
  walking_distance_m NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (walking_distance_m >= 0),
  running_distance_m NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (running_distance_m >= 0),
  active_duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (active_duration_sec >= 0),
  estimated_calories INTEGER NOT NULL DEFAULT 0 CHECK (estimated_calories >= 0),
  steps_source TEXT NOT NULL DEFAULT 'measured' CHECK (steps_source IN ('measured', 'estimated', 'health_platform', 'manual')),
  distance_source TEXT NOT NULL DEFAULT 'estimated' CHECK (distance_source IN ('measured', 'estimated', 'health_platform', 'gps')),
  calories_source TEXT NOT NULL DEFAULT 'estimated' CHECK (calories_source IN ('measured', 'estimated', 'health_platform')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, activity_date)
);

CREATE INDEX IF NOT EXISTS idx_activity_daily_user_date
  ON public.activity_daily(user_id, activity_date DESC);

DROP TRIGGER IF EXISTS activity_daily_updated_at ON public.activity_daily;
CREATE TRIGGER activity_daily_updated_at
  BEFORE UPDATE ON public.activity_daily
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.activity_daily ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own daily activity" ON public.activity_daily;
CREATE POLICY "Users manage own daily activity"
  ON public.activity_daily FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. GPS ACTIVITIES (walks & runs with full route coordinates)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gps_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id TEXT UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL DEFAULT 'walk' CHECK (activity_type IN ('walk', 'run', 'hike')),
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  distance_m NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (distance_m >= 0),
  avg_pace_sec_per_km NUMERIC(8,2) CHECK (avg_pace_sec_per_km IS NULL OR avg_pace_sec_per_km >= 0),
  steps INTEGER NOT NULL DEFAULT 0 CHECK (steps >= 0),
  estimated_calories INTEGER NOT NULL DEFAULT 0 CHECK (estimated_calories >= 0),
  route_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  data_sources JSONB NOT NULL DEFAULT '{
    "distance": "gps",
    "steps": "estimated",
    "calories": "estimated"
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gps_activities_user_started
  ON public.gps_activities(user_id, started_at DESC);

ALTER TABLE public.gps_activities ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own GPS activities" ON public.gps_activities;
CREATE POLICY "Users manage own GPS activities"
  ON public.gps_activities FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 7. PERSONAL RECORDS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.personal_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exercise_id TEXT NOT NULL,
  exercise_name TEXT NOT NULL,
  record_type TEXT NOT NULL CHECK (record_type IN ('max_weight', 'max_reps', 'max_volume', 'best_duration')),
  value NUMERIC(10,2) NOT NULL CHECK (value >= 0),
  unit TEXT NOT NULL,
  achieved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  session_id TEXT,
  UNIQUE (user_id, exercise_id, record_type)
);

CREATE INDEX IF NOT EXISTS idx_personal_records_user_id ON public.personal_records(user_id);

ALTER TABLE public.personal_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own personal records" ON public.personal_records;
CREATE POLICY "Users manage own personal records"
  ON public.personal_records FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 8. REMINDERS (all optional & configurable)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id TEXT UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('workout', 'walking', 'water', 'custom')),
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  hour INTEGER NOT NULL CHECK (hour >= 0 AND hour <= 23),
  minute INTEGER NOT NULL CHECK (minute >= 0 AND minute <= 59),
  days_of_week INTEGER[] NOT NULL DEFAULT '{1,2,3,4,5}',
  interval_minutes INTEGER CHECK (interval_minutes IS NULL OR interval_minutes >= 15),
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reminders_user_id ON public.reminders(user_id);

DROP TRIGGER IF EXISTS reminders_updated_at ON public.reminders;
CREATE TRIGGER reminders_updated_at
  BEFORE UPDATE ON public.reminders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own reminders" ON public.reminders;
CREATE POLICY "Users manage own reminders"
  ON public.reminders FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 9. ACCOUNT DELETION RPC (safe self-service deletion)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_user_account()
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  -- Deleting from auth.users cascades to profiles and all user tables.
  DELETE FROM auth.users WHERE id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_user_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_user_account() TO authenticated;
