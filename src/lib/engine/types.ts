import type {
  ModelSpec,
  ProviderId,
  QualityRequirement,
  TaskQualityTier,
  TaskType,
} from "@/lib/catalog";

export interface ModelAlternative {
  modelId: string;
  modelName: string;
  provider: ProviderId;
  providerName: string;
  tier: ModelSpec["tier"];
  taskQualityTier: TaskQualityTier;
  unoptimizedMonthlyCostUsd: number;
  optimizedMonthlyCostUsd: number;
  monthlySavingsUsd: number;
  savingsPct: number;
  isCurrentModel: boolean;
  isRecommended: boolean;
  tradeOff: string;
  reason: string;
  pricingUrl: string;
  evidenceUrl: string;
}

export interface RoutingAlternative {
  targetModelId: string;
  targetModelName: string;
  targetProvider: ProviderId;
  easyTrafficShare: number;
  hardTrafficShare: number;
  monthlyCostUsd: number;
  monthlySavingsVsCurrentUsd: number;
  rationale: string;
}

export interface LeverBreakdownUsd {
  modelDowngradeUsd: number;
  promptCachingUsd: number;
  batchProcessingUsd: number;
  meterlineCommittedUsd: number;
}

export interface WorkloadAnalysisResult {
  workloadId: string;
  workloadName: string;
  currentProvider: ProviderId;
  currentModelId: string;
  currentModelName: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  repeatedPrefixPct: number;
  batchEligiblePct: number;
  currentMonthlyCostUsd: number;
  currentAnnualCostUsd: number;
  recommendedModelId: string;
  recommendedModelName: string;
  recommendedProvider: ProviderId;
  recommendedChangedModel: boolean;
  recommendationReason: string;
  directOptimizedMonthlyCostUsd: number;
  directMonthlySavingsUsd: number;
  directSavingsPct: number;
  meterlineMonthlyCostUsd: number;
  meterlineAdditionalSavingsUsd: number;
  totalMonthlySavingsWithMeterlineUsd: number;
  totalAnnualSavingsWithMeterlineUsd: number;
  totalSavingsPctWithMeterline: number;
  levers: LeverBreakdownUsd;
  routingAlternative: RoutingAlternative | null;
  topAlternatives: ModelAlternative[];
  assumptionsUsed: string[];
  notes: string[];
}

export interface AggregateOptimizationReport {
  workloads: WorkloadAnalysisResult[];
  currentMonthlyCostUsd: number;
  currentAnnualCostUsd: number;
  directOptimizedMonthlyCostUsd: number;
  directMonthlySavingsUsd: number;
  directSavingsPct: number;
  optimizedMonthlyCostWithMeterlineUsd: number;
  meterlineAdditionalMonthlySavingsUsd: number;
  totalMonthlySavingsWithMeterlineUsd: number;
  totalAnnualSavingsWithMeterlineUsd: number;
  totalSavingsPctWithMeterline: number;
  levers: LeverBreakdownUsd;
  routingAlternativeMonthlySavingsUsd: number;
  highSavingsMeterlineCta: boolean;
  alreadyEfficientOrLowSavings: boolean;
  generatedAt: string;
  engineAssumptions: string[];
}
