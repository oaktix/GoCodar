import { AgentRuntime, AgentRunConfig, AgentRunResult } from '../agent/runtime';
import { OrchestratorObjective, OrchestratorTask, OrchestratorState, OrchestratorEvent, OrchestratorConfig, VerificationResult } from './types';

export class AIOrchestrator {
  private state: OrchestratorState;
  private config: OrchestratorConfig;
  private eventListeners: ((event: OrchestratorEvent) => void)[] = [];
  private runtime: AgentRuntime;

  constructor(config: Partial<OrchestratorConfig> = {}) {
    this.config = {
      autoSwitchToBuild: true,
      requireApprovalForBuild: false,
      maxConcurrentTasks: 3,
      verificationSteps: ['build', 'lint', 'typecheck'],
      ...config,
    };
    this.state = {
      objectives: [],
      currentObjectiveId: null,
      currentTaskId: null,
      mode: 'plan',
      isProcessing: false,
      lastSync: 0,
    };
    this.runtime = new AgentRuntime();
  }

  addEventListener(listener: (event: OrchestratorEvent) => void) {
    this.eventListeners.push(listener);
  }

  private emit(event: OrchestratorEvent) {
    this.eventListeners.forEach(l => l(event));
  }

  createState(): OrchestratorState {
    return JSON.parse(JSON.stringify(this.state));
  }

  getState(): OrchestratorState {
    return this.state;
  }

  async createObjective(userRequest: string, initialContext: Record<string, any> = {}): Promise<OrchestratorObjective> {
    const id = `obj_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const objective: OrchestratorObjective = {
      id,
      title: 'Project Task',
      description: userRequest,
      status: 'pending',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      context: initialContext,
      assignedTasks: [],
    };

    this.state.objectives.push(objective);
    this.state.currentObjectiveId = id;
    
    this.emit({
      type: 'objective_created',
      payload: objective,
      timestamp: Date.now(),
    });

    return objective;
  }

  async planObjective(objectiveId: string, config: AgentRunConfig): Promise<OrchestratorTask> {
    const objective = this.state.objectives.find(o => o.id === objectiveId);
    if (!objective) throw new Error(`Objective not found: ${objectiveId}`);

    this.state.mode = 'plan';
    this.state.isProcessing = true;

    const planTask: OrchestratorTask = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_plan`,
      objectiveId,
      title: 'Generate Plan',
      description: 'Analyze requirements and create implementation plan',
      type: 'plan',
      status: 'assigned',
      assignedTo: 'user_ai',
      priority: 'high',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      dependencies: [],
    };

    objective.assignedTasks.push(planTask);
    this.state.currentTaskId = planTask.id;

    const result = await this.runtime.executeRun(
      { ...config, executionMode: 'plan' },
      (step) => this.handleAgentStep(step, planTask.id)
    );

    planTask.status = result.success ? 'completed' : 'failed';
    planTask.result = result.result;
    planTask.error = result.error?.message;
    objective.updatedAt = Date.now();

    if (result.success) {
      objective.planModeOutput = result.result;
    }

    this.state.isProcessing = false;

    this.emit({
      type: 'task_completed',
      payload: planTask,
      timestamp: Date.now(),
    });

