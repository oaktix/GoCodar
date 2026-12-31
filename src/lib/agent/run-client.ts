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
const MAX_FAILURES = 20;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const backoff = (failures: number) => Math.min(15_000, 500 * 2 ** Math.min(failures, 5));

/** Queue a run. Returns the run id; the worker starts it. */
export async function startRun(body: unknown, signal?: AbortSignal): Promise<string> {
  const res = await fetch('/api/agent/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const json = (await res.json().catch(() => null)) as { data?: { runId?: string }; error?: { message?: string } } | null;
  if (!res.ok || !json?.data?.runId) {
    throw new Error(json?.error?.message || `Could not start the agent (${res.status}).`);
  }
  return json.data.runId;
}

/** Yield a run's events in order until the worker has finished writing them. */
export async function* streamRunEvents(runId: string, signal?: AbortSignal): AsyncGenerator<RunEvent> {
  let after = 0;
  let failures = 0;

  while (!signal?.aborted) {
    let res: Response;
    try {
      res = await fetch(`/api/agent/runs/${encodeURIComponent(runId)}/events?after=${after}`, {
        signal,
        cache: 'no-store',
      });
    } catch (err) {
      if (signal?.aborted) return;
      failures++;
      if (failures > MAX_FAILURES) throw err;
      await sleep(backoff(failures));
      continue;
    }

    if (res.status === 401) throw new Error('Your sign-in expired. Sign in again to see this run.');
    if (res.status === 404) throw new Error('This run no longer exists.');
    if (!res.ok) {
      failures++;
      if (failures > MAX_FAILURES) throw new Error(`Could not read run progress (${res.status}).`);
      await sleep(backoff(failures));
      continue;
    }
    failures = 0;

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
