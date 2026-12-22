import { z } from "zod";
import { getModelById } from "@/lib/catalog";

export const providerIdSchema = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
]);

export const taskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
]);

export const qualityRequirementSchema = z.enum([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);

export const workloadLineSchema = z
  .object({
    id: z.string().min(1, "Workload ID is required").max(64),
    name: z
      .string()
      .trim()
      .min(1, "Workload name is required")
      .max(80, "Workload name must be 80 characters or fewer"),
    provider: providerIdSchema,
    modelId: z.string().min(1, "Model is required").max(100),
    monthlyRequests: z
      .number()
      .int("Monthly requests must be a whole number")
      .min(1, "Monthly requests must be at least 1")
      .max(1_000_000_000, "Monthly requests value is unrealistically high"),
    avgInputTokens: z
      .number()
      .int("Average input tokens must be a whole number")
      .min(1, "Average input tokens must be at least 1")
      .max(2_000_000, "Average input tokens cannot exceed 2,000,000"),
    avgOutputTokens: z
      .number()
      .int("Average output tokens must be a whole number")
      .min(0, "Average output tokens cannot be negative")
      .max(500_000, "Average output tokens cannot exceed 500,000"),
    taskType: taskTypeSchema,
    qualityRequirement: qualityRequirementSchema,
    repeatedPrefixPct: z
      .number()
      .min(0, "Repeated prefix percentage must be between 0 and 100")
      .max(100, "Repeated prefix percentage must be between 0 and 100"),
    batchEligiblePct: z
      .number()
      .min(0, "Batch-eligible percentage must be between 0 and 100")
      .max(100, "Batch-eligible percentage must be between 0 and 100"),
  })
  .superRefine((line, ctx) => {
    const model = getModelById(line.modelId);
    if (!model) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: `Unknown model "${line.modelId}" in catalog.`,
      });
      return;
    }

    if (model.provider !== line.provider) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: `Model "${model.name}" does not belong to provider "${line.provider}".`,
      });
    }

    const totalTokensPerRequest = line.avgInputTokens + line.avgOutputTokens;
    if (totalTokensPerRequest > model.contextWindowTokens) {
      ctx.addIssue({
        code: "custom",
        path: ["avgInputTokens"],
        message: `Combined input + output (${totalTokensPerRequest.toLocaleString("en-US")} tokens) exceeds ${model.name}'s ${model.contextWindowTokens.toLocaleString("en-US")}-token context window.`,
      });
    }
  });

export const analyzeWorkloadsSchema = z.object({
  workloads: z
    .array(workloadLineSchema)
    .min(1, "Add at least one workload to analyze")
    .max(20, "Maximum 20 workload lines per analysis"),
});

export type WorkloadLineInput = z.infer<typeof workloadLineSchema>;
export type AnalyzeWorkloadsInput = z.infer<typeof analyzeWorkloadsSchema>;
