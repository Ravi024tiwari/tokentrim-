import { z } from "zod";
import { analyzeWorkloadsSchema } from "./workload";

export const monthlySpendBandSchema = z.enum([
  "<$500",
  "$500-$2k",
  "$2k-$10k",
  "$10k+",
]);

export const leadIntentTypeSchema = z.enum([
  "save_report",
  "meterline_consultation",
  "price_drop_alert",
]);

export type MonthlySpendBand = z.infer<typeof monthlySpendBandSchema>;
export type LeadIntentType = z.infer<typeof leadIntentTypeSchema>;

export const createReportRequestSchema = z.object({
  workloads: analyzeWorkloadsSchema.shape.workloads,
});

const optionalTrimmed = (max: number) =>
  z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    z.string().trim().max(max).optional(),
  );

export const leadCaptureRequestSchema = z
  .object({
    email: z
      .email("Please enter a valid email address.")
      .trim()
      .max(320, "Email address is too long."),
    companyName: optionalTrimmed(160),
    role: optionalTrimmed(120),
    monthlySpendBand: z.preprocess(
      (val) => (val === "" ? undefined : val),
      monthlySpendBandSchema.optional(),
    ),
    intentType: leadIntentTypeSchema.default("save_report"),
    reportSlug: optionalTrimmed(24),
    workloads: analyzeWorkloadsSchema.shape.workloads.optional(),
  })
  .refine(
    (data) => Boolean(data.reportSlug) || Boolean(data.workloads?.length),
    {
      message: "Either an existing report slug or workload data is required.",
      path: ["workloads"],
    },
  );

export type CreateReportRequest = z.infer<typeof createReportRequestSchema>;
export type LeadCaptureRequest = z.infer<typeof leadCaptureRequestSchema>;
