# GoCodar architecture

| Piece | Where | Runs on |
|---|---|---|
| Web app: UI and API routes | repo root, `src/` | Vercel (Next.js 16) |
| Platform database and auth | Supabase | Supabase (GitHub sign-in, RLS) |
| Agent worker: job loop, agent engine, keep-alive | `apps/worker/` | Render free web service |
| Keep-alive pings | cron-job.org | external, GET `/health` every 5 minutes |

## Request flow
1. Browser signs in with GitHub through Supabase (PKCE). The session token goes on every `/api/*` call.
2. Protected routes call `requireUser(req)` (`src/lib/auth/server.ts`). Identity is never read from request bodies.
3. `POST /api/agent/stream` encrypts the user's secrets and queues a job. The worker claims it, runs `runAgent` (`src/lib/agent/engine.ts`), and writes events to `agent_run_events`.
4. The chat reads events by polling `/api/agent/runs/:id/events` (`src/lib/agent/run-client.ts`).
5. Agent work lands on an `agent/<run-id>` branch. Nothing merges without the user.
6. Push alerts (`notifyUser`) fire when a run completes, needs attention, or fails.

## Keys and secrets
| Name | Where | Used for |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel, Render, `.env.local` | project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel, `.env.local`, browser | client calls (RLS applies) |
| `SUPABASE_SECRET_KEY` | Vercel, Render, `.env.local` only | server routes and worker (bypasses RLS) |
| `ENCRYPTION_KEY` | Vercel, Render, `.env.local` | encrypts queued secrets and key fingerprints; 32+ characters |
| `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Vercel, Render | signing push messages |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | browser and server | push subscription |
| `GOCODAR_WORKER_SECRET` | Vercel, Render | bearer secret for the worker's status endpoint |

Users' AI keys are entered in the app and tested before use. They are stored only encrypted, as part of a queued job, and are decrypted in worker memory for the length of a run. They are never returned to the browser.

## Database migrations (apply in order)
- `0002_owner_scoped_rls.sql`: run ownership and RLS on every public table.
- `0003_push_subscriptions.sql`: push subscriptions (server-only).
- `0004_agent_jobs.sql`: job queue, event log, `claim_agent_job`.
- `0005_model_checks.sql`: per-key model check results (server-only).

## Browser navigation
- Mobile: bottom bar with Home, Projects, Activity, Settings. A project opens with its own tabs: Agent, Code, Changes, Deploy, More.
- Desktop: left rail with the same sections. A project shows chat on the left and a tabbed panel on the right.
