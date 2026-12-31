-- GoCodar Platform Database Schema Definition

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Core Users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email VARCHAR(255) UNIQUE NOT NULL,
    full_name VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Workspaces
CREATE TABLE IF NOT EXISTS workspaces (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Workspace Settings
CREATE TABLE IF NOT EXISTS workspace_settings (
    workspace_id UUID PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
    default_ai_connection_id UUID,
    autonomy_mode VARCHAR(50) DEFAULT 'assist',
    auto_deploy BOOLEAN DEFAULT FALSE,
    max_fix_iterations INTEGER DEFAULT 10,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Repositories
CREATE TABLE IF NOT EXISTS repositories (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    github_repo_id BIGINT NOT NULL,
    repo_name VARCHAR(255) NOT NULL,
    owner_name VARCHAR(255) NOT NULL,
    default_branch VARCHAR(100) DEFAULT 'main',
    clone_url VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- AI Connections (BYOK Encrypted Credentials)
CREATE TABLE IF NOT EXISTS ai_connections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(50) NOT NULL, -- openrouter, openai, anthropic, gemini
    connection_name VARCHAR(255) NOT NULL,
    api_key_ciphertext TEXT NOT NULL,
    default_model VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Workspace to AI Connections junction
CREATE TABLE IF NOT EXISTS workspace_ai_connections (
    workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
    ai_connection_id UUID REFERENCES ai_connections(id) ON DELETE CASCADE,
    PRIMARY KEY (workspace_id, ai_connection_id)
);

-- Agent Runs (Lightweight Summary Storage)
CREATE TABLE IF NOT EXISTS agent_runs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    ai_connection_id UUID REFERENCES ai_connections(id),
    user_request TEXT NOT NULL,
    request_summary TEXT,
    completion_summary TEXT,
    provider VARCHAR(50) NOT NULL,
    model VARCHAR(255) NOT NULL,
    autonomy_mode VARCHAR(50) NOT NULL DEFAULT 'assist',
    status VARCHAR(50) NOT NULL DEFAULT 'queued',
    files_changed JSONB DEFAULT '[]'::jsonb,
    build_status VARCHAR(50) DEFAULT 'not_run',
    test_status VARCHAR(50) DEFAULT 'not_run',
    git_status VARCHAR(50) DEFAULT 'clean',
    deployment_status VARCHAR(50) DEFAULT 'pushed_to_github',
    error_code VARCHAR(100),
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Agent Run Logs (streaming-route persistence; no workspace entity yet)
CREATE TABLE IF NOT EXISTS agent_run_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    provider VARCHAR(50),
    model VARCHAR(255),
    mode VARCHAR(20) NOT NULL DEFAULT 'build', -- plan | build
    status VARCHAR(50) NOT NULL DEFAULT 'running', -- running | completed | completed_verification_failed | failed
    repo VARCHAR(300),
    base_branch VARCHAR(255),
    agent_branch VARCHAR(255),
    request_text TEXT,
    completion_summary TEXT,
    error_message TEXT,
    files_written INTEGER DEFAULT 0,
    verification_status VARCHAR(50) DEFAULT 'not_run', -- not_run | queued | passed | failed_clone | failed_install | failed_build | skipped
    verification_output TEXT,
    rounds INTEGER
);

-- Verification Jobs (background build-verification queue; consumed by /api/verification/tick)
CREATE TABLE IF NOT EXISTS verification_jobs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    run_log_id UUID, -- references agent_run_logs(id) logically (no FK: best-effort persistence)
    repo VARCHAR(300) NOT NULL,
    agent_branch VARCHAR(255) NOT NULL,
    github_token_encrypted TEXT, -- AES-256-GCM; worker decrypts for private-repo clones
    status VARCHAR(30) NOT NULL DEFAULT 'queued', -- queued | claimed | passed | failed | error
    claimed_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    result_ok BOOLEAN,
    result_stage VARCHAR(50),
    result_output TEXT,
    attempts INTEGER DEFAULT 0
);

-- Plans definition
CREATE TABLE IF NOT EXISTS plans (
    id VARCHAR(50) PRIMARY KEY, -- free, builder, pro, team
    name VARCHAR(100) NOT NULL,
    price_monthly INTEGER NOT NULL DEFAULT 0, -- USD in cents
    badge VARCHAR(50),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Plan Entitlements
CREATE TABLE IF NOT EXISTS plan_entitlements (
    plan_id VARCHAR(50) PRIMARY KEY REFERENCES plans(id) ON DELETE CASCADE,
    max_workspaces INTEGER NOT NULL,
    max_repositories INTEGER NOT NULL,
    max_ai_connections INTEGER NOT NULL,
    agent_runs_per_period INTEGER NOT NULL,
    execution_units_per_period INTEGER NOT NULL,
    max_attachment_size_mb INTEGER NOT NULL,
    max_attachment_count INTEGER NOT NULL,
    max_run_history_days INTEGER NOT NULL,
    deployment_enabled BOOLEAN DEFAULT FALSE,
    automatic_deployment BOOLEAN DEFAULT FALSE,
    advanced_memory BOOLEAN DEFAULT FALSE,
    advanced_git BOOLEAN DEFAULT FALSE,
    multiple_environments BOOLEAN DEFAULT FALSE,
    priority_execution BOOLEAN DEFAULT FALSE
);

-- Subscriptions
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    plan_id VARCHAR(50) NOT NULL REFERENCES plans(id),
    status VARCHAR(50) NOT NULL DEFAULT 'free', -- free, active, past_due, cancelled, expired
    payment_customer_id VARCHAR(255),
    current_period_start TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    current_period_end TIMESTAMP WITH TIME ZONE,
    cancel_at_period_end BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Aggregated Usage Periods
CREATE TABLE IF NOT EXISTS usage_periods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_id UUID REFERENCES workspaces(id) ON DELETE CASCADE,
    period_start TIMESTAMP WITH TIME ZONE NOT NULL,
    period_end TIMESTAMP WITH TIME ZONE NOT NULL,
    execution_runs INTEGER DEFAULT 0,
    execution_duration_sec INTEGER DEFAULT 0,
    cpu_usage_seconds INTEGER DEFAULT 0,
    memory_mb_seconds INTEGER DEFAULT 0,
    execution_units INTEGER DEFAULT 0,
    storage_bytes BIGINT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, workspace_id, period_start)
);

