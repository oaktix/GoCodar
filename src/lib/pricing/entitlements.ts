import { PlanDefinition, PlanEntitlements, PlanId, FeatureKey, UsageMetricKey } from './types';

export const PLANS: Record<PlanId, PlanDefinition> = {
  free: {
    id: 'free',
    name: 'Free',
    priceMonthlyUSD: 0,
    description: 'Best for trying the platform and personal projects.',
    entitlements: {
      maxWorkspaces: 1,
      maxRepositories: 1,
      maxAIConnections: 1,
      agentRunsPerPeriod: 50,
      executionUnitsPerPeriod: 100,
      maxAttachmentSizeMB: 10,
      maxAttachmentCount: 5,
      maxRunHistoryDays: 7,
      deploymentEnabled: false,
      automaticDeployment: false,
      advancedMemory: false,
      advancedGit: false,
      multipleEnvironments: false,
      priorityExecution: false,
    },
    features: [
      '1 workspace & 1 repository',
      '1 active AI connection (BYOK)',
      'Basic agent access & memory',
      'Basic code execution & validation',
      'Standard internal specialist skills',
      '7 days agent history',
    ],
  },
  builder: {
    id: 'builder',
    name: 'Builder',
    priceMonthlyUSD: 12,
    badge: 'Most Popular',
    description: 'Best for serious individual builders and indie hackers.',
    entitlements: {
      maxWorkspaces: 5,
      maxRepositories: 10,
      maxAIConnections: 5,
      agentRunsPerPeriod: 500,
      executionUnitsPerPeriod: 2000,
      maxAttachmentSizeMB: 50,
      maxAttachmentCount: 25,
      maxRunHistoryDays: 30,
      deploymentEnabled: true,
      automaticDeployment: false,
      advancedMemory: true,
      advancedGit: true,
      multipleEnvironments: true,
      priorityExecution: true,
    },
    features: [
      'Up to 5 workspaces & 10 repositories',
      'Multiple AI provider connections (BYOK)',
      'Unlimited project memory',
      'Expanded agent execution & longer runs',
      'Automatic build/test/fix loops',
      'Advanced Git operations & environment management',
      '30 days agent history',
      'Priority execution',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    priceMonthlyUSD: 25,
    description: 'Best for power users and professional developers managing multiple projects.',
    entitlements: {
      maxWorkspaces: 9999, // Fair use unlimited
      maxRepositories: 9999, // Fair use unlimited
      maxAIConnections: 9999,
      agentRunsPerPeriod: 2500,
      executionUnitsPerPeriod: 10000,
      maxAttachmentSizeMB: 200,
      maxAttachmentCount: 100,
      maxRunHistoryDays: 90,
      deploymentEnabled: true,
      automaticDeployment: true,
      advancedMemory: true,
      advancedGit: true,
      multipleEnvironments: true,
      priorityExecution: true,
    },
    features: [
      'Unlimited workspaces & repositories (fair use)',
      'Higher execution allowance & sandbox resource limits',
      'Advanced security controls & extended execution history',
      'Larger project context & attachment limits',
      'Early access to advanced agent capabilities',
      '90 days agent history',
    ],
  },
  team: {
    id: 'team',
    name: 'Team',
    priceMonthlyUSD: 49,
    comingSoon: true,
    description: 'Collaborative AI workspace for developer teams (Coming Soon).',
    entitlements: {
      maxWorkspaces: 9999,
      maxRepositories: 9999,
      maxAIConnections: 9999,
      agentRunsPerPeriod: 10000,
      executionUnitsPerPeriod: 50000,
      maxAttachmentSizeMB: 500,
      maxAttachmentCount: 500,
      maxRunHistoryDays: 365,
      deploymentEnabled: true,
      automaticDeployment: true,
      advancedMemory: true,
      advancedGit: true,
      multipleEnvironments: true,
      priorityExecution: true,
    },
    features: [
      'Shared workspaces & team memory',
      'Organization permissions & approval workflows',
      'Team audit logs & shared deployment environments',
      'Centralized AI provider configuration',
    ],
  },
};

export function getPlanEntitlements(planId: PlanId): PlanEntitlements {
  return PLANS[planId]?.entitlements || PLANS.free.entitlements;
}

export function canUseFeature(planId: PlanId, feature: FeatureKey): boolean {
  const entitlements = getPlanEntitlements(planId);
  return Boolean(entitlements[feature]);
}

export function getRemainingUsage(
  planId: PlanId,
  currentCount: number,
  metric: UsageMetricKey
): { allowed: boolean; remaining: number; max: number } {
  const entitlements = getPlanEntitlements(planId);

  let max = 0;
  switch (metric) {
    case 'workspaces':
      max = entitlements.maxWorkspaces;
      break;
    case 'repositories':
      max = entitlements.maxRepositories;
      break;
    case 'aiConnections':
      max = entitlements.maxAIConnections;
      break;
    case 'agentRuns':
      max = entitlements.agentRunsPerPeriod;
      break;
    case 'executionUnits':
      max = entitlements.executionUnitsPerPeriod;
      break;
    case 'attachmentSize':
      max = entitlements.maxAttachmentSizeMB;
      break;
  }

  const remaining = Math.max(0, max - currentCount);
  return {
    allowed: currentCount < max,
    remaining,
    max,
  };
}
