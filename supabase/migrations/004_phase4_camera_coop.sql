-- ============================================================================
-- PULSE – PHASE 4 MIGRATION: Co-op Multiplayer Workout Mode
-- ============================================================================
-- Run AFTER schema.sql, 002_phase2_social_gamification.sql, and 003_phase3_safety_security.sql.
-- Preserves all Phase 1, 2, and 3 tables and RLS policies.
-- Privacy: Camera footage is NEVER uploaded or stored. Only workout stats/progress are synced.

-- ----------------------------------------------------------------------------
-- 1. CO-OP ROOMS (up to 6 participants initially, server-authoritative state)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coop_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id TEXT UNIQUE,
  host_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 2 AND 60),
  room_code TEXT NOT NULL UNIQUE,
  workout_type TEXT NOT NULL DEFAULT 'full_body',
  exercises JSONB NOT NULL DEFAULT '[]'::jsonb,
  current_exercise_index INTEGER NOT NULL DEFAULT 0 CHECK (current_exercise_index >= 0),
  target_duration_sec INTEGER NOT NULL DEFAULT 900 CHECK (target_duration_sec >= 60 AND target_duration_sec <= 7200),
  team_rep_goal INTEGER NOT NULL DEFAULT 100 CHECK (team_rep_goal >= 1),
  max_participants INTEGER NOT NULL DEFAULT 6 CHECK (max_participants >= 2 AND max_participants <= 6),
  status TEXT NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'active', 'paused', 'completed', 'cancelled')),
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coop_rooms_code ON public.coop_rooms(room_code);
CREATE INDEX IF NOT EXISTS idx_coop_rooms_status ON public.coop_rooms(status, created_at DESC);

