import { InternalUsageMetrics } from './types';

export interface ComputeUnitConversionConfig {
  perRunWeight: number;
  perCpuSecondWeight: number;
  perMemoryGbSecondWeight: number;
  perBuildWeight: number;
  perTestWeight: number;
}

export const DEFAULT_COMPUTE_CONFIG: ComputeUnitConversionConfig = {
  perRunWeight: 1.0,
  perCpuSecondWeight: 0.05,
  perMemoryGbSecondWeight: 0.02,
  perBuildWeight: 0.5,
  perTestWeight: 0.25,
};

/**
 * Calculates Compute Units based on internal infrastructure usage metrics.
 * Configurable without hard-coding rules across components.
 */
export function calculateComputeUnits(
  metrics: Partial<InternalUsageMetrics>,
  config: ComputeUnitConversionConfig = DEFAULT_COMPUTE_CONFIG
): number {
  const runs = metrics.executionRuns || 0;
  const cpuSec = metrics.cpuUsageSeconds || 0;
  const memMbSec = metrics.memoryMbSeconds || 0;
  const builds = metrics.buildCount || 0;
  const tests = metrics.testCount || 0;

  const memoryGbSec = memMbSec / 1024;

  const computeUnits =
    runs * config.perRunWeight +
    cpuSec * config.perCpuSecondWeight +
    memoryGbSec * config.perMemoryGbSecondWeight +
    builds * config.perBuildWeight +
    tests * config.perTestWeight;

  return Math.ceil(computeUnits);
}

export interface UsageAggregationParams {
  userId: string;
  workspaceId?: string;
  metrics: Partial<InternalUsageMetrics>;
}

export function buildUsagePeriodKey(userId: string, workspaceId?: string): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${userId}:${workspaceId || 'global'}:${year}-${month}`;
}
