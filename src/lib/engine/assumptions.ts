import type { TaskType } from "@/lib/catalog";

/**
 * Steady-state cache hit ratio for the repeated prefix portion of requests.
 * Assuming 90% hits and 10% cold writes/TTL refreshes avoids unrealistically
 * claiming 100% cache hit savings.
 */
export const CACHE_HIT_EFFICIENCY = 0.9;

/**
 * Minimum repeated prefix tokens required for prompt caching to trigger across
 * major LLM providers (OpenAI, Anthropic, Google).
 */
export const MIN_CACHEABLE_PREFIX_TOKENS = 1024;

/**
 * Assumed share of "easy" requests that can be safely routed to a smaller model
 * in the Hybrid Routing alternative scenario (keeping complex traffic on the
 * current model).
 */
export const ROUTING_EASY_SHARE_BY_TASK: Record<
  TaskType,
  { share: number; rationale: string }
> = {
  classification_extraction: {
    share: 0.7,
    rationale:
      "70% of classification/extraction inputs follow clear patterns suited for a small model; 30% ambiguous edge cases remain on the primary model.",
  },
  summarisation: {
    share: 0.65,
    rationale:
      "65% of routine summaries require minimal reasoning and route to a small model; 35% dense or high-stakes documents stay on the primary model.",
  },
  chat: {
    share: 0.5,
    rationale:
      "50% of chat turns are FAQs, greetings, or simple clarifications suitable for a small model; 50% nuanced turns stay on the primary model.",
  },
  rag_qa: {
    share: 0.4,
    rationale:
      "40% of RAG queries are single-hop fact lookups; 60% require multi-document synthesis on the primary model.",
  },
  code_generation: {
    share: 0.3,
    rationale:
      "30% of coding requests cover boilerplate, docstrings, or small edits; 70% involve multi-file logic and debugging.",
  },
  agentic_multistep: {
    share: 0.25,
    rationale:
      "25% of agentic turns are simple formatting or status checks; 75% require frontier tool planning and error recovery.",
  },
};

/**
 * Meterline's assumed committed-capacity API discount applied on top of direct
 * optimization savings (per assignment specification).
 */
export const METERLINE_COMMITTED_DISCOUNT_RATE = 0.2;

/**
 * Thresholds for Results Page messaging and CTAs (per assignment specification).
 */
export const HIGH_SAVINGS_CTA_THRESHOLD_USD = 1000;
export const LOW_SAVINGS_THRESHOLD_USD = 50;
