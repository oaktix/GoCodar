-- 0005: per-key model availability checks (phase 3).
-- A check records whether one model accepted a real one-token request with a user's key.
-- Results are scoped to the user and provider, and tied to a key fingerprint (HMAC of the key),
-- so replacing the key invalidates them. The raw key is never stored here.

CREATE TABLE IF NOT EXISTS public.ai_model_checks (
  user_id      UUID NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  provider     TEXT NOT NULL CHECK (provider IN ('openrouter', 'openai', 'anthropic', 'gemini')),
  model_id     TEXT NOT NULL,
  key_print    TEXT NOT NULL,                -- HMAC fingerprint of the key the check used
  status       TEXT NOT NULL CHECK (status IN ('ok', 'auth', 'quota', 'rate_limited', 'unavailable', 'unknown')),
  reason       TEXT,                         -- short, user-safe explanation; never provider payloads
  checked_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, provider, model_id)
);

ALTER TABLE public.ai_model_checks ENABLE ROW LEVEL SECURITY;
