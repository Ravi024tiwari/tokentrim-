import type { WorkloadLineInput } from "@/lib/schemas";

export interface WorkloadPreset {
  id: string;
  label: string;
  plainEnglish: string;
  workloads: WorkloadLineInput[];
}

export const WORKLOAD_PRESETS: WorkloadPreset[] = [
  {
    id: "saas-support-and-tagging",
    label: "Support Bot + Nightly Tagger (High Spend)",
    plainEnglish:
      "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.",
    workloads: [
      {
        id: "wl-support-bot",
        name: "Customer Support Bot",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 40_000,
        avgInputTokens: 2_800,
        avgOutputTokens: 450,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 65,
        batchEligiblePct: 0,
      },
      {
        id: "wl-nightly-tagger",
        name: "Nightly Ticket Tagger",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        monthlyRequests: 200_000,
        avgInputTokens: 1_200,
        avgOutputTokens: 120,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixPct: 40,
        batchEligiblePct: 100,
      },
    ],
  },
  {
    id: "coding-agent-and-rag",
    label: "PR Reviewer + Docs RAG",
    plainEnglish:
      "We run an internal PR code reviewer on Claude Opus with 15k runs/month and a customer docs Q&A bot with 120k queries/month and heavy shared context.",
    workloads: [
      {
        id: "wl-pr-reviewer",
        name: "PR Code Reviewer",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        monthlyRequests: 15_000,
        avgInputTokens: 8_000,
        avgOutputTokens: 1_200,
        taskType: "code_generation",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 30,
        batchEligiblePct: 0,
      },
      {
        id: "wl-docs-rag",
        name: "Docs Q&A Assistant",
        provider: "anthropic",
        modelId: "claude-sonnet-5-5",
        monthlyRequests: 120_000,
        avgInputTokens: 4_500,
        avgOutputTokens: 350,
        taskType: "rag_qa",
        qualityRequirement: "good_enough",
        repeatedPrefixPct: 75,
        batchEligiblePct: 0,
      },
    ],
  },
  {
    id: "already-lean-stack",
    label: "Already-Lean Stack (<$50/mo)",
    plainEnglish:
      "Small indie app running 25k classification calls/month on Claude Haiku 5.5 with short 600-token prompts.",
    workloads: [
      {
        id: "wl-lean-classifier",
        name: "Email Intent Classifier",
        provider: "anthropic",
        modelId: "claude-haiku-5-5",
        monthlyRequests: 25_000,
        avgInputTokens: 600,
        avgOutputTokens: 80,
        taskType: "classification_extraction",
        qualityRequirement: "must_stay_frontier",
        repeatedPrefixPct: 20,
        batchEligiblePct: 0,
      },
    ],
  },
];

export function createEmptyWorkload(index: number): WorkloadLineInput {
  return {
    id: `wl-${Date.now()}-${index}`,
    name: `Workload #${index}`,
    provider: "openai",
    modelId: "gpt-6.2-sol",
    monthlyRequests: 25_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixPct: 30,
    batchEligiblePct: 0,
  };
}
