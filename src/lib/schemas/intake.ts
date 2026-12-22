import { z } from "zod";
import { MODEL_CATALOG } from "@/lib/catalog";
import {
  providerIdSchema,
  qualityRequirementSchema,
  taskTypeSchema,
  workloadLineSchema,
  type WorkloadLineInput,
} from "./workload";

export const MAX_INTAKE_DESCRIPTION_CHARS = 2_000;

export const intakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please describe your workload in at least 10 characters.")
    .max(
      MAX_INTAKE_DESCRIPTION_CHARS,
      `Description must be ${MAX_INTAKE_DESCRIPTION_CHARS} characters or fewer.`,
    ),
});

export const inferredFieldNameSchema = z.enum([
  "provider",
  "modelId",
  "monthlyRequests",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixPct",
  "batchEligiblePct",
]);

export type InferredFieldName = z.infer<typeof inferredFieldNameSchema>;

export const llmExtractedWorkloadSchema = z.object({
  name: z.string().trim().min(1).max(80),
  provider: providerIdSchema,
  modelId: z.string().trim().min(1).max(100),
  monthlyRequests: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().int().min(0).max(500_000),
  taskType: taskTypeSchema,
  qualityRequirement: qualityRequirementSchema,
  repeatedPrefixPct: z.number().min(0).max(100),
  batchEligiblePct: z.number().min(0).max(100),
  inferredFields: z.array(inferredFieldNameSchema),
  assumptionsNote: z.string().trim().max(240).optional(),
});

export const llmIntakeOutputSchema = z.object({
  workloads: z.array(llmExtractedWorkloadSchema).min(1).max(10),
});

/**
 * Simplified wire schema sent to Gemini's constrained JSON decoder.
 * Omits numeric/string min/max bounds so the provider's grammar compiler stays
 * well within serving state limits; strict bounds are enforced afterward by
 * `parseAndNormalizeIntakeOutput`.
 */
export const llmWireIntakeOutputSchema = z.object({
  workloads: z.array(
    z.object({
      name: z.string(),
      provider: providerIdSchema,
      modelId: z.string(),
      monthlyRequests: z.number(),
      avgInputTokens: z.number(),
      avgOutputTokens: z.number(),
      taskType: taskTypeSchema,
      qualityRequirement: qualityRequirementSchema,
      repeatedPrefixPct: z.number(),
      batchEligiblePct: z.number(),
      inferredFields: z.array(inferredFieldNameSchema),
      assumptionsNote: z.string().optional(),
    }),
  ),
});

export type LlmExtractedWorkload = z.infer<typeof llmExtractedWorkloadSchema>;
export type LlmIntakeOutput = z.infer<typeof llmIntakeOutputSchema>;

export interface NormalizedIntakeWorkload extends WorkloadLineInput {
  inferredFields: InferredFieldName[];
  assumptionsNote?: string;
}

export type IntakeNormalizationResult =
  | {
      ok: true;
      workloads: NormalizedIntakeWorkload[];
    }
  | {
      ok: false;
      error: string;
    };

/**
 * Validates raw LLM JSON output against both the intake schema and the
 * deterministic workload schema (including catalog membership and context bounds).
 */
export function parseAndNormalizeIntakeOutput(
  raw: unknown,
): IntakeNormalizationResult {
  const parsed = llmIntakeOutputSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: `LLM output failed intake schema validation: ${parsed.error.issues[0]?.message ?? "invalid structure"}`,
    };
  }

  const validModelIds = new Set(MODEL_CATALOG.map((m) => m.id));
  const normalized: NormalizedIntakeWorkload[] = [];

  for (let i = 0; i < parsed.data.workloads.length; i += 1) {
    const item = parsed.data.workloads[i];
    if (!validModelIds.has(item.modelId)) {
      return {
        ok: false,
        error: `LLM returned unsupported modelId "${item.modelId}".`,
      };
    }

    const candidate: WorkloadLineInput = {
      id: `intake-${i + 1}`,
      name: item.name,
      provider: item.provider,
      modelId: item.modelId,
      monthlyRequests: item.monthlyRequests,
      avgInputTokens: item.avgInputTokens,
      avgOutputTokens: item.avgOutputTokens,
      taskType: item.taskType,
      qualityRequirement: item.qualityRequirement,
      repeatedPrefixPct: Math.round(item.repeatedPrefixPct),
      batchEligiblePct: Math.round(item.batchEligiblePct),
    };

    const strictCheck = workloadLineSchema.safeParse(candidate);
    if (!strictCheck.success) {
      return {
        ok: false,
        error: `Extracted workload "${item.name}" failed strict validation: ${strictCheck.error.issues[0]?.message ?? "invalid fields"}`,
      };
    }

    normalized.push({
      ...strictCheck.data,
      inferredFields: Array.from(new Set(item.inferredFields)),
      assumptionsNote: item.assumptionsNote,
    });
  }

  return {
    ok: true,
    workloads: normalized,
  };
}
