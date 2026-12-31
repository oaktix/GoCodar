# GoCodar worker (Render)

Layout: the Next.js app is at the repo root (Vercel). This service is `apps/worker` (Render), defined in `render.yaml`.

## What it does
- **Job loop:** claims queued agent runs, runs the agent engine, and writes progress events. A lease is renewed while a run is active. If the process dies, another worker takes the run over.
- **Keep-alive:** `GET /health` (no database call) for cron-job.org.
- **Status:** `GET /internal/status` with `Authorization: Bearer <GOCODAR_WORKER_SECRET>`. Returns the database state.

## Setup
1. Push the repo. Render: **New > Blueprint**, select the repo. It reads `render.yaml` (Node 22, root `apps/worker`).
2. Enter the variables marked "sync: false": `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `ENCRYPTION_KEY` (must equal Vercel's), `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
3. Copy the generated `GOCODAR_WORKER_SECRET` to Vercel and redeploy.
4. Check: `curl https://<service>.onrender.com/health` and the status endpoint with the bearer token.
5. cron-job.org: GET `/health` every 5 minutes.

If a variable is missing, the service still starts and serves `/health`. The log says which variable is missing, and `/internal/status` reports `degraded`.

## Local run
```bash
cd apps/worker
npm install
npm run build
PORT=10000 npm start
```

## Free tier limits
- 750 instance hours per workspace per month. One always-on service uses about 744 in a 31-day month, so do not add another free web service to this workspace.
- The disk is ephemeral. All job state lives in Supabase.
- Restarts happen. Runs resume from the start after a lease expires, up to 2 attempts.