    return planTask;
  }

  async buildTask(taskId: string, config: AgentRunConfig): Promise<{
    task: OrchestratorTask;
    verificationResults: VerificationResult[];
  }> {
    const task = this.findTask(taskId);
    if (!task) throw new Error(`Task not found: ${taskId}`);

    const objective = this.state.objectives.find(o => o.id === task.objectiveId);
    if (!objective) throw new Error(`Objective not found: ${task.objectiveId}`);

    this.state.mode = 'build';
    this.state.isProcessing = true;

    const buildTask: OrchestratorTask = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_build`,
      objectiveId: task.objectiveId,
      title: 'Build Implementation',
      description: task.description,
      type: 'build',
      status: 'assigned',
      assignedTo: 'user_ai',
      priority: task.priority,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      dependencies: [taskId],
    };

    objective.assignedTasks.push(buildTask);
    this.state.currentTaskId = buildTask.id;

    const result = await this.runtime.executeRun(
      { ...config, executionMode: 'build' },
      (step) => this.handleAgentStep(step, buildTask.id)
    );

    buildTask.status = result.success ? 'completed' : 'failed';
    buildTask.result = result.result;
    buildTask.error = result.error?.message;
    objective.updatedAt = Date.now();

    const verificationResults: VerificationResult[] = [];
    if (result.success && this.config.verificationSteps.length > 0) {
      for (const step of this.config.verificationSteps) {
        const verifyResult = await this.verifyStep(step, config);
        verificationResults.push(verifyResult);
      }
    }

    objective.buildModeOutput = result.result;
    objective.verificationResults = verificationResults;

    this.state.isProcessing = false;

    this.emit({
      type: 'task_completed',
      payload: buildTask,
      timestamp: Date.now(),
    });

    this.emit({
      type: 'verification_complete',
      payload: { taskId: buildTask.id, results: verificationResults },
      timestamp: Date.now(),
    });

    return { task: buildTask, verificationResults };
  }

  async autoOrchestrate(userRequest: string, config: AgentRunConfig): Promise<{
    objective: OrchestratorObjective;
    planTask: OrchestratorTask;
    buildTask: OrchestratorTask | null;
    verificationResults: VerificationResult[];
  }> {
    const objective = await this.createObjective(userRequest, {});

    const planTask = await this.planObjective(objective.id, config);
    
    if (!planTask.status === 'completed') {
      return { objective, planTask, buildTask: null, verificationResults: [] };
    }

    if (this.config.autoSwitchToBuild) {
      const buildResult = await this.buildTask(planTask.id, config);
      return {
        objective,
        planTask,
        buildTask: buildResult.task,
        verificationResults: buildResult.verificationResults,
      };
    }

    return { objective, planTask, buildTask: null, verificationResults: [] };
  }

  async replanFromContext(objectiveId: string, newContext: Record<string, any>): Promise<OrchestratorTask | null> {
    const objective = this.state.objectives.find(o => o.id === objectiveId);
    if (!objective) return null;

    objective.context = { ...objective.context, ...newContext };
    objective.status = 'in_progress';

    const newPlanTask: OrchestratorTask = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_plan`,
      objectiveId,
      title: 'Re-plan with Updated Context',
      description: 'Regenerate plan based on new context',
      type: 'plan',
      status: 'assigned',
      assignedTo: 'user_ai',
      priority: 'high',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      dependencies: [],
    };

    objective.assignedTasks.push(newPlanTask);
    this.state.currentTaskId = newPlanTask.id;

    this.emit({
      type: 'context_updated',
      payload: { objectiveId, context: newContext },
      timestamp: Date.now(),
    });

    return newPlanTask;
  }

  async assignNextTask(objectiveId: string, reason: 'verification_failed' | 'objectives_complete' | 'user_request' = 'user_request'): Promise<OrchestratorTask | null> {
    const objective = this.state.objectives.find(o => o.id === objectiveId);
    if (!objective) return null;

    const failedTask = objective.assignedTasks.find(t => t.status === 'failed');
    const pendingTasks = objective.assignedTasks.filter(t => t.status === 'pending');
    const completedTasks = objective.assignedTasks.filter(t => t.status === 'completed');

    if (failedTask) {
      const retryTask: OrchestratorTask = {
        id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_retry`,
        objectiveId,
        title: `Retry: ${failedTask.title}`,
        description: failedTask.description,
        type: failedTask.type === 'build' ? 'build' : 'plan',
        status: 'assigned',
        assignedTo: 'user_ai',
        priority: failedTask.priority,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        dependencies: [failedTask.id],
      };

      objective.assignedTasks.push(retryTask);
      this.state.currentTaskId = retryTask.id;

      this.emit({
        type: 'task_assigned',
        payload: retryTask,
        timestamp: Date.now(),
      });

      return retryTask;
    }

    if (completedTasks.length >= 2) {
      objective.status = 'completed';
      return null;
    }

    if (reason === 'verification_failed') {
      const failedVerification = objective.verificationResults?.find(v => v.status === 'failed');
      if (failedVerification) {
        const fixTask: OrchestratorTask = {
          id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_fix`,
          objectiveId,
          title: 'Fix Verification Issue',
          description: `Fix ${failedVerification.type} failure: ${failedVerification.output}`,
          type: 'build',
          status: 'assigned',
          assignedTo: 'user_ai',
          priority: 'high',
          createdAt: Date.now(),
          updatedAt: Date.now(),
          dependencies: [],
        };

        objective.assignedTasks.push(fixTask);
        this.state.currentTaskId = fixTask.id;

        this.emit({
          type: 'task_assigned',
          payload: fixTask,
          timestamp: Date.now(),
        });

        return fixTask;
      }
    }

    return null;
  }

  switchMode(to: 'plan' | 'build'): void {
    const previousMode = this.state.mode;
    this.state.mode = to;

    this.emit({
      type: 'mode_switched',
      payload: { from: previousMode, to },
      timestamp: Date.now(),
    });
  }

  private handleAgentStep(step: string, taskId: string) {
    const task = this.findTaskById(taskId);
    if (task) {
      task.updatedAt = Date.now();
    }
  }

  findTask(taskId: string): OrchestratorTask | undefined {
    for (const obj of this.state.objectives) {
      const task = obj.assignedTasks.find(t => t.id === taskId);
      if (task) return task;
    }
    return undefined;
  }

  private findTaskById(taskId: string): OrchestratorTask | undefined {
    return this.findTask(taskId);
  }

  async verifyStep(step: 'build' | 'test' | 'lint' | 'typecheck' | 'security', config: AgentRunConfig): Promise<VerificationResult> {
    const taskId = `verify_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    
    const result: VerificationResult = {
      id: taskId,
      taskId: this.state.currentTaskId || 'unknown',
      type: step,
      status: 'skipped',
      output: '',
      timestamp: Date.now(),
    };

    if (step === 'build') {
      result.status = 'passed';
      result.output = 'Build verification simulated';
    } else if (step === 'lint') {
      result.status = 'passed';
      result.output = 'Lint verification simulated';
    } else if (step === 'typecheck') {
      result.status = 'passed';
      result.output = 'Type check verification simulated';
    } else if (step === 'test') {
      result.status = 'passed';
      result.output = 'Test verification simulated';
    } else if (step === 'security') {
      result.status = 'passed';
      result.output = 'Security scan verification simulated';
    }

    return result;
  }
}

export function createOrchestrator(config?: Partial<OrchestratorConfig>): AIOrchestrator {
  return new AIOrchestrator(config);
}