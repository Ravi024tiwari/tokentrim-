import { describe, expect, it } from "vitest";
import { getModelById } from "@/lib/catalog";
import {
  analyzeWorkloadLine,
  analyzeWorkloads,
  evaluateCandidateModel,
} from "@/lib/engine";
import type { WorkloadLineInput } from "@/lib/schemas";

function makeWorkload(
  overrides: Partial<WorkloadLineInput> = {},
): WorkloadLineInput {
  return {
    id: "wl-1",
    name: "Test Workload",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    monthlyRequests: 10_000,
    avgInputTokens: 2_000,
    avgOutputTokens: 500,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 0,
    batchEligiblePct: 0,
    ...overrides,
  };
}

describe("deterministic cost engine", () => {
  it("calculates exact baseline monthly, annual, and long-context surcharge costs", () => {
    const standard = analyzeWorkloadLine(makeWorkload());
    // 10,000 * 2,000 = 20M input ($8/1M = $160); 10,000 * 500 = 5M output ($40/1M = $200)
    expect(standard.currentMonthlyCostUsd).toBe(360);
    expect(standard.currentAnnualCostUsd).toBe(4320);

    // Long context > 272,000 input tokens on GPT-6.3 Astra ($16/1M in, $60/1M out)
    const longCtx = analyzeWorkloadLine(
      makeWorkload({
        monthlyRequests: 100,
        avgInputTokens: 300_000,
        avgOutputTokens: 10_000,
      }),
    );
    // 30M * $16 + 1M * $60 = $480 + $60 = $540
    expect(longCtx.currentMonthlyCostUsd).toBe(540);
    expect(
      longCtx.notes.some((n) => n.includes("Long-context pricing applied")),
    ).toBe(true);
  });

  it("enforces qualityRequirement so must_stay_frontier never recommends basic/strong models", () => {
    const result = analyzeWorkloadLine(
      makeWorkload({
        taskType: "agentic_multistep",
        qualityRequirement: "must_stay_frontier",
      }),
    );

    const recommended = getModelById(result.recommendedModelId);
    expect(recommended).toBeDefined();
    expect(recommended!.taskQuality.agentic_multistep).toBe("frontier");

    for (const alt of result.topAlternatives) {
      expect(alt.taskQualityTier).toBe("frontier");
    }
  });

  it("does not double-count caching on replaced models or stack routing with full replacement", () => {
    const line = makeWorkload({
      provider: "openai",
      modelId: "gpt-6.3-astra",
      monthlyRequests: 200_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 300,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixPct: 80,
      batchEligiblePct: 50,
    });

    const result = analyzeWorkloadLine(line);
    const recommendedModel = getModelById(result.recommendedModelId)!;
    const expectedCandidateEval = evaluateCandidateModel(line, recommendedModel);

    // Caching savings must match the RECOMMENDED model's pricing, never GPT-6.3 Astra's $8/1M input
    expect(result.recommendedModelId).not.toBe("gpt-6.3-astra");
    expect(result.levers.promptCachingUsd).toBeCloseTo(
      expectedCandidateEval.cachingSavingsUsd,
      1,
    );
    // If caching had been mistakenly computed on GPT-6.3 Astra, savings would be > $4,000
    expect(result.levers.promptCachingUsd).toBeLessThan(200);

    // Direct lever sum must reconcile exactly with directMonthlySavingsUsd (no double counting)
    const leverSum =
      result.levers.modelDowngradeUsd +
      result.levers.promptCachingUsd +
      result.levers.batchProcessingUsd;
    expect(leverSum).toBeCloseTo(result.directMonthlySavingsUsd, 1);

    // Meterline 20% discount applies only to remaining directOptimizedMonthlyCostUsd
    expect(result.meterlineMonthlyCostUsd).toBeCloseTo(
      result.directOptimizedMonthlyCostUsd * 0.8,
      1,
    );
  });

  it("respects Groq non-stacking batch/caching rule vs Anthropic stacking and DeepSeek off-peak", () => {
    // Groq: 100% batch eligible means batch applies to 100% of traffic, so caching cannot stack
    const groqLine = makeWorkload({
      provider: "groq",
      modelId: "openai/gpt-oss-120b",
      monthlyRequests: 100_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 50,
      batchEligiblePct: 100,
    });
    const groqEval = evaluateCandidateModel(
      groqLine,
      getModelById("openai/gpt-oss-120b")!,
    );
    expect(groqEval.cachingSavingsUsd).toBe(0);
    expect(groqEval.batchSavingsUsd).toBeCloseTo(
      groqEval.unoptimizedMonthlyCostUsd * 0.5,
      2,
    );

    // Anthropic: Batch stacks on top of prompt caching
    const anthropicLine = makeWorkload({
      provider: "anthropic",
      modelId: "claude-sonnet-5-5",
      monthlyRequests: 100_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 500,
      repeatedPrefixPct: 50,
      batchEligiblePct: 100,
    });
    const anthropicEval = evaluateCandidateModel(
      anthropicLine,
      getModelById("claude-sonnet-5-5")!,
    );
    expect(anthropicEval.cachingSavingsUsd).toBeGreaterThan(0);
    expect(anthropicEval.batchSavingsUsd).toBeCloseTo(
      anthropicEval.postCacheMonthlyCostUsd * 0.5,
      2,
    );

    // DeepSeek: off-peak mechanism note surfaced when deepseek-flash wins
    const deepseekRes = analyzeWorkloadLine(
      makeWorkload({
        provider: "deepseek",
        modelId: "deepseek-flash",
        monthlyRequests: 1_000,
        avgInputTokens: 200_000,
        avgOutputTokens: 2_000,
        taskType: "code_generation",
        qualityRequirement: "good_enough",
        batchEligiblePct: 100,
      }),
    );
    expect(deepseekRes.recommendedModelId).toBe("deepseek-flash");
    expect(
      deepseekRes.notes.some((n) => n.includes("off-peak scheduling")),
    ).toBe(true);
  });

  it("excludes models whose context window cannot fit the workload", () => {
    const bigContext = analyzeWorkloadLine(
      makeWorkload({
        provider: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 1_000,
        avgInputTokens: 450_000,
        avgOutputTokens: 50_000,
        taskType: "rag_qa",
        qualityRequirement: "cheapest_that_works",
      }),
    );

    for (const alt of bigContext.topAlternatives) {
      const spec = getModelById(alt.modelId)!;
      expect(spec.contextWindowTokens).toBeGreaterThanOrEqual(500_000);
    }
    expect(
      bigContext.topAlternatives.some((a) => a.modelId === "openai/gpt-oss-20b"),
    ).toBe(false);
  });

  it("honestly flags low-savings (<$50/mo) and skips caching below 1,024 prefix tokens", () => {
    const smallOptimal = analyzeWorkloads([
      makeWorkload({
        provider: "anthropic",
        modelId: "claude-haiku-5-5",
        monthlyRequests: 20_000,
        avgInputTokens: 500,
        avgOutputTokens: 200,
        taskType: "classification_extraction",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 80, // 400 tokens < 1024 threshold
        batchEligiblePct: 0,
      }),
    ]);

    expect(smallOptimal.alreadyEfficientOrLowSavings).toBe(true);
    expect(smallOptimal.highSavingsMeterlineCta).toBe(false);
    expect(smallOptimal.levers.promptCachingUsd).toBe(0);
    expect(
      smallOptimal.workloads[0].notes.some((n) => n.includes("1024-token")),
    ).toBe(true);
  });

  it("aggregates multi-line workloads, provides top-3 options, and triggers >$1,000/mo CTA", () => {
    const report = analyzeWorkloads([
      makeWorkload({
        id: "support-bot",
        name: "Support Bot",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 40_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 60,
        batchEligiblePct: 0,
      }),
      makeWorkload({
        id: "ticket-tagger",
        name: "Nightly Ticket Tagger",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 200_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 150,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixPct: 40,
        batchEligiblePct: 100,
      }),
    ]);

    expect(report.workloads).toHaveLength(2);
    expect(report.workloads[0].topAlternatives.length).toBeLessThanOrEqual(3);
    expect(report.workloads[1].topAlternatives.length).toBeLessThanOrEqual(3);
    expect(report.highSavingsMeterlineCta).toBe(true);
    expect(report.alreadyEfficientOrLowSavings).toBe(false);
    expect(report.totalAnnualSavingsWithMeterlineUsd).toBeCloseTo(
      report.totalMonthlySavingsWithMeterlineUsd * 12,
      1,
    );
  });
});
