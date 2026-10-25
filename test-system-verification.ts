import assert from 'assert';
import {
  resolveModel,
  isRetiredModelSlug,
  isOpenAICompatible,
  DEFAULT_FALLBACK_MODEL,
} from './src/lib/ai/defaults';
import {
  loadBedrockSkills,
  selectSpecialistSkills,
  compileSpecialistPrompt,
} from './src/lib/skills/registry';
import {
  buildRemoteMemoryContext,
  MEMORY_FILES,
} from './src/lib/memory/reader';
import {
  verifyProjectBuild,
} from './src/lib/sandbox/project-verifier';

console.log('====================================================');
console.log('🧪 RUNNING GOCODER SYSTEM VERIFICATION TEST SUITE');
console.log('====================================================\n');

let passedTests = 0;
let totalTests = 0;

function it(desc: string, fn: () => void | Promise<void>) {
  totalTests++;
  try {
    const res = fn();
    if (res instanceof Promise) {
      return res
        .then(() => {
          console.log(`  ✅ PASS: ${desc}`);
          passedTests++;
        })
        .catch((err) => {
          console.error(`  ❌ FAIL: ${desc}`);
          console.error(`     Error: ${err.message}`);
        });
    }
    console.log(`  ✅ PASS: ${desc}`);
    passedTests++;
  } catch (err: unknown) {
    console.error(`  ❌ FAIL: ${desc}`);
    console.error(`     Error: ${(err as Error).message || String(err)}`);
  }
}

