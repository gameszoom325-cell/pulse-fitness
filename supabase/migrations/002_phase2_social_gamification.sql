-- ============================================================================
-- PULSE – PHASE 2 MIGRATION: Social Fitness, Gamification & Live Tracking
-- ============================================================================
-- Run AFTER supabase/schema.sql.
-- Preserves all Phase 1 tables, triggers, and RLS policies.

-- ----------------------------------------------------------------------------
-- 1. OPT-IN PUBLIC PROFILE PROJECTION (never exposes email, age, height, weight, or live GPS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_public_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Athlete',
  avatar_url TEXT,
  country_code TEXT DEFAULT 'GLOBAL',
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  total_xp INTEGER NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  league_tier TEXT NOT NULL DEFAULT 'bronze'
    CHECK (league_tier IN ('bronze', 'silver', 'gold', 'platinum', 'diamond')),
  share_activity_stats BOOLEAN NOT NULL DEFAULT false,
  share_workout_history BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_public_profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles readable by authenticated users" ON public.user_public_profiles;
CREATE POLICY "Public profiles readable by authenticated users"
  ON public.user_public_profiles FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users manage own public profile" ON public.user_public_profiles;
CREATE POLICY "Users manage own public profile"
  ON public.user_public_profiles FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 2. FRIEND SYSTEM
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  addressee_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (requester_id <> addressee_id),
  UNIQUE (requester_id, addressee_id)
);

CREATE INDEX IF NOT EXISTS idx_friendships_users ON public.friendships(requester_id, addressee_id);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users view own friendships" ON public.friendships;
CREATE POLICY "Users view own friendships"
  ON public.friendships FOR SELECT
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

DROP POLICY IF EXISTS "Users send friend requests" ON public.friendships;
CREATE POLICY "Users send friend requests"
  ON public.friendships FOR INSERT
  WITH CHECK (auth.uid() = requester_id);

DROP POLICY IF EXISTS "Participants update friendships" ON public.friendships;
CREATE POLICY "Participants update friendships"
  ON public.friendships FOR UPDATE
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

DROP POLICY IF EXISTS "Participants remove friendships" ON public.friendships;
CREATE POLICY "Participants remove friendships"
  ON public.friendships FOR DELETE
  USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

