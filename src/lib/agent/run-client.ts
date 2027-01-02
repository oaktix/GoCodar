/**
 * Browser side of the agent run. A run is queued on the server and executed by the worker. The browser
 * reads progress by polling the events endpoint, so a closed tab, a sleeping phone, or a dropped
 * connection loses nothing: the next poll continues from the last sequence number it saw.
 */

// Event shapes are defined by the agent engine (engine.ts). The chat reads their fields directly.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface RunEvent {
  type: string;
  seq: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

const POLL_IDLE_MS = 900;
/** Longest pause between retries while the server is cold-starting. */
const MAX_BACKOFF_MS = 10_000;
/** One attempt to reach the server. A cold start can hold a request open, so each try has a limit. */
const ATTEMPT_TIMEOUT_MS = 30_000;

/** An error from the run API. `code` is the server's failure code when it sent one. */
export class RunError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.name = 'RunError';
    this.code = code;
  }
}

/** Read `{ error: { code, message } }` from a response body without throwing. */
async function readApiError(res: Response): Promise<{ message?: string; code?: string } | null> {
  const json = (await res.json().catch(() => null)) as { error?: unknown } | null;
  const err = json?.error;
  if (!err || typeof err !== 'object') return null;
  const { code, message } = err as { code?: unknown; message?: unknown };
  return {
    code: typeof code === 'string' ? code : undefined,
    message: typeof message === 'string' ? message : undefined,
  };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const backoff = (failures: number) => Math.min(MAX_BACKOFF_MS, 500 * 2 ** Math.min(failures, 5));

/** Statuses that mean "not up yet" (cold start, restart, gateway error), so the call is retried. */
const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

/**
 * Fetch that keeps trying while the server is starting up. It retries network errors and gateway
 * statuses until the request succeeds or the caller aborts. Auth and not-found responses are returned
 * at once, because retrying cannot fix them.
 */
async function fetchUntilUp(url: string, init: RequestInit, signal?: AbortSignal): Promise<Response> {
  let failures = 0;
  for (;;) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    const attemptSignal = AbortSignal.timeout(ATTEMPT_TIMEOUT_MS);
    const combined = signal ? AbortSignal.any([signal, attemptSignal]) : attemptSignal;
    try {
      const res = await fetch(url, { ...init, signal: combined });
      if (!RETRYABLE_STATUS.has(res.status)) return res;
    } catch (err) {
      if (signal?.aborted) throw err;
    }
    failures++;
    await sleep(backoff(failures));
  }
}

/** Queue a run. Returns the run id; the worker starts it. Retries until the server accepts it. */
export async function startRun(body: unknown, signal?: AbortSignal): Promise<string> {
  const res = await fetchUntilUp(
    '/api/agent/stream',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
    signal
  );
  const json = (await res.json().catch(() => null)) as { data?: { runId?: string }; error?: { code?: unknown; message?: string } } | null;
  if (!res.ok || !json?.data?.runId) {
    const code = typeof json?.error?.code === 'string' ? json.error.code : undefined;
    throw new RunError(json?.error?.message || `Could not start the agent (${res.status}).`, code);
  }
  return json.data.runId;
}

/** Yield a run's events in order until the worker has finished writing them. */
export async function* streamRunEvents(runId: string, signal?: AbortSignal): AsyncGenerator<RunEvent> {
  let after = 0;

  while (!signal?.aborted) {
    let res: Response;
    try {
      res = await fetchUntilUp(
        `/api/agent/runs/${encodeURIComponent(runId)}/events?after=${after}`,
        { cache: 'no-store' },
        signal
      );
    } catch (err) {
      if (signal?.aborted) return;
      throw err;
    }

    if (res.status === 401) throw new RunError('Your sign-in expired. Sign in again to see this run.', (await readApiError(res))?.code);
    if (res.status === 404) throw new RunError('This run no longer exists.', (await readApiError(res))?.code);
    if (!res.ok) {
      const apiError = await readApiError(res);
      throw new RunError(`Could not read run progress (${res.status}).`, apiError?.code);
    }

    const json = (await res.json()) as {
      data: { terminal: boolean; events: RunEvent[] };
    };
    const { terminal, events } = json.data;
    for (const event of events) {
      after = event.seq;
      yield event;
    }
    // A full batch means more may be waiting; fetch again straight away.
    if (terminal && events.length < 300) return;
    if (events.length === 0) await sleep(POLL_IDLE_MS);
  }
}

/** Ask the server to stop a run. A queued run stops at once; a running one stops at its next heartbeat. */
export async function cancelRun(runId: string): Promise<void> {
  await fetch(`/api/agent/runs/${encodeURIComponent(runId)}/cancel`, { method: 'POST' }).catch(() => undefined);
}
