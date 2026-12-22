import {
  MODEL_CATALOG,
  PROVIDERS,
  getModelById,
  type ModelSpec,
  type QualityRequirement,
  type TaskQualityTier,
  type TaskType,
} from "@/lib/catalog";
import type { WorkloadLineInput } from "@/lib/schemas";
import {
  CACHE_HIT_EFFICIENCY,
  HIGH_SAVINGS_CTA_THRESHOLD_USD,
  LOW_SAVINGS_THRESHOLD_USD,
  METERLINE_COMMITTED_DISCOUNT_RATE,
  MIN_CACHEABLE_PREFIX_TOKENS,
  ROUTING_EASY_SHARE_BY_TASK,
} from "./assumptions";
import type {
  AggregateOptimizationReport,
  ModelAlternative,
  RoutingAlternative,
  WorkloadAnalysisResult,
} from "./types";

interface EffectiveRates {
  inputPer1M: number;
  outputPer1M: number;
  cacheWritePer1M: number | null;
  cacheReadPer1M: number | null;
  longContextApplied: boolean;
}

interface CandidateEvaluation {
  model: ModelSpec;
  unoptimizedMonthlyCostUsd: number;
  postCacheMonthlyCostUsd: number;
  postBatchMonthlyCostUsd: number;
  cachingSavingsUsd: number;
  batchSavingsUsd: number;
  longContextApplied: boolean;
  cachingApplied: boolean;
  cachingSkippedReason: string | null;
}

const QUALITY_RANK: Record<TaskQualityTier, number> = {
  frontier: 3,
  strong: 2,
  basic: 1,
};

