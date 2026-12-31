-- 0003: web push subscriptions (one row per browser/device endpoint).
-- Written and read only by server routes using SUPABASE_SECRET_KEY.
-- RLS is enabled with no policies, so the publishable key cannot read or write it.
-- Apply after 0002_owner_scoped_rls.sql.

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_key      TEXT NOT NULL,            -- verified GitHub login of the owner
  endpoint      TEXT NOT NULL UNIQUE,
  p256dh        TEXT NOT NULL,
  auth_secret   TEXT NOT NULL,
  user_agent    TEXT,
  failure_count INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_key ON public.push_subscriptions (user_key);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
