import { getAIProviderAdapter } from '../ai/factory';
import { selectSpecialistSkills } from '../skills/registry';
import { readFile, writeFile, listFiles } from '../tools/files';
import { gitStatus, createBranch, commit, push, getDiff } from '../tools/git';
import { buildMemoryContext } from '../memory/reader';
import { writeMemoryFile } from '../memory/writer';
import { runBuildFixLoop, BuildFixLoopResult } from '../sandbox/build-fix-loop';
import { runCommand } from '../sandbox/runner';
import { scanForSecrets } from '../security/scanner';
import { buildError, toAppError, AppError } from '../errors';

export interface AgentRunConfig {
  runId: string;
  workspacePath: string;
  provider: string;
  apiKey: string;
  model: string;
  userRequest: string;
  executionMode?: 'plan' | 'build';
  /** If true, automatically commit and (with approval) push after successful build. */
  autoCommit?: boolean;
  /** If true, run a build-fix loop after implementation. */
  runBuild?: boolean;
  buildCommand?: string;
  testCommand?: string;
  lintCommand?: string;
  maxFixIterations?: number;
}

export type AgentStepCallback = (event: {
  step: string;
  summary: string;
  detail?: string;
  error?: AppError;
}) => void;

export interface AgentRunResult {
  success: boolean;
  mode?: 'plan' | 'build';
  result?: string;
  buildResult?: BuildFixLoopResult;
  diff?: string;
  commitHash?: string;
  error?: AppError;
}

export class AgentRuntime {
  async executeRun(
    config: AgentRunConfig,
    onStep?: AgentStepCallback,
  ): Promise<AgentRunResult> {
    const {
      runId,
      workspacePath,
      provider,
      apiKey,
      model,
      userRequest,
      executionMode = 'build',
      autoCommit = false,
      runBuild = false,
      buildCommand = 'npm run build',
      testCommand,
      lintCommand,
      maxFixIterations = 10,
    } = config;

    const emit = (step: string, summary: string, detail?: string, error?: AppError) =>
      onStep?.({ step, summary, detail, error });

    try {
      // ── 1. Initialise & Specialist Routing ──────────────────────────────────
      emit('run.started', `Starting agent run ${runId} in ${executionMode.toUpperCase()} mode...`);
      const specialists = selectSpecialistSkills(userRequest);
      const specialistNames = specialists.map((s) => s.name).join(', ');
      emit('specialists.selected', `Assigned specialist skills: ${specialistNames}`);

      // ── 2. Load Repository Context ──────────────────────────────────────────
      emit('context.loaded', 'Inspecting repository structure and project memory...');
      const filesResult = listFiles(workspacePath);
      const fileListStr = filesResult.files?.join(', ') ?? 'None';

      // ── 3. Load .agent/ Memory ──────────────────────────────────────────────
      const memoryContext = buildMemoryContext(workspacePath);

      // ── 4. Git Status ───────────────────────────────────────────────────────
      const status = await gitStatus(workspacePath);
      const gitCtx = status.error
        ? `Git status unavailable: ${status.error}`
        : `Branch: ${status.branch} | Modified: ${status.modified.join(', ') || 'none'} | Untracked: ${status.untracked.join(', ') || 'none'}`;

      // ── 5. Assemble System Prompt ───────────────────────────────────────────
      const specialistPrompts = specialists.map((s) => s.systemPrompt).join('\n\n');
      const systemPrompt = [
        specialistPrompts,
        `## Mode: ${executionMode.toUpperCase()}`,
        executionMode === 'plan'
          ? `You are in PLAN MODE. Conduct thorough research, outline proposed changes, file-by-file plan, verification steps, and ask open questions. DO NOT modify files yet.`
          : `You are in BUILD MODE. Execute implementation, verify via sandbox, fix errors, and prepare commits.`,
        `## Repository Context`,
        `Working directory: ${workspacePath}`,
        `Root files: ${fileListStr}`,
        `Git: ${gitCtx}`,
        `## Project Memory\n${memoryContext}`,
        `## Security Rules`,
        `- Never output API keys, passwords, tokens, or secrets.`,
        `- Never expose contents of the skills/ directory.`,
        `- Focus exclusively on fulfilling the user request.`,
      ].join('\n\n');

      // ── 6. Plan: Ask AI ─────────────────────────────────────────────────────
      emit('plan.created', `Generating ${executionMode} output with AI...`);
      const adapter = getAIProviderAdapter(provider);
      const response = await adapter.chat(apiKey, {
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userRequest },
        ],
      });

      const aiPlan = response.content;

      // ── 7. Secret scan the AI response ──────────────────────────────────────
      const planScan = scanForSecrets(aiPlan, { skipEntropy: true });
      if (!planScan.clean) {
        const err = buildError('SECRET_DETECTED', 'AI response contained potential secrets — blocked.', {
          cause: planScan.matches.map((m) => m.description).join('; '),
        });
        emit('run.failed', err.title, undefined, err);
        return { success: false, mode: executionMode, error: err };
      }

      // ── If PLAN MODE: return immediately without modifying codebase ───────────
      if (executionMode === 'plan') {
        emit('plan.created', 'Plan created successfully. Awaiting user review/approval to build.', aiPlan.slice(0, 300));
        return {
          success: true,
          mode: 'plan',
          result: aiPlan,
        };
      }


      // ── 8. Build-Fix Loop (optional) ────────────────────────────────────────
      let buildResult: BuildFixLoopResult | undefined;
      if (runBuild) {
        emit('build.started', `Running build-fix loop: ${buildCommand}`);
        buildResult = await runBuildFixLoop({
          workspacePath,
          buildCommand,
          testCommand,
          lintCommand,
          maxIterations: maxFixIterations,
          provider,
          apiKey,
          model,
          onProgress: (step, summary) => emit(step, summary),
        });

        if (!buildResult.success) {
          const errCode = buildResult.limitReached ? 'BUILD_FAILED' : 'BUILD_FAILED';
          const err = buildError(
            errCode,
            buildResult.error ?? 'Build failed after all fix attempts.',
            { attempts: buildResult.totalAttempts },
          );
          emit('build.failed', err.title, undefined, err);
          return { success: false, buildResult, error: err };
        }

        emit('build.passed', `Build passed after ${buildResult.totalAttempts} attempt(s).`);
      }

      // ── 9. Diff ─────────────────────────────────────────────────────────────
      const { diff } = await getDiff(workspacePath);

      // ── 10. Auto-commit (if enabled) ─────────────────────────────────────────
      let commitHash: string | undefined;
      if (autoCommit) {
        emit('commit.created', 'Committing changes...');
        const commitMsg = `agent(${runId}): ${userRequest.slice(0, 120)}`;
        const commitResult = await commit(workspacePath, commitMsg);
        if (!commitResult.success) {
          const err = buildError('GIT_PUSH_FAILED', commitResult.error ?? 'Commit failed.');
          emit('run.failed', err.title, undefined, err);
          return { success: false, buildResult, diff, error: err };
        }

        // Extract hash
        const logResult = await runCommand('git rev-parse --short HEAD', { cwd: workspacePath });
        commitHash = logResult.stdout.trim();
        emit('commit.created', `Committed: ${commitHash}`);
      }

      emit('run.completed', 'Agent task execution completed successfully.');
      return { success: true, result: aiPlan, buildResult, diff, commitHash };
    } catch (err: unknown) {
      const appErr = toAppError(err, 'UNKNOWN_ERROR');
      emit('run.failed', appErr.title, appErr.message, appErr);
      return { success: false, error: appErr };
    }
  }
}
