export type PlanId = 'free' | 'builder' | 'pro' | 'team';

export type SubscriptionState = 'free' | 'active' | 'past_due' | 'cancelled' | 'expired';

export interface PlanEntitlements {
  maxWorkspaces: number;
  maxRepositories: number;
  maxAIConnections: number;

  agentRunsPerPeriod: number;
  executionUnitsPerPeriod: number;

  maxAttachmentSizeMB: number;
  maxAttachmentCount: number;

  maxRunHistoryDays: number;

  deploymentEnabled: boolean;
  automaticDeployment: boolean;

  advancedMemory: boolean;
  advancedGit: boolean;
  multipleEnvironments: boolean;
  priorityExecution: boolean;
}

export interface PlanDefinition {
  id: PlanId;
  name: string;
  priceMonthlyUSD: number;
  description: string;
  badge?: string;
  comingSoon?: boolean;
  entitlements: PlanEntitlements;
  features: string[];
}

export interface InternalUsageMetrics {
  executionRuns: number;
  executionDurationSec: number;
  cpuUsageSeconds: number;
  memoryMbSeconds: number;
  sandboxStorageMB: number;
  artifactSizeBytes: number;
  buildCount: number;
  testCount: number;
}

export interface UsagePeriodRecord extends InternalUsageMetrics {
  userId: string;
  workspaceId?: string;
  periodStart: Date;
  periodEnd: Date;
  computeUnits: number;
}

export type FeatureKey = keyof Pick<
  PlanEntitlements,
  | 'deploymentEnabled'
  | 'automaticDeployment'
  | 'advancedMemory'
  | 'advancedGit'
  | 'multipleEnvironments'
  | 'priorityExecution'
>;

export type UsageMetricKey = 'workspaces' | 'repositories' | 'aiConnections' | 'agentRuns' | 'executionUnits' | 'attachmentSize';
