/** Shared by the Activity inbox and the bottom-nav badge, so both count the same things. */

export interface Run {
  id: string;
  status: string;
  mode: string;
  repo: string | null;
  agent_branch: string | null;
  request_text: string | null;
  completion_summary: string | null;
  files_written: number | null;
  created_at: string;
}

/** The agent is waiting for an answer, or stopped at its limit and needs a decision. */
export function isNeedsYou(run: Pick<Run, 'status'>): boolean {
  return run.status === 'needs_input' || run.status === 'turn_limit_reached';
}

/** Working in the background right now. */
export function isRunning(run: Pick<Run, 'status'>): boolean {
  return run.status === 'queued' || run.status === 'running';
}

/** How many runs need the user. Used for the nav badge. */
export function countNeedsYou(runs: Array<Pick<Run, 'status'>>): number {
  return runs.filter(isNeedsYou).length;
}
