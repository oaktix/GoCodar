/** Short relative time for lists ("5m ago"). Falls back to a date for older items. */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '';
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return 'just now';
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString();
}

export interface RunStatusInfo {
  label: string;
  tone: 'neutral' | 'progress' | 'success' | 'attention' | 'danger';
}

/** One place that turns a run status into words and a color, used by Home and Activity. */
export function runStatusInfo(status: string | null | undefined): RunStatusInfo {
  switch (status) {
    case 'queued':
      return { label: 'Queued', tone: 'neutral' };
    case 'running':
      return { label: 'Running', tone: 'progress' };
    case 'completed':
      return { label: 'Done', tone: 'success' };
    case 'completed_verification_failed':
      return { label: 'Done, not verified', tone: 'attention' };
    case 'needs_input':
      return { label: 'Question', tone: 'attention' };
    case 'awaiting_approval':
      return { label: 'Plan ready', tone: 'attention' };
    case 'turn_limit_reached':
      return { label: 'Needs you', tone: 'attention' };
    case 'failed':
      return { label: 'Failed', tone: 'danger' };
    case 'cancelled':
      return { label: 'Cancelled', tone: 'neutral' };
    default:
      return { label: status || 'Unknown', tone: 'neutral' };
  }
}

export const TONE_CLASS: Record<RunStatusInfo['tone'], string> = {
  neutral: 'bg-parchment text-ink-muted',
  progress: 'bg-action/10 text-action',
  success: 'bg-success/10 text-success',
  attention: 'bg-action/10 text-action',
  danger: 'bg-danger/10 text-danger',
};
