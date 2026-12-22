import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { Output, generateText } from "ai";
import { MODEL_CATALOG } from "@/lib/catalog";
import { getServerEnv } from "@/lib/env";
import {
  llmWireIntakeOutputSchema,
  parseAndNormalizeIntakeOutput,
  type NormalizedIntakeWorkload,
} from "@/lib/schemas";
import { INTAKE_TIMEOUT_MS, MAX_INTAKE_OUTPUT_TOKENS } from "@/lib/security";

export const INTAKE_MODEL_ID = "gemini-3.5-flash-lite";
const INTAKE_FALLBACK_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite-preview",
  "gemini-3.8-flash",
] as const;

export function buildIntakeSystemPrompt(): string {
  const catalogLines = MODEL_CATALOG.map(
    (m) => `- provider="${m.provider}", modelId="${m.id}", name="${m.name}", tier="${m.tier}", context=${m.contextWindowTokens}`,
  ).join("\n");

  return [
    "You are a workload parser for TokenTrim, an LLM Cost Optimizer.",
    "Your ONLY job is to convert a user's plain-English description of their LLM API usage into structured workload objects matching the JSON schema.",
    "Do NOT calculate costs or recommend cheaper models. Extract what the user currently runs.",
    "",
    "Allowed provider and modelId pairs (use ONLY exact IDs from this list):",
    catalogLines,
    "",
    "Mapping rules:",
    "1. Split distinct features/jobs into separate items in `workloads` (up to 10).",
    "2. If the user names a legacy or generic model family (e.g. 'GPT-4', 'GPT-4o', 'Claude Sonnet', 'Gemini Pro', 'Llama 70B'), map it to the closest current equivalent in the allowed list and include \"modelId\" (and \"provider\" if omitted) in `inferredFields`.",
    "3. Estimate reasonable defaults for unmentioned numbers (monthlyRequests, avgInputTokens, avgOutputTokens, repeatedPrefixPct, batchEligiblePct, qualityRequirement) and list EVERY estimated or assumed field name in `inferredFields`.",
    "4. Only omit a field from `inferredFields` when the user explicitly stated that value or clearly specified the task/model.",
    "5. Use `repeatedPrefixPct` between 40 and 80 when the user mentions a 'long system prompt', 'shared docs', or 'RAG context', and 0 if none is mentioned.",
    "6. Use `batchEligiblePct` between 70 and 100 for 'nightly', 'offline', or 'batch' jobs, and 0 for real-time interactive bots.",
    "7. Keep `assumptionsNote` under 200 characters summarizing key inferred defaults.",
  ].join("\n");
}

export type IntakeExtractionOutcome =
  | {
      ok: true;
      workloads: NormalizedIntakeWorkload[];
      inputTokens: number;
      outputTokens: number;
    }
  | {
      ok: false;
      reason: "missing_api_key" | "timeout" | "invalid_output" | "provider_error";
      message: string;
      inputTokens: number;
      outputTokens: number;
    };

export async function extractWorkloadsFromText(
  description: string,
): Promise<IntakeExtractionOutcome> {
  const { geminiApiKey } = getServerEnv();
  if (!geminiApiKey) {
    return {
      ok: false,
      reason: "missing_api_key",
      message:
        "AI intake is currently disabled because no LLM API key is configured. Please use the manual workload form.",
      inputTokens: 0,
      outputTokens: 0,
    };
  }

  const google = createGoogleGenerativeAI({ apiKey: geminiApiKey });
  const system = buildIntakeSystemPrompt();
  let lastReason: "timeout" | "invalid_output" | "provider_error" = "provider_error";
  let accumulatedIn = 0;
  let accumulatedOut = 0;

  for (const modelId of INTAKE_FALLBACK_MODELS) {
    try {
      const result = await generateText({
        model: google(modelId),
        system,
        prompt: description,
        output: Output.object({
          schema: llmWireIntakeOutputSchema,
          name: "ExtractedWorkloads",
          description:
            "Structured list of current LLM workloads extracted from plain-English text.",
        }),
        maxOutputTokens: MAX_INTAKE_OUTPUT_TOKENS,
        maxRetries: 0,
        temperature: 0.1,
        abortSignal: AbortSignal.timeout(INTAKE_TIMEOUT_MS),
      });

      const inputTokens = result.usage?.inputTokens ?? 0;
      const outputTokens = result.usage?.outputTokens ?? 0;
      accumulatedIn += inputTokens;
      accumulatedOut += outputTokens;

      const normalized = parseAndNormalizeIntakeOutput(result.output);
      if (normalized.ok) {
        return {
          ok: true,
          workloads: normalized.workloads,
          inputTokens: accumulatedIn,
          outputTokens: accumulatedOut,
        };
      }

      lastReason = "invalid_output";
    } catch (error) {
      const isAbort =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      lastReason = isAbort ? "timeout" : "provider_error";
    }
  }

  return {
    ok: false,
    reason: lastReason,
    message:
      lastReason === "timeout"
        ? "AI intake timed out due to provider load. Please fill in or adjust the workload manually below."
        : lastReason === "invalid_output"
          ? "AI intake returned fields that could not be validated. Please review or enter your workload manually."
          : "AI intake is temporarily experiencing high demand. Please use the manual workload form below.",
    inputTokens: accumulatedIn,
    outputTokens: accumulatedOut,
  };
}
