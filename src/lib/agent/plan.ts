/**
 * A proposed change set. The agent creates one with the create_plan tool when a request needs files
 * changed. The user reviews it, and only an approved plan lets the agent write to the repository.
 *
 * Shared by the browser (ChatView), the API route, the worker, and the engine.
 */

export interface AgentPlan {
  title: string;
  summary: string;
  steps: string[];
  files: string[];
  verification: string[];
}

const LIMITS = {
  title: 120,
  summary: 1000,
  steps: 12,
  stepLength: 300,
  files: 30,
  fileLength: 200,
  verification: 8,
  verificationLength: 300,
} as const;

function cleanList(value: unknown, maxItems: number, maxLength: number): string[] {
  const items = typeof value === 'string' ? [value] : Array.isArray(value) ? value : [];
  return items
    .filter((v): v is string => typeof v === 'string')
    .map((v) => v.trim().slice(0, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

/** Validates untrusted input (model tool args or a request body). Returns null when it is not a usable plan. */
export function parsePlanInput(value: unknown): AgentPlan | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const title = typeof v.title === 'string' ? v.title.trim().slice(0, LIMITS.title) : '';
  const steps = cleanList(v.steps, LIMITS.steps, LIMITS.stepLength);
  if (!title || steps.length === 0) return null;
  return {
    title,
    summary: typeof v.summary === 'string' ? v.summary.trim().slice(0, LIMITS.summary) : '',
    steps,
    files: cleanList(v.files, LIMITS.files, LIMITS.fileLength),
    verification: cleanList(v.verification, LIMITS.verification, LIMITS.verificationLength),
  };
}

/** The plan as plain text for the model's system prompt. */
export function formatPlanForPrompt(plan: AgentPlan): string {
  const lines = [`Title: ${plan.title}`];
  if (plan.summary) lines.push(`Summary: ${plan.summary}`);
  lines.push('Steps (in order):');
  plan.steps.forEach((s, i) => lines.push(`${i + 1}. ${s}`));
  if (plan.files.length) lines.push(`Files: ${plan.files.join(', ')}`);
  if (plan.verification.length) lines.push(`Verification: ${plan.verification.join('; ')}`);
  return lines.join('\n');
}