-- Cloudinary Assets Metadata
CREATE TABLE IF NOT EXISTS cloudinary_assets (
    asset_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    run_id UUID REFERENCES agent_runs(id) ON DELETE SET NULL,
    cloudinary_public_id VARCHAR(500) NOT NULL,
    resource_type VARCHAR(50) NOT NULL DEFAULT 'raw', -- image, video, raw
    format VARCHAR(50),
    mime_type VARCHAR(100),
    size_bytes BIGINT NOT NULL DEFAULT 0,
    purpose VARCHAR(100) NOT NULL, -- attachment, generated, artifact, build, test
    status VARCHAR(50) NOT NULL DEFAULT 'active', -- temporary, active, saved, expired, deletion_pending, deleted
    expires_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Agent Messages
CREATE TABLE IF NOT EXISTS agent_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_id UUID NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
    sender VARCHAR(50) NOT NULL, -- user, agent, system
    content TEXT NOT NULL,
    action_summary TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Tool Calls Audit
CREATE TABLE IF NOT EXISTS tool_calls (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    run_id UUID NOT NULL REFERENCES agent_runs(id) ON DELETE CASCADE,
    tool_name VARCHAR(100) NOT NULL,
    arguments JSONB,
    exit_code INTEGER,
    duration_ms INTEGER,
    status VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Audit Events
CREATE TABLE IF NOT EXISTS audit_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_id UUID REFERENCES workspaces(id) ON DELETE SET NULL,
    event_type VARCHAR(100) NOT NULL,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Row Level Security (RLS) Enablement
ALTER TABLE workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE usage_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE cloudinary_assets ENABLE ROW LEVEL SECURITY;


-- ─────────────────────────────────────────────────────────────────────────────
-- Web push subscriptions (one row per browser/device endpoint).
-- Written and read only by server routes using SUPABASE_SECRET_KEY.
-- RLS is enabled with no policies, so the publishable key cannot read or write it.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_key      TEXT NOT NULL,            -- GitHub username for now; becomes auth.users.id after Supabase Auth
  endpoint      TEXT NOT NULL UNIQUE,
  p256dh        TEXT NOT NULL,
  auth_secret   TEXT NOT NULL,
  user_agent    TEXT,
  failure_count INTEGER NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_key ON push_subscriptions (user_key);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
