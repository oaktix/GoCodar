-- 0004: agent job queue and run event log (phase 2: the agent loop runs on the Render worker).
-- Apply after 0003. Written and read only by server code using SUPABASE_SECRET_KEY (RLS on, no policies).

-- One job per run. Secrets (AI key, GitHub token) are stored ENCRYPTED with ENCRYPTION_KEY, never in plain text.
CREATE TABLE IF NOT EXISTS public.agent_jobs (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id            UUID NOT NULL UNIQUE REFERENCES public.agent_run_logs (id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  status            TEXT NOT NULL DEFAULT 'queued'
                    CHECK (status IN ('queued', 'running', 'done', 'failed', 'cancelled')),
  payload           JSONB NOT NULL,             -- messages, provider, model, mode, repo, branch (no secrets)
  secrets_encrypted TEXT NOT NULL,              -- AES-256-GCM blob: { apiKey, githubToken }
  attempts          INTEGER NOT NULL DEFAULT 0,
  max_attempts      INTEGER NOT NULL DEFAULT 2,
  lease_owner       TEXT,
  lease_expires_at  TIMESTAMPTZ,
  cancel_requested  BOOLEAN NOT NULL DEFAULT FALSE,
  last_error        TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at        TIMESTAMPTZ,
  finished_at       TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_agent_jobs_claimable
  ON public.agent_jobs (status, created_at)
  WHERE status IN ('queued', 'running');

-- Progress events. The UI reads these by seq, so a closed tab or sleeping phone loses nothing.
CREATE TABLE IF NOT EXISTS public.agent_run_events (
  id         BIGSERIAL PRIMARY KEY,
  run_id     UUID NOT NULL REFERENCES public.agent_run_logs (id) ON DELETE CASCADE,
  seq        INTEGER NOT NULL,
  type       TEXT NOT NULL,
  data       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (run_id, seq)
);

ALTER TABLE public.agent_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_run_events ENABLE ROW LEVEL SECURITY;

-- Atomically claim the next runnable job. Expired leases are reclaimed; a job that has used all
-- attempts is marked failed instead of looping forever. SKIP LOCKED lets several workers run safely.
CREATE OR REPLACE FUNCTION public.claim_agent_job(p_worker TEXT, p_lease_seconds INTEGER)
RETURNS SETOF public.agent_jobs
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE public.agent_jobs
     SET status = 'failed',
         last_error = 'Worker lost the job too many times.',
         lease_owner = NULL,
         lease_expires_at = NULL,
         finished_at = now(),
         updated_at = now()
   WHERE status = 'running'
     AND lease_expires_at < now()
     AND attempts >= max_attempts;

  UPDATE public.agent_run_logs r
     SET status = 'failed', error_message = 'Worker lost the job too many times.', updated_at = now()
    FROM public.agent_jobs j
   WHERE j.run_id = r.id
     AND j.status = 'failed'
     AND j.finished_at > now() - interval '5 seconds';

  RETURN QUERY
  WITH candidate AS (
    SELECT id
      FROM public.agent_jobs
     WHERE (status = 'queued' AND NOT cancel_requested)
        OR (status = 'running' AND lease_expires_at < now() AND attempts < max_attempts)
     ORDER BY created_at
     LIMIT 1
     FOR UPDATE SKIP LOCKED
  )
  UPDATE public.agent_jobs j
     SET status = 'running',
         lease_owner = p_worker,
         lease_expires_at = now() + make_interval(secs => p_lease_seconds),
         attempts = j.attempts + 1,
         started_at = COALESCE(j.started_at, now()),
         updated_at = now()
    FROM candidate
   WHERE j.id = candidate.id
  RETURNING j.*;
END;
$$;

-- Only the worker service (secret key) may call the claim function.
REVOKE ALL ON FUNCTION public.claim_agent_job(TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_agent_job(TEXT, INTEGER) TO service_role;
