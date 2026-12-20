import { describe, expect, it } from "vitest";
import { analyzeWorkloadsSchema, workloadLineSchema } from "@/lib/schemas";

describe("workload Zod validation schemas", () => {
  it("accepts a valid workload line matching provider, model, and context limits", () => {
    const parsed = workloadLineSchema.safeParse({
      id: "wl-1",
      name: "Support Assistant",
      provider: "anthropic",
      modelId: "claude-sonnet-5-5",
      monthlyRequests: 40_000,
      avgInputTokens: 2_500,
      avgOutputTokens: 400,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 60,
      batchEligiblePct: 0,
    });

    expect(parsed.success).toBe(true);
  });

  it("rejects mismatched provider/model combinations and out-of-range context tokens", () => {
    const mismatch = workloadLineSchema.safeParse({
      id: "wl-2",
      name: "Mismatch",
      provider: "openai",
      modelId: "claude-sonnet-5-5",
      monthlyRequests: 1_000,
      avgInputTokens: 500,
      avgOutputTokens: 100,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    });
    expect(mismatch.success).toBe(false);

    const overflow = analyzeWorkloadsSchema.safeParse({
      workloads: [
        {
          id: "wl-3",
          name: "Context Overflow",
          provider: "groq",
          modelId: "openai/gpt-oss-20b",
          monthlyRequests: 1_000,
          avgInputTokens: 130_000,
          avgOutputTokens: 5_000,
          taskType: "rag_qa",
          qualityRequirement: "cheapest_that_works",
          repeatedPrefixPct: 0,
          batchEligiblePct: 0,
        },
      ],
    });
    expect(overflow.success).toBe(false);
  });
});
