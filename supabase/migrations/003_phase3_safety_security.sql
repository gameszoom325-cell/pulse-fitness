-- ============================================================================
-- PULSE – PHASE 3 MIGRATION: Safety, User Blocking/Reporting & Perf Indexes
-- ============================================================================
-- Run AFTER supabase/schema.sql and 002_phase2_social_gamification.sql.

-- User Blocking
CREATE TABLE IF NOT EXISTS public.user_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blocker_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (blocker_id <> blocked_user_id),
  UNIQUE (blocker_id, blocked_user_id)
);

ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own blocks" ON public.user_blocks;
CREATE POLICY "Users manage own blocks"
  ON public.user_blocks FOR ALL
  USING (auth.uid() = blocker_id)
  WITH CHECK (auth.uid() = blocker_id);

-- User & Content Reporting
CREATE TABLE IF NOT EXISTS public.user_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reported_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (
    category IN ('harassment', 'cheating', 'spam', 'unsafe_route', 'impersonation', 'other')
  ),
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.user_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users submit and view own reports" ON public.user_reports;
CREATE POLICY "Users submit and view own reports"
  ON public.user_reports FOR INSERT
  WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Users view own submitted reports" ON public.user_reports;
CREATE POLICY "Users view own submitted reports"
  ON public.user_reports FOR SELECT
  USING (auth.uid() = reporter_id);

-- Performance indexes for fast queries at scale
CREATE INDEX IF NOT EXISTS idx_leaderboard_rank
  ON public.leaderboard_entries(category, period, verified, score DESC);
CREATE INDEX IF NOT EXISTS idx_group_feed_group_created
  ON public.group_feed(group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_group_challenges_group_end
  ON public.group_challenges(group_id, ends_at);
CREATE INDEX IF NOT EXISTS idx_territories_owner
  ON public.territories(owner_id);
CREATE INDEX IF NOT EXISTS idx_user_blocks_blocker
  ON public.user_blocks(blocker_id);
