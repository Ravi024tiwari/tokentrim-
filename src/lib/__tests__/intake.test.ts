import { describe, expect, it } from "vitest";
import { parseAndNormalizeIntakeOutput } from "@/lib/schemas";
import {
  calculateActualCostMicroUsd,
  DAILY_LLM_BUDGET_MICRO_USD,
  estimateMaxReservationMicroUsd,
} from "@/lib/security/budget";

describe("LLM intake output validation", () => {
  it("accepts valid multi-workload structured JSON and preserves inferredFields", () => {
    const rawLlmJson = {
      workloads: [
        {
          name: "Customer Support Bot",
          provider: "openai",
          modelId: "gpt-6.2-sol",
          monthlyRequests: 40_000,
          avgInputTokens: 2_500,
          avgOutputTokens: 450,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 65,
          batchEligiblePct: 0,
          inferredFields: [
            "modelId",
            "avgInputTokens",
            "avgOutputTokens",
            "qualityRequirement",
            "repeatedPrefixPct",
            "batchEligiblePct",
          ],
          assumptionsNote:
            "Mapped GPT-4-class to GPT-6.2 Sol and estimated chat token lengths.",
        },
        {
          name: "Nightly Ticket Tagger",
          provider: "openai",
          modelId: "gpt-6.2-sol",
          monthlyRequests: 200_000,
          avgInputTokens: 600,
          avgOutputTokens: 80,
          taskType: "classification_extraction",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixPct: 20,
          batchEligiblePct: 100,
          inferredFields: [
            "provider",
            "modelId",
            "avgInputTokens",
            "avgOutputTokens",
            "qualityRequirement",
            "repeatedPrefixPct",
          ],
        },
      ],
    };

    const result = parseAndNormalizeIntakeOutput(rawLlmJson);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.workloads).toHaveLength(2);
      expect(result.workloads[0].id).toBe("intake-1");
      expect(result.workloads[0].inferredFields).toContain("modelId");
      expect(result.workloads[1].batchEligiblePct).toBe(100);
    }
  });

  it("rejects hallucinated model IDs, malformed payloads, and empty workload arrays", () => {
    const hallucinatedModel = parseAndNormalizeIntakeOutput({
      workloads: [
        {
          name: "Support Bot",
          provider: "openai",
          modelId: "gpt-99-ultra-fake",
          monthlyRequests: 10_000,
          avgInputTokens: 1_000,
          avgOutputTokens: 200,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 0,
          batchEligiblePct: 0,
          inferredFields: [],
        },
      ],
    });
    expect(hallucinatedModel.ok).toBe(false);

    const malformed = parseAndNormalizeIntakeOutput("not-json-object");
    expect(malformed.ok).toBe(false);

    const empty = parseAndNormalizeIntakeOutput({ workloads: [] });
    expect(empty.ok).toBe(false);
  });

  it("rejects LLM output that violates provider-model pairing or context limits", () => {
    const mismatched = parseAndNormalizeIntakeOutput({
      workloads: [
        {
          name: "Mismatched Bot",
          provider: "anthropic",
          modelId: "gpt-6.3-astra",
          monthlyRequests: 5_000,
          avgInputTokens: 1_000,
          avgOutputTokens: 200,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 0,
          batchEligiblePct: 0,
          inferredFields: [],
        },
      ],
    });
    expect(mismatched.ok).toBe(false);

    const contextOverflow = parseAndNormalizeIntakeOutput({
      workloads: [
        {
          name: "Huge Prompt",
          provider: "groq",
          modelId: "openai/gpt-oss-20b",
          monthlyRequests: 1_000,
          avgInputTokens: 130_000,
          avgOutputTokens: 5_000,
          taskType: "rag_qa",
          qualityRequirement: "good_enough",
          repeatedPrefixPct: 0,
          batchEligiblePct: 0,
          inferredFields: [],
        },
      ],
    });
    expect(contextOverflow.ok).toBe(false);
  });

  it("computes bounded micro-USD reservation strictly under the $5/day cap", () => {
    const reserve = estimateMaxReservationMicroUsd();
    const actual = calculateActualCostMicroUsd(1_200, 400);

    expect(DAILY_LLM_BUDGET_MICRO_USD).toBe(5_000_000);
    expect(reserve).toBeGreaterThan(actual);
    expect(reserve).toBeLessThan(10_000); // < $0.01 per call worst-case
  });
});
