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

/** Fields for an OpenAI-compatible chat request (OpenAI, OpenRouter, Gemini's compat endpoint). */
export function openAiCompatParams(provider: string, model: string): Record<string, number> {
  const out: Record<string, number> = {};
  const reasoning =
    (provider === 'openai' && OPENAI_REASONING.some((re) => re.test(bare(model)))) ||
    (provider === 'openrouter' && model.startsWith('openai/') && OPENAI_REASONING.some((re) => re.test(bare(model))));
  if (reasoning) {
    out.max_completion_tokens = OUTPUT_TOKENS;
  } else {
    out.max_tokens = OUTPUT_TOKENS;
  }
  if (acceptsTemperature(provider, model)) out.temperature = 0.1;
  return out;
}

/** Fields for an Anthropic Messages request. */
export function anthropicParams(model: string): Record<string, number> {
  const out: Record<string, number> = { max_tokens: OUTPUT_TOKENS };
  if (acceptsTemperature('anthropic', model)) out.temperature = 0.1;
  return out;
}
