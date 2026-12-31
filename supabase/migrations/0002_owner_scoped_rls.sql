-- 0002: owner-scoped run logs and RLS on every public table.
-- Apply in the Supabase SQL editor (or `supabase db push`) after schema.sql.

-- Runs belong to the GitHub-authenticated Supabase user who started them.
ALTER TABLE public.agent_run_logs
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users (id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_agent_run_logs_owner_repo
  ON public.agent_run_logs (user_id, repo, created_at DESC);

-- RLS on every table in public. The app's server routes use SUPABASE_SECRET_KEY, which bypasses RLS.
-- With RLS on and no policy, the publishable key (and any anonymous client) can read or write nothing.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;

-- Defense in depth: a signed-in user can read only their own run logs through the publishable key.
DROP POLICY IF EXISTS "owner reads own runs" ON public.agent_run_logs;
CREATE POLICY "owner reads own runs" ON public.agent_run_logs
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());
