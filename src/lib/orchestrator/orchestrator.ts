import { OrchestratorObjective, OrchestratorTask, OrchestratorState, OrchestratorConfig, OrchestratorEvent, VerificationResult } from './types';

export class AIOrchestrator {
  private state: OrchestratorState;
  private config: OrchestratorConfig;
  private eventListeners: ((event: OrchestratorEvent) => void)[] = [];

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
  }

  addEventListener(listener: (event: OrchestratorEvent) => void) {
    this.eventListeners.push(listener);
  }

  emit(event: OrchestratorEvent) {
    this.eventListeners.forEach(l => l(event));
  }

  getState(): OrchestratorState {
    return this.state;
  }

  setState(newState: Partial<OrchestratorState>) {
    this.state = { ...this.state, ...newState };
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

  getMode(): 'plan' | 'build' {
    return this.state.mode;
  }

  setMode(mode: 'plan' | 'build') {
    const previousMode = this.state.mode;
    this.state.mode = mode;

    this.emit({
      type: 'mode_switched',
      payload: { from: previousMode, to: mode },
      timestamp: Date.now(),
    });
  }

  findTask(taskId: string): OrchestratorTask | undefined {
    for (const obj of this.state.objectives) {
      const task = obj.assignedTasks.find(t => t.id === taskId);
      if (task) return task;
    }
    return undefined;
  }

  assignNextTask(objectiveId: string, reason: 'verification_failed' | 'objectives_complete' | 'user_request' = 'user_request'): OrchestratorTask | null {
    const objective = this.state.objectives.find(o => o.id === objectiveId);
    if (!objective) return null;

    const completedTasks = objective.assignedTasks.filter(t => t.status === 'completed');

    if (completedTasks.length >= 2) {
      objective.status = 'completed';
      return null;
    }

    const buildTask: OrchestratorTask = {
      id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}_build`,
      objectiveId,
      title: 'Build Implementation',
      description: objective.description,
      type: 'build',
      status: 'assigned',
      assignedTo: 'user_ai',
      priority: 'high',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      dependencies: [],
    };

    objective.assignedTasks.push(buildTask);
    this.state.currentTaskId = buildTask.id;

    this.emit({
      type: 'task_assigned',
      payload: buildTask,
      timestamp: Date.now(),
    });

    return buildTask;
  }
}

export function createOrchestrator(config?: Partial<OrchestratorConfig>): AIOrchestrator {
  return new AIOrchestrator(config);
}