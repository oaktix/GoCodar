/**
 * Decides what the user is asking for, so the agent only does what was requested.
 *
 *  - question: answer it. Read-only tools, no plan, no tasks, no file writes. This is the default.
 *  - plan:     produce a written plan. Read-only tools, no file writes.
 *  - build:    make the requested change. Writes allowed, on the agent branch only.
 *
 * Shared by the browser (ChatView) and the server (engine). The server's value wins when both run.
 */

export type Intent = 'question' | 'plan' | 'build';

export const INTENTS: readonly Intent[] = ['question', 'plan', 'build'];

/** Explicit request for a plan, e.g. "make a plan for login" or "plan how to add search". */
const PLAN_REQUEST =
  /\b(?:draft|create|make|write|give me|outline|propose|sketch)\s+(?:a |an |the |me a |me an )?(?:plan|outline|proposal)\b|\bplan (?:how|to|for)\b/i;

/** A direct instruction to change something, at the start of the message. */
const BUILD_IMPERATIVE =
  /^\s*(?:please\s+|can you\s+|could you\s+|would you\s+|go ahead and\s+|now\s+)?(?:create|write|implement|fix|add|modify|update|build|delete|remove|rename|refactor|commit|stage|change|make|apply|proceed)\b/i;

/** Approvals and explicit go-aheads, which may appear anywhere in the message. */
const BUILD_APPROVAL =
  /\b(?:proceed with implementing|implement the plan|implement (?:it|this|these)|build it|go ahead and (?:build|implement|make|fix|add|change)|apply (?:the|these) changes|commit (?:it|the changes))\b/i;

export function classifyIntent(prompt: string): Intent {
  const text = (prompt || '').trim();
  if (!text) return 'question';
  if (PLAN_REQUEST.test(text)) return 'plan';
  if (BUILD_IMPERATIVE.test(text) || BUILD_APPROVAL.test(text)) return 'build';
  return 'question';
}

export function isIntent(value: unknown): value is Intent {
  return typeof value === 'string' && (INTENTS as readonly string[]).includes(value);
}
