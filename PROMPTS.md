# LLM Prompts & Schema

TokenTrim uses an LLM **strictly in one place**: `POST /api/intake` (`src/lib/ai/intake.ts`), to translate a user's plain-English description into structured workload lines for review and editing. Cost calculation and model recommendations remain 100% deterministic TypeScript (`src/lib/engine/`).

## Model & Execution Configuration

- **Provider / SDK:** Google Gemini via Vercel AI SDK v7 (`ai` + `@ai-sdk/google`)
- **Model ID:** `gemini-3.5-flash-lite`
- **Structured Output API:** `generateText` with `Output.object({ schema: llmIntakeOutputSchema })`
- **Temperature:** `0.1` (minimizes creative variance during extraction)
- **Bounds:** Max input length `2,000` characters, `maxOutputTokens: 1200`, request timeout `12,000 ms`, global `$5.00/day` atomic reservation cap.

## System Prompt (`buildIntakeSystemPrompt`)

```text
You are a workload parser for TokenTrim, an LLM Cost Optimizer.
Your ONLY job is to convert a user's plain-English description of their LLM API usage into structured workload objects matching the JSON schema.
Do NOT calculate costs or recommend cheaper models. Extract what the user currently runs.

Allowed provider and modelId pairs (use ONLY exact IDs from this list):
- provider="<provider>", modelId="<id>", name="<name>", tier="<tier>", context=<contextWindowTokens>
... (all 18 models injected dynamically from src/lib/catalog/models.ts)

Mapping rules:
1. Split distinct features/jobs into separate items in `workloads` (up to 10).
2. If the user names a legacy or generic model family (e.g. 'GPT-4', 'GPT-4o', 'Claude Sonnet', 'Gemini Pro', 'Llama 70B'), map it to the closest current equivalent in the allowed list and include "modelId" (and "provider" if omitted) in `inferredFields`.
3. Estimate reasonable defaults for unmentioned numbers (monthlyRequests, avgInputTokens, avgOutputTokens, repeatedPrefixPct, batchEligiblePct, qualityRequirement) and list EVERY estimated or assumed field name in `inferredFields`.
4. Only omit a field from `inferredFields` when the user explicitly stated that value or clearly specified the task/model.
5. Use `repeatedPrefixPct` between 40 and 80 when the user mentions a 'long system prompt', 'shared docs', or 'RAG context', and 0 if none is mentioned.
6. Use `batchEligiblePct` between 70 and 100 for 'nightly', 'offline', or 'batch' jobs, and 0 for real-time interactive bots.
7. Keep `assumptionsNote` under 200 characters summarizing key inferred defaults.
```

## Output Schema (`src/lib/schemas/intake.ts`)

```ts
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
```

After schema parsing, `parseAndNormalizeIntakeOutput()` cross-validates every extracted line against `workloadLineSchema` (verifying `modelId` exists in `MODEL_CATALOG`, matches `provider`, and fits within `contextWindowTokens`).

## Why It Was Written This Way

1. **Dynamic Catalog Injection:** Rather than hardcoding model names in prompt text, `buildIntakeSystemPrompt()` reads directly from `MODEL_CATALOG`. When a model is added or updated in TypeScript, the intake parser automatically stays in sync.
2. **Legacy-to-Current Mapping:** Users naturally write `"GPT-4-class models"` or `"Claude Sonnet"`. Explicitly instructing the model to map legacy names to the nearest catalog ID and mark `"modelId"` in `inferredFields` bridges natural phrasing with strict deterministic pricing.
3. **Auditability Before Calculation:** Separating `inferredFields` lets the UI badge inferred estimates clearly so users inspect and correct token counts before any cost math runs.
4. **Two-Layer Defense:** `Output.object` enforces JSON structure at generation time, and `parseAndNormalizeIntakeOutput` enforces domain invariants (`provider <-> modelId` match, context-window limit) before data ever reaches the engine.

## What We Tried That Didn't Work / Prompt Iterations

1. **Gemini Model Availability (`gemini-2.5-flash` -> `gemini-3.5-flash-lite`):** Our initial test targeted `gemini-2.5-flash`, which returned an API error (`"models/gemini-2.5-flash is no longer available to new users. Please update your code to use models/gemini-3.5-flash-lite"`). Switching `INTAKE_MODEL_ID` to `gemini-3.5-flash-lite` resolved the failure and reduced per-call cost (~`106` input + `338` output tokens = `~$0.00088`/call on the PDF benchmark prompt).
2. **Missing `provider` and `qualityRequirement` in `inferredFields`:** An early prompt test on `"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."` extracted the two workloads accurately, but the model forgot to include `"provider"` and `"qualityRequirement"` inside `inferredFields` when neither was explicitly stated. We tightened Rule 3 and Rule 4 to require listing **every** estimated or assumed field name unless explicitly stated.
3. **Free-text `modelId` Hallucinations:** Without injecting the exact allowed `(provider, modelId)` pairs in the system prompt, models tend to return uncataloged aliases (like `"gpt-4o"` or `"claude-3.5-sonnet"`), causing strict validation failures. Injecting the 18-line catalog list + rejecting mismatches in `parseAndNormalizeIntakeOutput` eliminated silent pricing mismatches and triggers a clean manual-form fallback if an unexpected ID ever slips through.
4. **Gemini Grammar FSM State Limit (`400 INVALID_ARGUMENT`):** Sending strict `.min()`/`.max()` numeric, string, and array bounds inside `Output.object()` caused Gemini's constrained JSON decoder to reject the request with `"The specified schema produces a constraint that has too many states for serving"`. Splitting into a bound-free `llmWireIntakeOutputSchema` for generation while keeping strict Zod validation (`llmIntakeOutputSchema` + `workloadLineSchema`) in `parseAndNormalizeIntakeOutput()` resolved the 502 error immediately.
5. **Transient 503 High-Demand Spikes & SDK Retry Timeouts:** Default AI SDK `maxRetries: 2` backoff caused transient `"high demand"` 503 spikes on a single model to exceed the 12s timeout (`504`). Setting `maxRetries: 0` with a 9s per-attempt timeout and falling over across `gemini-3.5-flash-lite` -> `gemini-3.1-flash-lite-preview` -> `gemini-3.8-flash` keeps average responses around ~3.4s while gracefully absorbing transient spikes.
