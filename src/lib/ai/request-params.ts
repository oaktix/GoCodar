/**
 * Per-model request parameters. Providers reject some sampling and token fields on newer models
 * (for example Claude 4.6+ returns 400 "temperature is deprecated for this model", and OpenAI's
 * reasoning-era models reject max_tokens). Build every request through here so a model only gets
 * the fields it accepts.
 */

export const OUTPUT_TOKENS = 4096;

/** Anthropic model lines that no longer accept a temperature value (4.6 and later). */
const ANTHROPIC_NO_TEMPERATURE = [/^claude-(opus|sonnet|haiku|fable|mythos)-(4[.-][6-9]|5)/];

/** OpenAI reasoning-era models: no temperature, and token limit is max_completion_tokens. */
const OPENAI_REASONING = [/^gpt-(5|6)/, /^o[1-9]/];

function bare(model: string): string {
  const m = model.toLowerCase();
  return m.includes('/') ? m.slice(m.lastIndexOf('/') + 1) : m;
}

export function acceptsTemperature(provider: string, model: string): boolean {
  const name = bare(model);
  if (provider === 'anthropic') return !ANTHROPIC_NO_TEMPERATURE.some((re) => re.test(name));
  if (provider === 'openai') return !OPENAI_REASONING.some((re) => re.test(name));
  // OpenRouter forwards to the upstream model; apply the same rules to the vendor models it hosts.
  if (provider === 'openrouter') {
    if (model.startsWith('anthropic/')) return !ANTHROPIC_NO_TEMPERATURE.some((re) => re.test(name));
    if (model.startsWith('openai/')) return !OPENAI_REASONING.some((re) => re.test(name));
  }
  return true;
}

export interface SamplingOptions {
  temperature?: number;
  maxTokens?: number;
}

/** Fields for an OpenAI-compatible chat request (OpenAI, OpenRouter, Gemini's compat endpoint). */
export function openAiCompatParams(
  provider: string,
  model: string,
  opts: SamplingOptions = {}
): Record<string, number> {
  const out: Record<string, number> = {};
  const reasoning =
    (provider === 'openai' && OPENAI_REASONING.some((re) => re.test(bare(model)))) ||
    (provider === 'openrouter' && model.startsWith('openai/') && OPENAI_REASONING.some((re) => re.test(bare(model))));
  const tokenKey = reasoning ? 'max_completion_tokens' : 'max_tokens';
  out[tokenKey] = opts.maxTokens ?? OUTPUT_TOKENS;
  if (acceptsTemperature(provider, model)) out.temperature = opts.temperature ?? 0.1;
  return out;
}

/** Fields for an Anthropic Messages request. */
export function anthropicParams(model: string, opts: SamplingOptions = {}): Record<string, number> {
  const out: Record<string, number> = { max_tokens: opts.maxTokens ?? OUTPUT_TOKENS };
  if (acceptsTemperature('anthropic', model)) out.temperature = opts.temperature ?? 0.1;
  return out;
}

/**
 * Send a model request. If the provider rejects a parameter for this model, drop or swap that
 * parameter and retry once. This covers model IDs the rules above do not know yet, so a run keeps
 * going when a provider changes its limits. Only parameter errors are retried.
 */
export async function fetchModel(url: string, init: RequestInit): Promise<Response> {
  const res = await fetch(url, init);
  if (res.status !== 400 || typeof init.body !== 'string') return res;

  const errText = (await res.clone().text().catch(() => '')).toLowerCase();
  const body = JSON.parse(init.body) as Record<string, unknown>;
  let changed = false;

  if (
    body.temperature !== undefined &&
    /temperature/.test(errText) &&
    /deprecat|not supported|unsupported|not allowed/.test(errText)
  ) {
    delete body.temperature;
    changed = true;
  }
  if (/max_tokens|max_completion_tokens/.test(errText) && /not supported|unsupported|use /.test(errText)) {
    if (body.max_tokens !== undefined) {
      body.max_completion_tokens = body.max_tokens;
      delete body.max_tokens;
      changed = true;
    } else if (body.max_completion_tokens !== undefined) {
      body.max_tokens = body.max_completion_tokens;
      delete body.max_completion_tokens;
      changed = true;
    }
  }
  if (!changed) return res;
  return fetch(url, { ...init, body: JSON.stringify(body) });
}
