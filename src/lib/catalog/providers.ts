import type { ProviderId, ProviderMetadata } from "./types";

export const PROVIDERS: Record<ProviderId, ProviderMetadata> = {
  openai: {
    id: "openai",
    name: "OpenAI",
    pricingUrl: "https://openai.com/api/pricing/",
    isOpenWeightHost: false,
    notes:
      "Automatic prompt prefix caching (90-95% read discount on short context <= 272K) and 50% Batch API discount that stacks with caching.",
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    isOpenWeightHost: false,
    notes:
      "Explicit 5-minute prompt cache writes (1.25x input) with 90-95% cache read discounts; 50% Message Batches API discount stacks with caching.",
  },
  google: {
    id: "google",
    name: "Google Gemini",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    isOpenWeightHost: false,
    notes:
      "Context caching (1.25x write on Gemini 4, 90-95% read discount) and 50% Batch API discount. Gemini 3.8 Flash uses intro pricing through 2026-12-31.",
  },
  mistral: {
    id: "mistral",
    name: "Mistral",
    pricingUrl: "https://docs.mistral.ai/getting-started/pricing/",
    isOpenWeightHost: false,
    notes:
      "Cached input billed at 10% of standard input on Mistral Large 4 and Small 4; 50% Batch API discount on standard tiers.",
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    isOpenWeightHost: false,
    notes:
      "Automatic disk context caching on all requests; 50% off-peak discount outside UTC peak hours used as the async/batch lever for 24h-tolerant traffic.",
  },
  groq: {
    id: "groq",
    name: "Groq (Open-Weight)",
    pricingUrl: "https://groq.com/pricing",
    isOpenWeightHost: true,
    notes:
      "LPU-hosted open-weight models (GPT-OSS 120B, Qwen 3.8 27B, GPT-OSS 20B). Legacy Llama 3.1/3.3 moved to Enterprise Contact Sales. Batch and caching do NOT stack on Groq.",
  },
};

export const PROVIDER_LIST: ProviderMetadata[] = Object.values(PROVIDERS);
