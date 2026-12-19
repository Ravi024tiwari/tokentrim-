export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "groq";

export type ModelTier = "flagship" | "mid_tier" | "smallest";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic_multistep";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

export type TaskQualityTier = "frontier" | "strong" | "basic";

export interface ProviderMetadata {
  id: ProviderId;
  name: string;
  pricingUrl: string;
  isOpenWeightHost: boolean;
  notes: string;
}

export interface PromptCachingConfig {
  supported: boolean;
  mode: "explicit_ttl" | "automatic" | "none";
  /** Cost per 1M tokens to populate/write cache. Null if caching is unsupported. */
  writePricePer1M: number | null;
  /** Cost per 1M tokens for a cache hit. Null if caching is unsupported. */
  readPricePer1M: number | null;
  notes: string;
}

export interface BatchPricingConfig {
  supported: boolean;
  /** Fractional discount off standard token pricing (e.g. 0.50 = 50% off). */
  discountRate: number;
  /** Whether batch discount stacks with prompt caching discounts. */
  stacksWithCaching: boolean;
  mechanism: "batch_api" | "off_peak_window" | "none";
  notes: string;
}

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  name: string;
  tier: ModelTier;
  inputPricePer1M: number;
  outputPricePer1M: number;
  longContextThresholdTokens?: number;
  longContextInputPricePer1M?: number;
  longContextOutputPricePer1M?: number;
  contextWindowTokens: number;
  maxOutputTokens: number;
  caching: PromptCachingConfig;
  batch: BatchPricingConfig;
  taskQuality: Record<TaskType, TaskQualityTier>;
  benchmarkSummary: string;
  evidenceUrl: string;
  pricingUrl: string;
  verifiedAt: string;
}
