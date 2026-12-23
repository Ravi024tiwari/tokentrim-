import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { getDb, reports } from "@/db";
import { analyzeWorkloads, type AggregateOptimizationReport } from "@/lib/engine";
import type { WorkloadLineInput } from "@/lib/schemas";

export interface StoredPublicReport {
  id: string;
  slug: string;
  results: AggregateOptimizationReport;
  createdAt: Date;
}

/**
 * Re-computes deterministic optimization results server-side to prevent
 * client tampering, strips all PII, and stores a shareable report snapshot.
 */
export async function createAndStoreReport(
  workloads: WorkloadLineInput[],
): Promise<StoredPublicReport> {
  const results = analyzeWorkloads(workloads);
  const slug = nanoid(10);
  const db = getDb();

  const [inserted] = await db
    .insert(reports)
    .values({
      slug,
      workloadsJson: workloads,
      resultsJson: results,
      currentMonthlyUsd: results.currentMonthlyCostUsd,
      optimizedMonthlyUsd: results.optimizedMonthlyCostWithMeterlineUsd,
      annualSavingsUsd: results.totalAnnualSavingsWithMeterlineUsd,
    })
    .returning({
      id: reports.id,
      slug: reports.slug,
      resultsJson: reports.resultsJson,
      createdAt: reports.createdAt,
    });

  return {
    id: inserted.id,
    slug: inserted.slug,
    results: inserted.resultsJson,
    createdAt: inserted.createdAt,
  };
}

/**
 * Fetches ONLY public report columns (never joins or returns lead PII).
 */
export async function getPublicReportBySlug(
  slug: string,
): Promise<StoredPublicReport | null> {
  if (!/^[A-Za-z0-9_-]{6,24}$/.test(slug)) {
    return null;
  }

  const db = getDb();
  const [row] = await db
    .select({
      id: reports.id,
      slug: reports.slug,
      resultsJson: reports.resultsJson,
      createdAt: reports.createdAt,
    })
    .from(reports)
    .where(eq(reports.slug, slug));

  if (!row) {
    return null;
  }

  return {
    id: row.id,
    slug: row.slug,
    results: row.resultsJson,
    createdAt: row.createdAt,
  };
}
