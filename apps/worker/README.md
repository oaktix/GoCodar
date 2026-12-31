# GoCodar worker (Render)

Monorepo layout:

```
GoCoder/                  one GitHub repo
├── src/, package.json    Next.js app  -> Vercel (root directory = repo root)
├── apps/worker/          this service -> Render (root directory = apps/worker)
└── render.yaml           Render Blueprint that points at apps/worker
```

## Endpoints

| Route | Auth | Purpose |
|---|---|---|
| `GET /health` | none | Keep-alive target for cron-job.org. No database call. |
| `GET /internal/status` | `Authorization: Bearer <GOCODAR_WORKER_SECRET>` | Checks platform Supabase with the secret key. 200 ok, 503 degraded. |

## Steps

### 1. Push the monorepo
```bash
git add -A && git commit -m "Add Render worker and monorepo layout"
git push origin master
```

### 2. Create the Supabase API keys
1. Supabase dashboard > your project > **Settings > API Keys**.
2. Create a **publishable** key (`sb_publishable_...`) and a **secret** key (`sb_secret_...`).
3. Keep the secret key out of browsers and out of git. It belongs only in Render and Vercel server settings.
4. After Vercel and Render are switched over, disable the legacy `anon` and `service_role` keys on the same page.

### 3. Create the Render service from the Blueprint
1. Render dashboard > **New > Blueprint** > select this repo.
2. Render reads `render.yaml` and proposes `gocodar-worker` (Free plan, Node 20, root `apps/worker`).
3. Fill the prompted values:
   - `NEXT_PUBLIC_SUPABASE_URL`: your project URL
   - `SUPABASE_SECRET_KEY`: the `sb_secret_...` key
4. Apply. Wait for the first deploy to show **Live**.
5. Note the URL, for example `https://gocodar-worker.onrender.com`.

### 4. Copy the worker secret to Vercel
1. Render > `gocodar-worker` > **Environment** > copy `GOCODAR_WORKER_SECRET` (generated for you).
2. Vercel > project > **Settings > Environment Variables** > add `GOCODAR_WORKER_SECRET` for Production and Preview.
3. Also add the Next.js variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `ENCRYPTION_KEY`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_APP_URL`. Do not add any `OPENROUTER_*` or AI provider keys.
4. Redeploy Vercel so the new variables apply.

### 5. Verify
```bash
curl https://gocodar-worker.onrender.com/health
curl -H "Authorization: Bearer <GOCODAR_WORKER_SECRET>" https://gocodar-worker.onrender.com/internal/status
```
Expect `{"status":"ok",...}` and `{"status":"ok","db":"ok",...}`.

### 6. Keep it awake with cron-job.org
Render's free web service sleeps after 15 minutes without inbound traffic, and waking it takes about a minute.

1. cron-job.org > **Create cronjob**.
2. URL: `https://gocodar-worker.onrender.com/health`, method `GET`.
3. Schedule: every **5 minutes**.
4. Optional second job for the deep check: URL `/internal/status`, every 30 minutes, with the header `Authorization: Bearer <GOCODAR_WORKER_SECRET>`.
5. Enable failure notifications so you hear about a down worker.

## Free tier limits to plan around
- **750 instance hours per workspace per month.** One service running 24/7 uses about 744 of them in a 31-day month. Don't add a second free web service to this workspace, or Render will suspend both when the hours run out.
- **Ephemeral disk.** Nothing written to the filesystem survives a restart or deploy. Store job state in Supabase.
- **Restarts happen.** Render can restart a free service at any time, so workers must be resumable.
- **Build pipeline minutes** are included monthly. `npm ci` on this service is small.

## Local run
```bash
cd apps/worker
npm install
PORT=10000 GOCODAR_WORKER_SECRET=dev-secret npm start
curl http://localhost:10000/health
```