async function runAll() {
  console.log('▶ [1/5] Testing AI Model Registry & Defaults...');

  it('Default fallback model is an active open-weights model', () => {
    assert.strictEqual(DEFAULT_FALLBACK_MODEL, 'meta-llama/llama-3.3-70b-instruct:free');
  });

  it('Popular models are NOT falsely classified as retired', () => {
    assert.strictEqual(isRetiredModelSlug('anthropic/claude-3.5-sonnet'), false);
    assert.strictEqual(isRetiredModelSlug('claude-3.5-sonnet'), false);
    assert.strictEqual(isRetiredModelSlug('deepseek/deepseek-r1:free'), false);
    assert.strictEqual(isRetiredModelSlug('meta-llama/llama-3.3-70b-instruct:free'), false);
    assert.strictEqual(isRetiredModelSlug('qwen/qwen-2.5-coder-32b-instruct:free'), false);
  });

  it('Model resolver preserves active user model preferences', () => {
    const resolvedClaude = resolveModel('openrouter', 'anthropic/claude-3.5-sonnet');
    assert.strictEqual(resolvedClaude, 'anthropic/claude-3.5-sonnet');

    const resolvedQwen = resolveModel('openrouter', 'qwen/qwen-2.5-coder-32b-instruct:free');
    assert.strictEqual(resolvedQwen, 'qwen/qwen-2.5-coder-32b-instruct:free');

    const resolvedDeepseek = resolveModel('openrouter', 'deepseek/deepseek-r1:free');
    assert.strictEqual(resolvedDeepseek, 'deepseek/deepseek-r1:free');
  });

  it('OpenAI compatibility check recognises supported providers', () => {
    assert.strictEqual(isOpenAICompatible('openrouter'), true);
    assert.strictEqual(isOpenAICompatible('openai'), true);
    assert.strictEqual(isOpenAICompatible('gemini'), true);
    assert.strictEqual(isOpenAICompatible('anthropic'), false);
  });

  console.log('\n▶ [2/5] Testing Specialist Skills Registry & Prompts...');

  it('Bedrock skills load successfully with static fallbacks', () => {
    const skills = loadBedrockSkills();
    assert.ok(skills['full-stack-developer'], 'full-stack-developer skill must exist');
    assert.ok(skills['ui-designer'], 'ui-designer skill must exist');
    assert.ok(skills['architecture'], 'architecture skill must exist');
  });

  it('Specialist selection accurately routes UI/frontend prompts', () => {
    const selected = selectSpecialistSkills('Create a sleek modern dark mode navbar with Tailwind CSS and glassmorphism');
    assert.ok(selected.some((s) => s.id === 'ui-designer'));
  });

  it('Specialist selection accurately routes architecture & backend prompts', () => {
    const selected = selectSpecialistSkills('Design a database schema migration and API endpoints for Supabase');
    assert.ok(selected.some((s) => s.id === 'architecture' || s.id === 'full-stack-developer'));
  });

  it('compileSpecialistPrompt returns persona and non-empty instructions', () => {
    const compiled = compileSpecialistPrompt('Build a React component with Next.js App Router');
    assert.ok(compiled.persona.name);
    assert.ok(compiled.persona.title);
    assert.ok(compiled.persona.icon);
    assert.ok(compiled.instructions.length > 50, 'Instructions must be substantial');
    assert.ok(compiled.instructions.includes('App Router'), 'Must contain App Router guidance');
  });

  console.log('\n▶ [3/5] Testing Remote Memory Architecture (.agent/)...');

  it('Canonical memory files list contains all 6 required files', () => {
    assert.strictEqual(MEMORY_FILES.length, 6);
    assert.ok(MEMORY_FILES.includes('MEMORY.md'));
    assert.ok(MEMORY_FILES.includes('REQUIREMENTS.md'));
    assert.ok(MEMORY_FILES.includes('ARCHITECTURE.md'));
    assert.ok(MEMORY_FILES.includes('DECISIONS.md'));
    assert.ok(MEMORY_FILES.includes('CONVENTIONS.md'));
    assert.ok(MEMORY_FILES.includes('TASKS.md'));
  });

  await it('Remote memory builder handles empty repo gracefully without throw', async () => {
    const mem = await buildRemoteMemoryContext('', 'main');
    assert.strictEqual(mem, '');
  });

  console.log('\n▶ [4/5] Testing Serverless Sandbox & Build Verifier Safety...');

  await it('verifyProjectBuild safely skips local npm install in serverless mode (VERCEL=1)', async () => {
    const prev = process.env.VERCEL;
    try {
      process.env.VERCEL = '1';
      const result = await verifyProjectBuild('test-owner/test-repo', 'agent/test-branch');
      assert.strictEqual(result.attempted, true);
      assert.strictEqual(result.ok, true);
      assert.strictEqual(result.stage, 'skipped');
      assert.ok(result.output?.includes('Serverless platform'));
    } finally {
      process.env.VERCEL = prev;
    }
  });

  console.log('\n▶ [5/5] Testing Protocol Cleaning & Parsing Logic...');

  // Emulate the cleanModelOutput and parseOrchestratorDecision functions from stream/route.ts
  function cleanModelOutput(text: string): string {
    let cleaned = (text || '').replace(/<think>[\s\S]*?<\/think>/gi, '');
    cleaned = cleaned.replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '');
    cleaned = cleaned.replace(/\*\*(PLAN|TASK|DONE|FEEDBACK|TASKS)(?:\s*\d*)?:\*\*/gi, '$1:');
    return cleaned.trim();
  }

  function parseDecision(rawText: string) {
    const t = cleanModelOutput(rawText);
    const lines = t.split('\n').map((l) => l.trim()).filter(Boolean);
    for (const line of lines.slice(0, 4)) {
      if (/^DONE\b/i.test(line) || /\bNO MORE TASKS\b/i.test(line)) {
        return { type: 'done', value: t.replace(/^[\s\S]*?DONE\s*[:=-]?\s*/i, '').trim() || 'Task completed successfully.' };
      }
      if (/^PLAN\b/i.test(line)) {
        const body = t.replace(/^[\s\S]*?PLAN\s*[:=]\s*/i, '');
        return { type: 'plan', body };
      }
      if (/^(?:NEXT\s*)?TASK\b/i.test(line)) {
        return { type: 'task', value: line.replace(/^(?:NEXT\s*)?TASK\s*\d*\s*[:)>\-=]\s*/i, '').trim() };
      }
    }
    return { type: 'unknown', value: t };
  }

  it('Strips <think> tags from thinking models (e.g. DeepSeek R1 / Nemotron)', () => {
    const raw = `<think>
I should create the auth button first.
Let's see what components exist.
</think>
TASK: Create src/components/AuthButton.tsx`;
    const cleaned = cleanModelOutput(raw);
    assert.strictEqual(cleaned, 'TASK: Create src/components/AuthButton.tsx');
    const decision = parseDecision(raw);
    assert.strictEqual(decision.type, 'task');
    assert.strictEqual(decision.value, 'Create src/components/AuthButton.tsx');
  });

  it('Parses markdown bold prefix formatting (**TASK 1:**)', () => {
    const raw = `**TASK 1:** Implement dark mode theme toggle`;
    const decision = parseDecision(raw);
    assert.strictEqual(decision.type, 'task');
    assert.strictEqual(decision.value, 'Implement dark mode theme toggle');
  });

  it('Parses conversational intro with DONE conclusion', () => {
    const raw = `Here is the final summary:
DONE: All components implemented and committed cleanly.`;
    const decision = parseDecision(raw);
    assert.strictEqual(decision.type, 'done');
    assert.ok(decision.value?.includes('All components implemented'));
  });

  console.log('\n▶ [6/6] Testing Real-Time Provider Models Architecture...');

  await it('OpenRouter adapter provides live or fallback models in real time', async () => {
    const { getAIProviderAdapter } = await import('./src/lib/ai/factory');
    const adapter = getAIProviderAdapter('openrouter');
    const models = await adapter.listModels();
    assert.ok(Array.isArray(models));
    assert.ok(models.length > 0);
    assert.ok(models.some((m) => m.id.includes('llama') || m.id.includes('claude') || m.id.includes('deepseek')));
  });

  await it('OpenAI adapter provides chat/reasoning models', async () => {
    const { getAIProviderAdapter } = await import('./src/lib/ai/factory');
    const adapter = getAIProviderAdapter('openai');
    const models = await adapter.listModels();
    assert.ok(Array.isArray(models));
    assert.ok(models.length > 0);
    assert.ok(models.some((m) => m.id.includes('gpt-4o') || m.id.includes('o1')));
  });

  await it('Anthropic adapter provides Claude models', async () => {
    const { getAIProviderAdapter } = await import('./src/lib/ai/factory');
    const adapter = getAIProviderAdapter('anthropic');
    const models = await adapter.listModels();
    assert.ok(Array.isArray(models));
    assert.ok(models.length > 0);
    assert.ok(models.some((m) => m.id.includes('claude-3-5') || m.id.includes('claude-3-7')));
  });

  await it('Gemini adapter provides Gemini generation models', async () => {
    const { getAIProviderAdapter } = await import('./src/lib/ai/factory');
    const adapter = getAIProviderAdapter('gemini');
    const models = await adapter.listModels();
    assert.ok(Array.isArray(models));
    assert.ok(models.length > 0);
    assert.ok(models.some((m) => m.id.includes('gemini-')));
  });

  console.log('\n====================================================');
  console.log(`📊 TEST RESULTS: ${passedTests} / ${totalTests} TESTS PASSED`);
  console.log('====================================================\n');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runAll().catch((e) => {
  console.error('Fatal test runner error:', e);
  process.exit(1);
});
