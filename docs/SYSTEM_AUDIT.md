# GoCodar system audit and status

Status as of this commit. "Done" means implemented in code and checked by build or runtime test. Items that need a dashboard or database step are marked.

## Phase status
| Phase | Scope | Status |
|---|---|---|
| 0. Stop the bleeding | Unauthenticated RCE routes, platform key fallback, path traversal, command injection, hard-coded encryption key, token in query string | **Done in code.** Unsafe routes removed. Paths confined. Encryption fails closed. Deploy token moved to a header. |
| 1. Auth and data | Verified sessions, owner checks, RLS | **Done in code; needs two steps.** Run `supabase/migrations/0002_owner_scoped_rls.sql` in Supabase. Enable the GitHub provider under Authentication > Sign In / Providers. |
| 2. Worker takes the agent loop | Move long runs off Vercel, resumable jobs | **Not done.** Large refactor. See `ARCHITECTURE.md` roadmap. Render currently only serves keep-alive and a status check. |
| 3. Per-key model catalog | Discover and cache models per key, daily refresh | **Partly done.** Keys are validated before save; retired IDs removed; unverified lists labelled. No persisted catalog. |
| 4. UI/UX | Error, empty, skeleton states; mobile-first; desktop split | **Mostly done.** Single layout per device, mobile tab bar with More sheet, reduced-motion, focus rings. PRD navigation (Home, Projects, Activity, Settings) not built. |
| 5. Docs and cleanup | Architecture, audit, remove dead code | **Done.** Scratch and legacy test removed. Excludes set. |

## What was checked
- `tsc --noEmit` clean; `next build` passes locally.
- Unauthenticated calls to protected routes return 401 (`/api/runs/*`, `/api/verification/status`, `/api/github/compare`, `/api/notifications/subscribe`, `/api/agent/stream`, `/api/git`, `/api/deploy`, `/api/verification/tick`).
- `/api/ai/models` and public pages return 200 without sign-in, by design.
- Push: a VAPID-signed test reached the push service and received a response (410 for a fake endpoint), so the key pair is valid.

## Known gaps
- Build verification on agent branches does not run in production yet.
- The `ai_model_catalog` table and daily refresh are not built.
- Push alert delivery is untested with a real browser subscription.
- The worker has no job processing.
- Lint has existing `any` and effect-state warnings in older files.

## Deployment checklist
1. Vercel: set **Production Branch** to `main`. The failed build came from `master` at an old commit.
2. Supabase: run `supabase/migrations/0002_owner_scoped_rls.sql` and the `push_subscriptions` block in `schema.sql`.
3. Supabase: enable GitHub under Authentication. Add `https://<project>.supabase.co/auth/v1/callback` to the GitHub OAuth app. Add `https://<your-domain>/app` to the allowed redirect URLs.
4. Vercel environment: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `ENCRYPTION_KEY` (32+ chars), `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `GOCODAR_WORKER_SECRET`, `NEXT_PUBLIC_APP_URL`. Do not add AI provider keys.
5. Render: create the Blueprint from `main` (`render.yaml` at the root, service root `apps/worker`).
6. cron-job.org: GET `https://<service>.onrender.com/health` every 5 minutes.
7. Rotate the OpenRouter key that was exposed to browsers earlier.
