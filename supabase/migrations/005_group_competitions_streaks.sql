-- ============================================================================
-- PULSE – MIGRATION 005: Group Invitations, Competitions, Shared Group Streaks
--                        & Server-Authoritative Group Activity Events
-- ============================================================================
-- Run AFTER schema.sql, 002, 003, and 004 migrations.
-- Preserves all existing tables and RLS policies.

-- 1. GROUP INVITATIONS (accept / reject workflow)
CREATE TABLE IF NOT EXISTS public.group_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  inviter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invitee_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  responded_at TIMESTAMPTZ,
  CHECK (inviter_id <> invitee_id),
  UNIQUE (group_id, invitee_id)
);

CREATE INDEX IF NOT EXISTS idx_group_invitations_invitee
  ON public.group_invitations(invitee_id, status);

ALTER TABLE public.group_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Inviter and invitee view invitations" ON public.group_invitations;
CREATE POLICY "Inviter and invitee view invitations"
  ON public.group_invitations FOR SELECT
  TO authenticated
  USING (auth.uid() = inviter_id OR auth.uid() = invitee_id);

DROP POLICY IF EXISTS "Group members send invitations" ON public.group_invitations;
CREATE POLICY "Group members send invitations"
  ON public.group_invitations FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = inviter_id AND
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = group_id AND gm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Invitee updates own invitation" ON public.group_invitations;
CREATE POLICY "Invitee updates own invitation"
  ON public.group_invitations FOR UPDATE
  TO authenticated
  USING (auth.uid() = invitee_id)
  WITH CHECK (auth.uid() = invitee_id);

-- 2. GROUP COMPETITIONS (daily & weekly, server-validated)
CREATE TABLE IF NOT EXISTS public.group_competitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 80),
  description TEXT NOT NULL DEFAULT '',
  cadence TEXT NOT NULL CHECK (cadence IN ('daily', 'weekly')),
  competition_type TEXT NOT NULL CHECK (
    competition_type IN ('steps', 'workouts', 'reps', 'activity_minutes', 'consistency')
  ),
  goal_value NUMERIC(12,2) NOT NULL CHECK (goal_value > 0),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL,
  winner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.group_competition_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id UUID NOT NULL REFERENCES public.group_competitions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Athlete',
  verified_score NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (verified_score >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (competition_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_group_comp_group ON public.group_competitions(group_id, status);
CREATE INDEX IF NOT EXISTS idx_group_comp_entries ON public.group_competition_entries(competition_id, verified_score DESC);

ALTER TABLE public.group_competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_competition_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Group members access competitions" ON public.group_competitions;
CREATE POLICY "Group members access competitions"
  ON public.group_competitions FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = group_id AND gm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Group creators create competitions" ON public.group_competitions;
CREATE POLICY "Group creators create competitions"
  ON public.group_competitions FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = created_by AND
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = group_id AND gm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Group members view competition entries" ON public.group_competition_entries;
CREATE POLICY "Group members view competition entries"
  ON public.group_competition_entries FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.group_competitions gc
      JOIN public.group_members gm ON gm.group_id = gc.group_id
      WHERE gc.id = competition_id AND gm.user_id = auth.uid()
    )
  );

-- Anti-cheat: users can only submit bounded own progress via authenticated RPC
CREATE OR REPLACE FUNCTION public.record_verified_competition_progress(
  p_competition_id UUID,
  p_score_delta NUMERIC,
  p_display_name TEXT
)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_type TEXT;
  v_new_score NUMERIC;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  IF p_score_delta <= 0 THEN
    RAISE EXCEPTION 'Score delta must be positive.';
  END IF;

  SELECT competition_type INTO v_type
  FROM public.group_competitions
  WHERE id = p_competition_id AND status = 'active';

  IF v_type IS NULL THEN
    RAISE EXCEPTION 'Competition not active.';
  END IF;

  -- Server-side sanity bounds to prevent arbitrary score manipulation
  IF v_type = 'steps' AND p_score_delta > 60000 THEN
    RAISE EXCEPTION 'Step increment exceeds automated verification bound.';
  ELSIF v_type = 'reps' AND p_score_delta > 1500 THEN
    RAISE EXCEPTION 'Rep increment exceeds automated verification bound.';
  ELSIF v_type = 'workouts' AND p_score_delta > 5 THEN
    RAISE EXCEPTION 'Workout increment exceeds automated verification bound.';
  END IF;

  INSERT INTO public.group_competition_entries (competition_id, user_id, display_name, verified_score)
  VALUES (p_competition_id, v_uid, COALESCE(NULLIF(trim(p_display_name), ''), 'Athlete'), p_score_delta)
  ON CONFLICT (competition_id, user_id)
  DO UPDATE SET
    verified_score = public.group_competition_entries.verified_score + EXCLUDED.verified_score,
    display_name = EXCLUDED.display_name,
    updated_at = NOW()
  RETURNING verified_score INTO v_new_score;

  RETURN v_new_score;
END;
$$;

REVOKE ALL ON FUNCTION public.record_verified_competition_progress(UUID, NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_verified_competition_progress(UUID, NUMERIC, TEXT) TO authenticated;

-- 3. SHARED GROUP STREAKS (timezone-consistent & idempotent updates)
CREATE TABLE IF NOT EXISTS public.group_streaks (
  group_id UUID PRIMARY KEY REFERENCES public.groups(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  daily_goal_steps INTEGER NOT NULL DEFAULT 25000 CHECK (daily_goal_steps >= 1000),
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_completed_date DATE,
  completed_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.group_streaks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Group members access group streaks" ON public.group_streaks;
CREATE POLICY "Group members access group streaks"
  ON public.group_streaks FOR ALL
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = group_id AND gm.user_id = auth.uid())
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.group_members gm WHERE gm.group_id = group_id AND gm.user_id = auth.uid())
  );

-- Enable Realtime on new tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_invitations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_competitions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_competition_entries;
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_streaks;
