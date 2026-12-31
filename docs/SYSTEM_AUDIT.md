# GoCodar system audit and status

Status as of this commit. "Done" means implemented, type-checked, built, and checked at runtime where possible.

## Phase status
| Phase | Scope | Status |
|---|---|---|
| 0. Stop the bleeding | Unsafe shell routes, platform key fallback, path traversal, command injection, hard-coded encryption key, token in query string | **Done.** |
| 1. Auth and data | Verified sessions, owner checks, RLS | **Done.** Needs migrations 0002 to 0005 applied and GitHub enabled in Supabase. |
| 2. Agent loop on the worker | Long runs off Vercel, resumable, cancellable | **Done.** Build verification is skipped by decision; see gaps. |
| 3. Per-key model checks | Availability checked with the user's key, only from the picker | **Done.** No daily background refresh, by decision. |
| 4. Navigation | Home, Projects, Activity, Settings; project tabs Agent, Code, Changes, Deploy, More | **Done.** |
| 5. Docs and cleanup | Architecture, audit, dead code removed | **Done.** |

## How a run works now
1. The browser calls `POST /api/agent/stream`. The server checks the session, validates the request, encrypts the AI key and GitHub token, and queues a job. It returns a run id.
2. The Render worker claims the job with `claim_agent_job` (`FOR UPDATE SKIP LOCKED`), renews a 90-second lease every 20 seconds, and runs the same engine as before (`src/lib/agent/engine.ts`).
3. Every progress event is written to `agent_run_events` with a sequence number. The browser polls `/api/agent/runs/:id/events?after=<seq>`, so closing the tab or losing the connection loses nothing.
4. Stop calls `/api/agent/runs/:id/cancel`. The worker sees the request at its next heartbeat.
5. If a worker dies, its lease expires and another worker restarts the run, up to 2 attempts. The restart begins from the start, not from a checkpoint.

## Known gaps
- **Build verification is off** (decision). `BUILD_VERIFICATION_ENABLED` in `engine.ts` turns the code back on once a GitHub Actions check exists.
- **Restarts begin the run again.** There are no mid-run checkpoints, so a restarted run can repeat tool calls. Agent branches are per run, so repeated commits do not touch main.
- **No daily model refresh.** Checks run only from the picker, by decision.
- **Migrations are not applied by this repo.** Run them in Supabase, in order.
- Push alert delivery is untested with a real browser subscription.
- Lint has existing `any` and effect-state warnings in older files.

## What was checked
- `tsc --noEmit` clean. `next build` passes. The worker bundles with esbuild (83 KB).
- The worker stays up with no configuration (the Render crash) and reports the missing variable on `/health`.
- Unauthenticated calls to every protected route return 401. Public pages return 200.
- The path-containment helper passes nine cases. The signed push reached the push service.

## Deployment checklist
1. Vercel: production branch `main`. Node 22.
2. Supabase, in order: `supabase/migrations/0002_owner_scoped_rls.sql`, `0003_push_subscriptions.sql`, `0004_agent_jobs.sql`, `0005_model_checks.sql`.
3. Supabase: enable GitHub under Authentication. Add `https://<project>.supabase.co/auth/v1/callback` to the GitHub OAuth app. Add your `/app` URL to allowed redirects.
4. Vercel environment: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `ENCRYPTION_KEY` (32+ characters), `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `GOCODAR_WORKER_SECRET`, `NEXT_PUBLIC_APP_URL`. Do not add AI provider keys.
5. Render: Blueprint from `main`. Enter the values marked "sync: false" in `render.yaml`. `ENCRYPTION_KEY` must match Vercel's.
6. cron-job.org: GET `https://<service>.onrender.com/health` every 5 minutes.
7. Rotate the OpenRouter key that was exposed to browsers earlier.
