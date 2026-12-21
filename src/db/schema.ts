import {
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import type { AggregateOptimizationReport } from "@/lib/engine";
import type { WorkloadLineInput } from "@/lib/schemas";

export const reports = pgTable("reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: varchar("slug", { length: 24 }).notNull().unique(),
  workloadsJson: jsonb("workloads_json").$type<WorkloadLineInput[]>().notNull(),
  resultsJson: jsonb("results_json")
    .$type<AggregateOptimizationReport>()
    .notNull(),
  currentMonthlyUsd: doublePrecision("current_monthly_usd").notNull(),
  optimizedMonthlyUsd: doublePrecision("optimized_monthly_usd").notNull(),
  annualSavingsUsd: doublePrecision("annual_savings_usd").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const leads = pgTable("leads", {
  id: uuid("id").defaultRandom().primaryKey(),
  reportId: uuid("report_id").references(() => reports.id, {
    onDelete: "set null",
  }),
  email: varchar("email", { length: 320 }).notNull(),
  companyName: varchar("company_name", { length: 160 }),
  role: varchar("role", { length: 120 }),
  monthlySpendBand: varchar("monthly_spend_band", { length: 64 }),
  intentType: varchar("intent_type", { length: 48 }).notNull(),
  emailSentAt: timestamp("email_sent_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const dailyLlmSpend = pgTable("daily_llm_spend", {
  spendDate: varchar("spend_date", { length: 10 }).primaryKey(),
  reservedMicroUsd: integer("reserved_micro_usd").notNull().default(0),
  actualMicroUsd: integer("actual_micro_usd").notNull().default(0),
  requestCount: integer("request_count").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const rateLimits = pgTable("rate_limits", {
  key: varchar("key", { length: 160 }).primaryKey(),
  count: integer("count").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
