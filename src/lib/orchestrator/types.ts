export interface OrchestratorObjective {
  id: string;
  title: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  createdAt: number;
  updatedAt: number;
  planModeOutput?: string;
  buildModeOutput?: string;
  verificationResults?: VerificationResult[];
  assignedTasks: OrchestratorTask[];
  context: Record<string, any>;
}

export interface OrchestratorTask {
  id: string;
  objectiveId: string;
  title: string;
  description: string;
  type: 'plan' | 'build' | 'verify' | 'review';
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'failed' | 'blocked';
  assignedTo: 'user_ai' | 'orchestrator';
  priority: 'high' | 'medium' | 'low';
  createdAt: number;
  updatedAt: number;
  result?: string;
  error?: string;
  dependencies: string[];
}

export interface VerificationResult {
  id: string;
  taskId: string;
  type: 'build' | 'test' | 'lint' | 'typecheck' | 'security';
  status: 'passed' | 'failed' | 'skipped';
  output: string;
  timestamp: number;
}

export interface OrchestratorState {
  objectives: OrchestratorObjective[];
  currentObjectiveId: string | null;
  currentTaskId: string | null;
  mode: 'plan' | 'build';
  isProcessing: boolean;
  lastSync: number;
}

export interface OrchestratorEvent {
  type: 'objective_created' | 'objective_updated' | 'task_assigned' | 'task_completed' | 'mode_switched' | 'verification_complete' | 'context_updated';
  payload: any;
  timestamp: number;
}

export interface OrchestratorConfig {
  autoSwitchToBuild: boolean;
  requireApprovalForBuild: boolean;
  maxConcurrentTasks: number;
  verificationSteps: ('build' | 'test' | 'lint' | 'typecheck' | 'security')[];
}