export function roundUsd(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getEffectiveRates(
  model: ModelSpec,
  avgInputTokens: number,
): EffectiveRates {
  const longContextApplied =
    model.longContextThresholdTokens !== undefined &&
    avgInputTokens > model.longContextThresholdTokens &&
    model.longContextInputPricePer1M !== undefined &&
    model.longContextOutputPricePer1M !== undefined;

  const inputPer1M = longContextApplied
    ? model.longContextInputPricePer1M!
    : model.inputPricePer1M;
  const outputPer1M = longContextApplied
    ? model.longContextOutputPricePer1M!
    : model.outputPricePer1M;

  if (!model.caching.supported) {
    return {
      inputPer1M,
      outputPer1M,
      cacheWritePer1M: null,
      cacheReadPer1M: null,
      longContextApplied,
    };
  }

  // Long-context surcharge scales cache rates proportionally with input pricing.
  const scale = longContextApplied ? inputPer1M / model.inputPricePer1M : 1;

  return {
    inputPer1M,
    outputPer1M,
    cacheWritePer1M:
      model.caching.writePricePer1M !== null
        ? model.caching.writePricePer1M * scale
        : null,
    cacheReadPer1M:
      model.caching.readPricePer1M !== null
        ? model.caching.readPricePer1M * scale
        : null,
    longContextApplied,
  };
}

export function isModelEligibleForQuality(
  model: ModelSpec,
  taskType: TaskType,
  requirement: QualityRequirement,
): boolean {
  const tier = model.taskQuality[taskType];
  if (requirement === "must_stay_frontier") {
    return tier === "frontier";
  }
  if (requirement === "good_enough") {
    return tier === "frontier" || tier === "strong";
  }
  return true;
}

function isModelEligible(
  model: ModelSpec,
  line: WorkloadLineInput,
): boolean {
  const totalTokens = line.avgInputTokens + line.avgOutputTokens;
  if (totalTokens > model.contextWindowTokens) {
    return false;
  }
  return isModelEligibleForQuality(model, line.taskType, line.qualityRequirement);
}

/**
 * Evaluates a single candidate model on a workload line using a strict
 * non-double-counting order:
 * 1) Base unoptimized cost on candidate pricing
 * 2) Prompt caching on candidate pricing (never on old model pricing)
 * 3) Batch / off-peak discount respecting provider stacking rules
 */
export function evaluateCandidateModel(
  line: WorkloadLineInput,
  model: ModelSpec,
): CandidateEvaluation {
  const rates = getEffectiveRates(model, line.avgInputTokens);
  const inputM = (line.monthlyRequests * line.avgInputTokens) / 1_000_000;
  const outputM = (line.monthlyRequests * line.avgOutputTokens) / 1_000_000;

  const baseInputCost = inputM * rates.inputPer1M;
  const baseOutputCost = outputM * rates.outputPer1M;
  const unoptimizedMonthlyCostUsd = baseInputCost + baseOutputCost;

  // Step 2: Prompt caching on THIS candidate model
  const repeatedPrefixShare = line.repeatedPrefixPct / 100;
  const repeatedTokensPerReq = line.avgInputTokens * repeatedPrefixShare;

  let effectivePostCacheCost = unoptimizedMonthlyCostUsd;
  let cachingApplied = false;
  let cachingSkippedReason: string | null = null;

  if (repeatedPrefixShare > 0) {
    if (!model.caching.supported || rates.cacheReadPer1M === null || rates.cacheWritePer1M === null) {
      cachingSkippedReason = `${model.name} does not offer prompt caching discounts.`;
    } else if (repeatedTokensPerReq < MIN_CACHEABLE_PREFIX_TOKENS) {
      cachingSkippedReason = `Repeated prefix (~${Math.round(repeatedTokensPerReq)} tokens) is below the ${MIN_CACHEABLE_PREFIX_TOKENS}-token minimum threshold for provider prompt caching.`;
    } else {
      const cachedShareInputM = inputM * repeatedPrefixShare;
      const uncachedShareInputM = inputM * (1 - repeatedPrefixShare);

      const cacheHitCost =
        cachedShareInputM * CACHE_HIT_EFFICIENCY * rates.cacheReadPer1M;
      const cacheWriteCost =
        cachedShareInputM * (1 - CACHE_HIT_EFFICIENCY) * rates.cacheWritePer1M;
      const nonCachedInputCost = uncachedShareInputM * rates.inputPer1M;

      const candidatePostCache =
        cacheHitCost + cacheWriteCost + nonCachedInputCost + baseOutputCost;

      if (candidatePostCache < unoptimizedMonthlyCostUsd) {
        effectivePostCacheCost = candidatePostCache;
        cachingApplied = true;
      }
    }
  }

  // Step 3: Batch / off-peak processing respecting provider stacking rules
  const batchShare = line.batchEligiblePct / 100;
  const syncShare = 1 - batchShare;

  let postBatchMonthlyCostUsd = effectivePostCacheCost;
  let cachingSavingsUsd = unoptimizedMonthlyCostUsd - effectivePostCacheCost;
  let batchSavingsUsd = 0;

  if (batchShare > 0 && model.batch.supported && model.batch.discountRate > 0) {
    const discountFactor = 1 - model.batch.discountRate;

    if (model.batch.stacksWithCaching) {
      const syncCost = effectivePostCacheCost * syncShare;
      const batchCost = effectivePostCacheCost * batchShare * discountFactor;
      postBatchMonthlyCostUsd = syncCost + batchCost;
      batchSavingsUsd = effectivePostCacheCost - postBatchMonthlyCostUsd;
    } else {
      // Non-stacking providers (e.g. Groq): batch traffic gets flat batch discount
      // off standard list price; only sync traffic gets prompt caching.
      const syncCost = effectivePostCacheCost * syncShare;
      const batchCost = unoptimizedMonthlyCostUsd * batchShare * discountFactor;
      postBatchMonthlyCostUsd = syncCost + batchCost;
      cachingSavingsUsd =
        (unoptimizedMonthlyCostUsd - effectivePostCacheCost) * syncShare;
      batchSavingsUsd =
        (unoptimizedMonthlyCostUsd - unoptimizedMonthlyCostUsd * discountFactor) *
        batchShare;
    }
  }

  return {
    model,
    unoptimizedMonthlyCostUsd,
    postCacheMonthlyCostUsd: effectivePostCacheCost,
    postBatchMonthlyCostUsd,
    cachingSavingsUsd,
    batchSavingsUsd,
    longContextApplied: rates.longContextApplied,
    cachingApplied,
    cachingSkippedReason,
  };
}

function buildTradeOffNote(
  candidate: ModelSpec,
  currentModel: ModelSpec,
  taskType: TaskType,
): string {
  const parts: string[] = [];
  const candidateTier = candidate.taskQuality[taskType];
  const currentTier = currentModel.taskQuality[taskType];

  if (candidate.id === currentModel.id) {
    parts.push("Zero migration effort; keeps current model behavior");
  } else {
    if (candidate.provider !== currentModel.provider) {
      parts.push(`Requires migrating from ${PROVIDERS[currentModel.provider].name} to ${PROVIDERS[candidate.provider].name}`);
    } else {
      parts.push("Same-provider switch (minimal SDK change)");
    }

    if (QUALITY_RANK[candidateTier] < QUALITY_RANK[currentTier]) {
      parts.push(`Steps quality tier from ${currentTier} to ${candidateTier} for ${taskType.replace("_", " ")}`);
    } else {
      parts.push(`Maintains ${candidateTier}-tier quality for ${taskType.replace("_", " ")}`);
    }
  }

  if (candidate.contextWindowTokens < currentModel.contextWindowTokens) {
    parts.push(
      `Smaller ${Math.round(candidate.contextWindowTokens / 1000)}K context window`,
    );
  }
  if (!candidate.batch.stacksWithCaching && candidate.caching.supported && candidate.batch.supported) {
    parts.push("Batch and caching discounts do not stack on this provider");
  }
  if (candidate.id === "gemini-3.8-flash") {
    parts.push("Introductory pricing active through 2026-12-31 ($1.50/$7.50 standard from 2027-01-01)");
  }

  return parts.join("; ") + ".";
}

function buildRecommendationReason(
  recommended: CandidateEvaluation,
  currentModel: ModelSpec,
  line: WorkloadLineInput,
  downgradeSavingsUsd: number,
): string {
  const tier = recommended.model.taskQuality[line.taskType];
  const parts: string[] = [];

  if (recommended.model.id === currentModel.id) {
    if (recommended.cachingApplied || recommended.batchSavingsUsd > 0) {
      parts.push(
        `Keep ${currentModel.name} (${tier} tier) and capture direct savings via ${[
          recommended.cachingApplied ? "prompt caching" : null,
          recommended.batchSavingsUsd > 0 ? "batch/off-peak processing" : null,
        ]
          .filter(Boolean)
          .join(" and ")}.`,
      );
    } else {
      parts.push(
        `${currentModel.name} is already the lowest-cost eligible ${tier}-tier option for your constraints.`,
      );
    }
  } else {
    parts.push(
      `Switch to ${recommended.model.name} (${PROVIDERS[recommended.model.provider].name}, ${tier} tier for ${line.taskType.replace("_", " ")}) to save $${roundUsd(downgradeSavingsUsd).toLocaleString("en-US")}/mo on base token rates${
        recommended.cachingApplied || recommended.batchSavingsUsd > 0
          ? ", plus provider caching/batch discounts on the new model"
          : ""
      }.`,
    );
  }

  return parts.join(" ");
}

function evaluateRoutingScenario(
  line: WorkloadLineInput,
  currentEval: CandidateEvaluation,
  eligibleEvaluations: CandidateEvaluation[],
): RoutingAlternative | null {
  const routingConfig = ROUTING_EASY_SHARE_BY_TASK[line.taskType];
  const easyShare = routingConfig.share;
  const hardShare = 1 - easyShare;

  // Pick the cheapest eligible model to handle easy requests.
  const cheapestEligible = eligibleEvaluations[0];
  if (!cheapestEligible || cheapestEligible.model.id === currentEval.model.id) {
    return null;
  }

  // Hybrid routing keeps hardShare on the current model (with its own caching/batch)
  // and routes easyShare to the cheapest eligible model (with its caching/batch).
  const routedMonthlyCost =
    currentEval.postBatchMonthlyCostUsd * hardShare +
    cheapestEligible.postBatchMonthlyCostUsd * easyShare;

  const savingsVsCurrent =
    currentEval.unoptimizedMonthlyCostUsd - routedMonthlyCost;

  if (savingsVsCurrent <= 0) {
    return null;
  }

  return {
    targetModelId: cheapestEligible.model.id,
    targetModelName: cheapestEligible.model.name,
    targetProvider: cheapestEligible.model.provider,
    easyTrafficShare: easyShare,
    hardTrafficShare: hardShare,
    monthlyCostUsd: roundUsd(routedMonthlyCost),
    monthlySavingsVsCurrentUsd: roundUsd(savingsVsCurrent),
    rationale: routingConfig.rationale,
  };
}

export function analyzeWorkloadLine(
  line: WorkloadLineInput,
): WorkloadAnalysisResult {
  const currentModel = getModelById(line.modelId);
  if (!currentModel) {
    throw new Error(`Model "${line.modelId}" not found in catalog.`);
  }

  const currentEval = evaluateCandidateModel(line, currentModel);
  const currentMonthlyCostUsd = currentEval.unoptimizedMonthlyCostUsd;

  const eligibleModels = MODEL_CATALOG.filter((m) => isModelEligible(m, line));
  // Ensure current model is evaluated even if user picked a model below a hypothetical constraint
  const candidatesPool = eligibleModels.some((m) => m.id === currentModel.id)
    ? eligibleModels
    : [...eligibleModels, currentModel];

  const evaluations = candidatesPool
    .map((m) => evaluateCandidateModel(line, m))
    .sort((a, b) => {
      const costDiff = a.postBatchMonthlyCostUsd - b.postBatchMonthlyCostUsd;
      if (Math.abs(costDiff) > 0.0001) return costDiff;
      const tierDiff =
        QUALITY_RANK[b.model.taskQuality[line.taskType]] -
        QUALITY_RANK[a.model.taskQuality[line.taskType]];
      if (tierDiff !== 0) return tierDiff;
      // Prefer keeping current model on exact cost/quality tie to avoid churn
      if (a.model.id === currentModel.id) return -1;
      if (b.model.id === currentModel.id) return 1;
      return 0;
    });

  // Choose cheapest eligible model that does not increase cost above keeping current model with levers
  const bestCandidate =
    evaluations[0].postBatchMonthlyCostUsd < currentEval.postBatchMonthlyCostUsd
      ? evaluations[0]
      : currentEval;

  const recommendedChangedModel = bestCandidate.model.id !== currentModel.id;
  const downgradeSavingsRaw = recommendedChangedModel
    ? Math.max(0, currentMonthlyCostUsd - bestCandidate.unoptimizedMonthlyCostUsd)
    : 0;

  const directOptimizedRaw = Math.min(
    currentMonthlyCostUsd,
    bestCandidate.postBatchMonthlyCostUsd,
  );
  const directMonthlySavingsRaw = Math.max(
    0,
    currentMonthlyCostUsd - directOptimizedRaw,
  );

  // Reconcile lever components cleanly so downgrade + caching + batch sum exactly to directMonthlySavings
  const baseCostIncreased =
    recommendedChangedModel &&
    bestCandidate.unoptimizedMonthlyCostUsd > currentMonthlyCostUsd;
  const batchSavingsRaw = baseCostIncreased
    ? Math.min(bestCandidate.batchSavingsUsd, directMonthlySavingsRaw)
    : bestCandidate.batchSavingsUsd;
  const cachingSavingsRaw = baseCostIncreased
    ? Math.max(0, directMonthlySavingsRaw - batchSavingsRaw)
    : bestCandidate.cachingSavingsUsd;

  const meterlineMonthlyCostRaw =
    directOptimizedRaw * (1 - METERLINE_COMMITTED_DISCOUNT_RATE);
  const meterlineAdditionalSavingsRaw =
    directOptimizedRaw - meterlineMonthlyCostRaw;
  const totalMonthlySavingsWithMeterlineRaw =
    currentMonthlyCostUsd - meterlineMonthlyCostRaw;

  const top3Evals = evaluations.slice(0, 3);
  const topAlternatives: ModelAlternative[] = top3Evals.map((ev) => {
    const savings = currentMonthlyCostUsd - ev.postBatchMonthlyCostUsd;
    const savingsPct =
      currentMonthlyCostUsd > 0 ? (savings / currentMonthlyCostUsd) * 100 : 0;
    return {
      modelId: ev.model.id,
      modelName: ev.model.name,
      provider: ev.model.provider,
      providerName: PROVIDERS[ev.model.provider].name,
      tier: ev.model.tier,
      taskQualityTier: ev.model.taskQuality[line.taskType],
      unoptimizedMonthlyCostUsd: roundUsd(ev.unoptimizedMonthlyCostUsd),
      optimizedMonthlyCostUsd: roundUsd(ev.postBatchMonthlyCostUsd),
      monthlySavingsUsd: roundUsd(savings),
      savingsPct: roundUsd(savingsPct),
      isCurrentModel: ev.model.id === currentModel.id,
      isRecommended: ev.model.id === bestCandidate.model.id,
      tradeOff: buildTradeOffNote(ev.model, currentModel, line.taskType),
      reason: ev.model.benchmarkSummary,
      pricingUrl: ev.model.pricingUrl,
      evidenceUrl: ev.model.evidenceUrl,
    };
  });

  const routingAlternative = evaluateRoutingScenario(
    line,
    currentEval,
    evaluations.filter((ev) => isModelEligible(ev.model, line)),
  );

  const notes: string[] = [];
  if (currentEval.longContextApplied) {
    notes.push(
      `Long-context pricing applied on ${currentModel.name} (avg input > ${currentModel.longContextThresholdTokens?.toLocaleString("en-US")} tokens).`,
    );
  }
  if (bestCandidate.cachingSkippedReason) {
    notes.push(bestCandidate.cachingSkippedReason);
  }
  if (line.batchEligiblePct > 0 && !bestCandidate.model.batch.supported) {
    notes.push(
      `${bestCandidate.model.name} does not expose a separate batch/off-peak discount.`,
    );
  }
  if (
    line.batchEligiblePct > 0 &&
    bestCandidate.model.batch.mechanism === "off_peak_window"
  ) {
    notes.push(
      `${bestCandidate.model.name} achieves 50% async savings via UTC off-peak scheduling rather than a separate Batch API.`,
    );
  }

  const recommendationReason = buildRecommendationReason(
    bestCandidate,
    currentModel,
    line,
    downgradeSavingsRaw,
  );

  const roundedCurrent = roundUsd(currentMonthlyCostUsd);
  const roundedDirectOpt = roundUsd(directOptimizedRaw);
  const roundedMeterlineOpt = roundUsd(meterlineMonthlyCostRaw);

  return {
    workloadId: line.id,
    workloadName: line.name,
    currentProvider: line.provider,
    currentModelId: currentModel.id,
    currentModelName: currentModel.name,
    taskType: line.taskType,
    qualityRequirement: line.qualityRequirement,
    monthlyRequests: line.monthlyRequests,
    avgInputTokens: line.avgInputTokens,
    avgOutputTokens: line.avgOutputTokens,
    repeatedPrefixPct: line.repeatedPrefixPct,
    batchEligiblePct: line.batchEligiblePct,
    currentMonthlyCostUsd: roundedCurrent,
    currentAnnualCostUsd: roundUsd(currentMonthlyCostUsd * 12),
    recommendedModelId: bestCandidate.model.id,
    recommendedModelName: bestCandidate.model.name,
    recommendedProvider: bestCandidate.model.provider,
    recommendedChangedModel,
    recommendationReason,
    directOptimizedMonthlyCostUsd: roundedDirectOpt,
    directMonthlySavingsUsd: roundUsd(directMonthlySavingsRaw),
    directSavingsPct:
      roundedCurrent > 0
        ? roundUsd((directMonthlySavingsRaw / currentMonthlyCostUsd) * 100)
        : 0,
    meterlineMonthlyCostUsd: roundedMeterlineOpt,
    meterlineAdditionalSavingsUsd: roundUsd(meterlineAdditionalSavingsRaw),
    totalMonthlySavingsWithMeterlineUsd: roundUsd(
      totalMonthlySavingsWithMeterlineRaw,
    ),
    totalAnnualSavingsWithMeterlineUsd: roundUsd(
      totalMonthlySavingsWithMeterlineRaw * 12,
    ),
    totalSavingsPctWithMeterline:
      roundedCurrent > 0
        ? roundUsd(
            (totalMonthlySavingsWithMeterlineRaw / currentMonthlyCostUsd) * 100,
          )
        : 0,
    levers: {
      modelDowngradeUsd: roundUsd(downgradeSavingsRaw),
      promptCachingUsd: roundUsd(cachingSavingsRaw),
      batchProcessingUsd: roundUsd(batchSavingsRaw),
      meterlineCommittedUsd: roundUsd(meterlineAdditionalSavingsRaw),
    },
    routingAlternative,
    topAlternatives,
    assumptionsUsed: [
      `Levers applied sequentially without double-counting: (1) Model replacement -> (2) Prompt caching on recommended model (${Math.round(CACHE_HIT_EFFICIENCY * 100)}% hit efficiency, min ${MIN_CACHEABLE_PREFIX_TOKENS} cached prefix tokens) -> (3) Batch/off-peak discount -> (4) Meterline 20% committed capacity discount.`,
      "Hybrid routing is reported separately as an alternative to full model replacement and is never stacked on top of downgrade savings.",
    ],
    notes,
  };
}

export function analyzeWorkloads(
  workloads: WorkloadLineInput[],
): AggregateOptimizationReport {
  const results = workloads.map(analyzeWorkloadLine);

  const currentMonthlyCostUsd = roundUsd(
    results.reduce((acc, item) => acc + item.currentMonthlyCostUsd, 0),
  );
  const directOptimizedMonthlyCostUsd = roundUsd(
    results.reduce((acc, item) => acc + item.directOptimizedMonthlyCostUsd, 0),
  );
  const directMonthlySavingsUsd = roundUsd(
    Math.max(0, currentMonthlyCostUsd - directOptimizedMonthlyCostUsd),
  );

  const optimizedMonthlyCostWithMeterlineUsd = roundUsd(
    results.reduce((acc, item) => acc + item.meterlineMonthlyCostUsd, 0),
  );
  const meterlineAdditionalMonthlySavingsUsd = roundUsd(
    Math.max(
      0,
      directOptimizedMonthlyCostUsd - optimizedMonthlyCostWithMeterlineUsd,
    ),
  );
  const totalMonthlySavingsWithMeterlineUsd = roundUsd(
    Math.max(0, currentMonthlyCostUsd - optimizedMonthlyCostWithMeterlineUsd),
  );

  const levers = {
    modelDowngradeUsd: roundUsd(
      results.reduce((acc, item) => acc + item.levers.modelDowngradeUsd, 0),
    ),
    promptCachingUsd: roundUsd(
      results.reduce((acc, item) => acc + item.levers.promptCachingUsd, 0),
    ),
    batchProcessingUsd: roundUsd(
      results.reduce((acc, item) => acc + item.levers.batchProcessingUsd, 0),
    ),
    meterlineCommittedUsd: meterlineAdditionalMonthlySavingsUsd,
  };

  const routingAlternativeMonthlySavingsUsd = roundUsd(
    results.reduce(
      (acc, item) =>
        acc + (item.routingAlternative?.monthlySavingsVsCurrentUsd ?? 0),
      0,
    ),
  );

  const highSavingsMeterlineCta =
    totalMonthlySavingsWithMeterlineUsd > HIGH_SAVINGS_CTA_THRESHOLD_USD;
  const alreadyEfficientOrLowSavings =
    totalMonthlySavingsWithMeterlineUsd < LOW_SAVINGS_THRESHOLD_USD;

  return {
    workloads: results,
    currentMonthlyCostUsd,
    currentAnnualCostUsd: roundUsd(currentMonthlyCostUsd * 12),
    directOptimizedMonthlyCostUsd,
    directMonthlySavingsUsd,
    directSavingsPct:
      currentMonthlyCostUsd > 0
        ? roundUsd((directMonthlySavingsUsd / currentMonthlyCostUsd) * 100)
        : 0,
    optimizedMonthlyCostWithMeterlineUsd,
    meterlineAdditionalMonthlySavingsUsd,
    totalMonthlySavingsWithMeterlineUsd,
    totalAnnualSavingsWithMeterlineUsd: roundUsd(
      totalMonthlySavingsWithMeterlineUsd * 12,
    ),
    totalSavingsPctWithMeterline:
      currentMonthlyCostUsd > 0
        ? roundUsd(
            (totalMonthlySavingsWithMeterlineUsd / currentMonthlyCostUsd) * 100,
          )
        : 0,
    levers,
    routingAlternativeMonthlySavingsUsd,
    highSavingsMeterlineCta,
    alreadyEfficientOrLowSavings,
    generatedAt: new Date().toISOString(),
    engineAssumptions: [
      "Direct API levers (Model Downgrade, Prompt Caching, Batch/Off-Peak) are computed from official provider pricing pages verified on 2026-12-19.",
      "Prompt caching applies to the recommended model's pricing (never the replaced model) at 90% cache hit efficiency and 10% write/refresh overhead for repeated prefixes >= 1,024 tokens.",
      "Groq Batch API and prompt caching do not stack per Groq documentation; DeepSeek async savings reflect its 50% UTC off-peak discount.",
      "Hybrid routing savings represent keeping the current model for complex queries while routing easy queries to a smaller eligible model; it is shown as a mutually exclusive alternative to full replacement.",
      "Meterline Committed Capacity savings assume an estimated flat 20% discount off post-optimization API spend and are reported separately from direct API levers.",
    ],
  };
}