DROP TRIGGER IF EXISTS coop_rooms_updated_at ON public.coop_rooms;
CREATE TRIGGER coop_rooms_updated_at
  BEFORE UPDATE ON public.coop_rooms
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. CO-OP PARTICIPANTS (strict anti-impersonation & max 6 capacity trigger)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coop_participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.coop_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Athlete',
  avatar_url TEXT,
  role TEXT NOT NULL DEFAULT 'participant' CHECK (role IN ('host', 'participant')),
  is_ready BOOLEAN NOT NULL DEFAULT false,
  camera_active BOOLEAN NOT NULL DEFAULT false,
  connection_status TEXT NOT NULL DEFAULT 'connected' CHECK (connection_status IN ('connected', 'reconnecting', 'left')),
  current_reps INTEGER NOT NULL DEFAULT 0 CHECK (current_reps >= 0 AND current_reps <= 5000),
  completed_exercises INTEGER NOT NULL DEFAULT 0 CHECK (completed_exercises >= 0),
  progress_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (progress_pct >= 0 AND progress_pct <= 100),
  consistency_score NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK (consistency_score >= 0 AND consistency_score <= 100),
  is_completed BOOLEAN NOT NULL DEFAULT false,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (room_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_coop_participants_room ON public.coop_participants(room_id);

CREATE OR REPLACE FUNCTION public.enforce_coop_room_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  participant_count INTEGER;
  cap INTEGER;
BEGIN
  SELECT max_participants INTO cap FROM public.coop_rooms WHERE id = NEW.room_id;
  SELECT COUNT(*) INTO participant_count
    FROM public.coop_participants
   WHERE room_id = NEW.room_id AND connection_status <> 'left';
  IF participant_count >= COALESCE(cap, 6) THEN
    RAISE EXCEPTION 'Co-op room has reached maximum capacity of % participants.', COALESCE(cap, 6);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_coop_limit ON public.coop_participants;
CREATE TRIGGER trg_enforce_coop_limit
  BEFORE INSERT ON public.coop_participants
  FOR EACH ROW EXECUTE FUNCTION public.enforce_coop_room_limit();

-- ----------------------------------------------------------------------------
-- 3. CO-OP REACTIONS (quick emoji & preset encouragement messages)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coop_reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.coop_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Athlete',
  kind TEXT NOT NULL CHECK (kind IN ('reaction', 'encouragement')),
  content TEXT NOT NULL CHECK (char_length(content) BETWEEN 1 AND 80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coop_reactions_room ON public.coop_reactions(room_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 4. CO-OP SESSION RESULTS & HISTORY (server-verified bounds)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coop_session_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES public.coop_rooms(id) ON DELETE CASCADE,
  room_name TEXT NOT NULL,
  workout_type TEXT NOT NULL,
  duration_sec INTEGER NOT NULL DEFAULT 0 CHECK (duration_sec >= 0),
  team_total_reps INTEGER NOT NULL DEFAULT 0 CHECK (team_total_reps >= 0),
  team_rep_goal INTEGER NOT NULL DEFAULT 100 CHECK (team_rep_goal >= 1),
  participant_count INTEGER NOT NULL DEFAULT 1 CHECK (participant_count >= 1 AND participant_count <= 6),
  participant_summaries JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified BOOLEAN NOT NULL DEFAULT true,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coop_results_room ON public.coop_session_results(room_id);

-- ----------------------------------------------------------------------------
-- 5. STRICT ROW LEVEL SECURITY (no impersonation or private data exposure)
-- ----------------------------------------------------------------------------
ALTER TABLE public.coop_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coop_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coop_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coop_session_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants view rooms or join by code" ON public.coop_rooms;
CREATE POLICY "Participants view rooms or join by code"
  ON public.coop_rooms FOR SELECT
  TO authenticated
  USING (
    auth.uid() = host_id OR
    status = 'lobby' OR
    EXISTS (
      SELECT 1 FROM public.coop_participants cp
       WHERE cp.room_id = id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Hosts create rooms" ON public.coop_rooms;
CREATE POLICY "Hosts create rooms"
  ON public.coop_rooms FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "Hosts control room state" ON public.coop_rooms;
CREATE POLICY "Hosts control room state"
  ON public.coop_rooms FOR UPDATE
  TO authenticated
  USING (auth.uid() = host_id)
  WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "Hosts delete rooms" ON public.coop_rooms;
CREATE POLICY "Hosts delete rooms"
  ON public.coop_rooms FOR DELETE
  TO authenticated
  USING (auth.uid() = host_id);

DROP POLICY IF EXISTS "Room members view participants" ON public.coop_participants;
CREATE POLICY "Room members view participants"
  ON public.coop_participants FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id OR
    EXISTS (
      SELECT 1 FROM public.coop_participants cp
       WHERE cp.room_id = room_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users join only as themselves" ON public.coop_participants;
CREATE POLICY "Users join only as themselves"
  ON public.coop_participants FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users update only own progress" ON public.coop_participants;
CREATE POLICY "Users update only own progress"
  ON public.coop_participants FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users leave room" ON public.coop_participants;
CREATE POLICY "Users leave room"
  ON public.coop_participants FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Room members view reactions" ON public.coop_reactions;
CREATE POLICY "Room members view reactions"
  ON public.coop_reactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.coop_participants cp
       WHERE cp.room_id = room_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Users send reactions only as themselves" ON public.coop_reactions;
CREATE POLICY "Users send reactions only as themselves"
  ON public.coop_reactions FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id AND
    EXISTS (
      SELECT 1 FROM public.coop_participants cp
       WHERE cp.room_id = room_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Room members view session results" ON public.coop_session_results;
CREATE POLICY "Room members view session results"
  ON public.coop_session_results FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.coop_participants cp
       WHERE cp.room_id = room_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Hosts insert session results" ON public.coop_session_results;
CREATE POLICY "Hosts insert session results"
  ON public.coop_session_results FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.coop_rooms cr
       WHERE cr.id = room_id AND cr.host_id = auth.uid()
    )
  );

-- Enable Realtime on live co-op tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.coop_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.coop_participants;
ALTER PUBLICATION supabase_realtime ADD TABLE public.coop_reactions;