-- ----------------------------------------------------------------------------
-- 3. GROUP FITNESS (STRICT MAX 12 MEMBERS INCLUDING CREATOR)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id TEXT UNIQUE,
  creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  description TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  invite_code TEXT NOT NULL UNIQUE,
  max_members INTEGER NOT NULL DEFAULT 12 CHECK (max_members <= 12 AND max_members >= 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.group_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('creator', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (group_id, user_id)
);

-- Server-side trigger enforcing hard 12-member cap per group
CREATE OR REPLACE FUNCTION public.enforce_group_member_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  member_count INTEGER;
  cap INTEGER;
BEGIN
  SELECT max_members INTO cap FROM public.groups WHERE id = NEW.group_id;
  SELECT COUNT(*) INTO member_count FROM public.group_members WHERE group_id = NEW.group_id;
  IF member_count >= COALESCE(cap, 12) THEN
    RAISE EXCEPTION 'Group has reached the maximum capacity of % members.', COALESCE(cap, 12);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_group_limit ON public.group_members;
CREATE TRIGGER trg_enforce_group_limit
  BEFORE INSERT ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION public.enforce_group_member_limit();

CREATE TABLE IF NOT EXISTS public.group_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  challenge_type TEXT NOT NULL CHECK (challenge_type IN ('steps', 'distance_km', 'workouts')),
  target_value NUMERIC(10,2) NOT NULL CHECK (target_value > 0),
  current_value NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (current_value >= 0),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.group_feed (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Athlete',
  message TEXT NOT NULL,
  activity_kind TEXT NOT NULL DEFAULT 'update',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_feed ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members view own groups" ON public.groups;
CREATE POLICY "Members view own groups"
  ON public.groups FOR SELECT
  USING (
    auth.uid() = creator_id OR
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = id AND gm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Authenticated users create groups" ON public.groups;
CREATE POLICY "Authenticated users create groups"
  ON public.groups FOR INSERT
  WITH CHECK (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Creators update own groups" ON public.groups;
CREATE POLICY "Creators update own groups"
  ON public.groups FOR UPDATE
  USING (auth.uid() = creator_id);

DROP POLICY IF EXISTS "Members view group membership" ON public.group_members;
CREATE POLICY "Members view group membership"
  ON public.group_members FOR SELECT
  USING (
    auth.uid() = user_id OR
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = group_id AND gm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users join groups" ON public.group_members;
CREATE POLICY "Users join groups"
  ON public.group_members FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users leave groups" ON public.group_members;
CREATE POLICY "Users leave groups"
  ON public.group_members FOR DELETE
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Group members access challenges" ON public.group_challenges;
CREATE POLICY "Group members access challenges"
  ON public.group_challenges FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = group_id AND gm.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = group_id AND gm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Group members access feed" ON public.group_feed;
CREATE POLICY "Group members access feed"
  ON public.group_feed FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = group_id AND gm.user_id = auth.uid())
  )
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = group_id AND gm.user_id = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 4. LEADERBOARD ENTRIES (anti-cheat validated, no sensitive health info)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'GLOBAL',
  category TEXT NOT NULL CHECK (
    category IN (
      'daily_steps', 'weekly_steps', 'monthly_steps',
      'running_distance', 'walking_distance',
      'workout_consistency', 'total_workouts', 'group_challenges'
    )
  ),
  period TEXT NOT NULL CHECK (period IN ('weekly', 'monthly', 'all_time')),
  period_key TEXT NOT NULL,
  score NUMERIC(12,2) NOT NULL CHECK (score >= 0),
  verified BOOLEAN NOT NULL DEFAULT true,
  suspicious_reason TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, category, period, period_key)
);

-- Basic server-side anti-cheat trigger for implausible leaderboard jumps
CREATE OR REPLACE FUNCTION public.validate_leaderboard_entry()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.category = 'daily_steps' AND NEW.score > 120000 THEN
    NEW.verified := false;
    NEW.suspicious_reason := 'Daily step count exceeds realistic human threshold.';
  ELSIF NEW.category IN ('running_distance', 'walking_distance') AND NEW.period = 'weekly' AND NEW.score > 450 THEN
    NEW.verified := false;
    NEW.suspicious_reason := 'Weekly distance exceeds automated verification limit.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_leaderboard ON public.leaderboard_entries;
CREATE TRIGGER trg_validate_leaderboard
  BEFORE INSERT OR UPDATE ON public.leaderboard_entries
  FOR EACH ROW EXECUTE FUNCTION public.validate_leaderboard_entry();

ALTER TABLE public.leaderboard_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Verified leaderboard entries readable" ON public.leaderboard_entries;
CREATE POLICY "Verified leaderboard entries readable"
  ON public.leaderboard_entries FOR SELECT
  TO authenticated
  USING (verified = true OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Users upsert own leaderboard score" ON public.leaderboard_entries;
CREATE POLICY "Users upsert own leaderboard score"
  ON public.leaderboard_entries FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 5. GAMIFICATION, AVATAR, PET, DAILY REWARDS & LEAGUES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.gamification_state (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  total_xp INTEGER NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  unlocked_badges TEXT[] NOT NULL DEFAULT '{}',
  avatar_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  pet_state JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_reward_claim_date DATE,
  reward_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  league_tier TEXT NOT NULL DEFAULT 'bronze'
    CHECK (league_tier IN ('bronze', 'silver', 'gold', 'platinum', 'diamond')),
  league_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.gamification_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own gamification state" ON public.gamification_state;
CREATE POLICY "Users manage own gamification state"
  ON public.gamification_state FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 6. TERRITORIES (coarse privacy-safe grid cells, never raw private addresses)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.territories (
  cell_id TEXT PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL DEFAULT 'Athlete',
  group_id UUID REFERENCES public.groups(id) ON DELETE SET NULL,
  center_lat NUMERIC(7,4) NOT NULL,
  center_lng NUMERIC(7,4) NOT NULL,
  area_sqm INTEGER NOT NULL DEFAULT 10000,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified BOOLEAN NOT NULL DEFAULT true
);

ALTER TABLE public.territories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Verified territories readable" ON public.territories;
CREATE POLICY "Verified territories readable"
  ON public.territories FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Users claim own territories" ON public.territories;
CREATE POLICY "Users claim own territories"
  ON public.territories FOR ALL
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- ----------------------------------------------------------------------------
-- 7. BUDDY STREAKS (rest-day friendly shared consistency)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.buddy_streaks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_b UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_label TEXT NOT NULL DEFAULT 'Stay Active Together',
  daily_target_steps INTEGER NOT NULL DEFAULT 6000,
  streak_days INTEGER NOT NULL DEFAULT 0 CHECK (streak_days >= 0),
  check_ins JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (user_a <> user_b)
);

ALTER TABLE public.buddy_streaks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Buddies manage own streaks" ON public.buddy_streaks;
CREATE POLICY "Buddies manage own streaks"
  ON public.buddy_streaks FOR ALL
  USING (auth.uid() = user_a OR auth.uid() = user_b)
  WITH CHECK (auth.uid() = user_a OR auth.uid() = user_b);

-- Enable Realtime on live social tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_feed;
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_challenges;
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_members;
ALTER PUBLICATION supabase_realtime ADD TABLE public.friendships;
ALTER PUBLICATION supabase_realtime ADD TABLE public.territories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.buddy_streaks;
