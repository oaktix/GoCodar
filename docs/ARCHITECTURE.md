# GoCodar architecture

## Components
| Piece | Where | Runs on | Notes |
|---|---|---|---|
| Web app (UI + API routes) | repo root, `src/` | Vercel | Next.js 16 App Router. Mobile-first single layout; desktop two-pane. |
| Platform database + auth | Supabase | Supabase | GitHub sign-in (Supabase Auth). Tables use RLS; the server uses the secret key. |
| Background worker | `apps/worker/` | Render (free web service) | `/health` keep-alive and `/internal/status`. Job processing is not built yet (see roadmap). |
| Keep-alive | cron-job.org | external | GET `/health` every 5 minutes. |
| Build verification | GitHub Actions (planned) | GitHub | Free builds of agent branches; result written back to the run record. |

## Request flow
1. Browser signs in with GitHub through Supabase (PKCE). The session token is attached to `/api/*` calls.
2. Each protected route calls `requireUser(req)` (`src/lib/auth/server.ts`), which verifies the token with Supabase. Identity is never read from request bodies.
3. The agent route (`/api/agent/stream`) streams Server-Sent Events. It calls the user's own AI provider with the user's own key. There is no platform AI key.
4. Agent work lands on an `agent/<run-id>` branch. Nothing is merged to the base branch without the user's action.
5. Push alerts (`notifyUser`) are sent when a run completes, needs attention, or fails.

## Keys and secrets
| Name | Where it lives | Used for |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel, Render, `.env.local` | Project URL (not secret) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Vercel, `.env.local`, browser | Client calls, RLS applies |
| `SUPABASE_SECRET_KEY` | Vercel, Render, `.env.local` only | Server routes; bypasses RLS |
| `ENCRYPTION_KEY` | Vercel, `.env.local` | Encrypts queued secrets; required, 32+ chars |
| `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | server only | Signing push messages |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | browser + server | Push subscription |
| `GOCODAR_WORKER_SECRET` | Vercel, Render | Bearer secret for worker endpoints |
| GitHub OAuth client | Supabase dashboard | Sign-in provider; not in this repo |

Users' AI provider keys are entered in the app, tested against the provider, and stored encrypted. They are never returned to the browser.

## Database
`src/lib/db/schema.sql` is the base schema. Migrations live in `supabase/migrations/`, applied in order:
- `0002_owner_scoped_rls.sql`: run ownership (`agent_run_logs.user_id`) and RLS on every public table.
- `0003_push_subscriptions.sql`: web push subscriptions (RLS on, no policies; server uses the secret key).

## Roadmap (not built yet)
- **Agent loop on the worker.** Today the 1,500-line agent loop runs inside a Vercel request, which is capped at 120 s and loses state on disconnect. The plan is a job table claimed by the worker with `FOR UPDATE SKIP LOCKED`, progress written to Supabase, and the UI reading progress from the database. This is a large refactor and is not done.
- **Per-key model catalog.** Keys are validated on save. A persisted catalog table with daily refresh is not built yet.
- **Home / Projects / Activity / Settings navigation** from the PRD. The current mobile tabs are Agent, Code, Changes, Deploy, More.
