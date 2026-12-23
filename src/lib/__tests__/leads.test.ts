import { describe, expect, it } from "vitest";
import {
  createReportRequestSchema,
  leadCaptureRequestSchema,
} from "@/lib/schemas";

const sampleWorkload = {
  id: "wl-1",
  name: "Support Bot",
  provider: "openai" as const,
  modelId: "gpt-6.3-astra",
  monthlyRequests: 40_000,
  avgInputTokens: 2_800,
  avgOutputTokens: 450,
  taskType: "chat" as const,
  qualityRequirement: "good_enough" as const,
  repeatedPrefixPct: 65,
  batchEligiblePct: 0,
};

describe("report and lead capture schemas", () => {
  it("validates lead capture with required email and optional company, role, and spend band", () => {
    const minimal = leadCaptureRequestSchema.safeParse({
      email: "founder@acme.dev",
      intentType: "save_report",
      workloads: [sampleWorkload],
    });
    expect(minimal.success).toBe(true);

    const full = leadCaptureRequestSchema.safeParse({
      email: "vp-eng@acme.dev",
      companyName: "Acme AI",
      role: "VP Engineering",
      monthlySpendBand: "$2k-$10k",
      intentType: "meterline_consultation",
      reportSlug: "AbCdEf1234",
    });
    expect(full.success).toBe(true);
  });

  it("rejects invalid emails and leads missing both reportSlug and workloads", () => {
    const badEmail = leadCaptureRequestSchema.safeParse({
      email: "not-an-email",
      intentType: "price_drop_alert",
      workloads: [sampleWorkload],
    });
    expect(badEmail.success).toBe(false);

    const missingTarget = leadCaptureRequestSchema.safeParse({
      email: "dev@acme.dev",
      intentType: "save_report",
    });
    expect(missingTarget.success).toBe(false);

    const validReportPayload = createReportRequestSchema.safeParse({
      workloads: [sampleWorkload],
    });
    expect(validReportPayload.success).toBe(true);
  });
});
