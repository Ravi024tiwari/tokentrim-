import type { QualityRequirement, TaskType } from "@/lib/catalog";
import type { InferredFieldName } from "@/lib/schemas";

export type InferredFieldsByWorkloadId = Record<
  string,
  {
    fields: InferredFieldName[];
    assumptionsNote?: string;
  }
>;

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat & Support",
  classification_extraction: "Classification & Extraction",
  summarisation: "Summarisation",
  code_generation: "Code Generation",
  rag_qa: "RAG & Question Answering",
  agentic_multistep: "Agentic & Multi-Step",
};

export const QUALITY_REQUIREMENT_META: Record<
  QualityRequirement,
  { label: string; hint: string }
> = {
  must_stay_frontier: {
    label: "Must stay frontier",
    hint: "Strict frontier-tier quality only",
  },
  good_enough: {
    label: "Good enough is fine",
    hint: "Frontier or strong mid-tier models",
  },
  cheapest_that_works: {
    label: "Cheapest that works",
    hint: "Any eligible model fitting context",
  },
};

export function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: amount >= 100 ? 0 : 2,
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export function formatUsdPrecise(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatCompactNumber(num: number): string {
  return new Intl.NumberFormat("en-US").format(num);
}
