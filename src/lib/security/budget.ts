import { eq, sql } from "drizzle-orm";
import { dailyLlmSpend, getDb } from "@/db";

/**
 * Hard global daily cap of $5.00 USD expressed in micro-USD ($1 = 1,000,000 micro-USD).
 */
export const DAILY_LLM_BUDGET_MICRO_USD = 5_000_000;

export const MAX_INTAKE_OUTPUT_TOKENS = 1_200;
export const INTAKE_TIMEOUT_MS = 9_000;

/**
 * Gemini 3.5 Flash-Lite rates ($0.30 / 1M input, $2.50 / 1M output).
 * Conservative reservation upper bound ($0.75 / $3.75) also covers fallback
 * to Gemini 3.8 Flash if the primary model returns a transient 503.
 */
const INPUT_MICRO_USD_PER_1M = 300_000;
const OUTPUT_MICRO_USD_PER_1M = 2_500_000;
const FALLBACK_MAX_RESERVATION_MICRO_USD = 6_500;

/**
 * Conservative worst-case input tokens (system prompt + catalog + 2,000-char user text).
 */
const MAX_ESTIMATED_INPUT_TOKENS = 2_500;

export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function calculateActualCostMicroUsd(
  inputTokens: number,
  outputTokens: number,
): number {
  const safeIn = Math.max(0, inputTokens);
  const safeOut = Math.max(0, outputTokens);
  const raw =
    (safeIn / 1_000_000) * INPUT_MICRO_USD_PER_1M +
    (safeOut / 1_000_000) * OUTPUT_MICRO_USD_PER_1M;
  return Math.max(1, Math.ceil(raw));
}

export function estimateMaxReservationMicroUsd(): number {
  return Math.max(
    FALLBACK_MAX_RESERVATION_MICRO_USD,
    calculateActualCostMicroUsd(
      MAX_ESTIMATED_INPUT_TOKENS,
      MAX_INTAKE_OUTPUT_TOKENS,
    ),
  );
}

export interface BudgetReservationResult {
  allowed: boolean;
  spendDate: string;
  reservedMicroUsd: number;
  dailyTotalReservedMicroUsd: number;
  remainingMicroUsd: number;
}

/**
 * Atomically reserves worst-case call cost against the $5.00/day global cap
 * BEFORE calling the LLM provider, preventing concurrent bursts from exceeding $5.
 */
export async function reserveDailyLlmBudget(
  reserveMicroUsd: number = estimateMaxReservationMicroUsd(),
  spendDate: string = getUtcDateKey(),
): Promise<BudgetReservationResult> {
  const db = getDb();

  const rows = await db
    .insert(dailyLlmSpend)
    .values({
      spendDate,
      reservedMicroUsd: reserveMicroUsd,
      actualMicroUsd: 0,
      requestCount: 1,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: dailyLlmSpend.spendDate,
      set: {
        reservedMicroUsd: sql`${dailyLlmSpend.reservedMicroUsd} + ${reserveMicroUsd}`,
        requestCount: sql`${dailyLlmSpend.requestCount} + 1`,
        updatedAt: new Date(),
      },
      where: sql`${dailyLlmSpend.reservedMicroUsd} + ${reserveMicroUsd} <= ${DAILY_LLM_BUDGET_MICRO_USD}`,
    })
    .returning({
      reservedMicroUsd: dailyLlmSpend.reservedMicroUsd,
    });

  if (rows.length === 0) {
    const [existing] = await db
      .select({ reservedMicroUsd: dailyLlmSpend.reservedMicroUsd })
      .from(dailyLlmSpend)
      .where(eq(dailyLlmSpend.spendDate, spendDate));

    const current = existing?.reservedMicroUsd ?? DAILY_LLM_BUDGET_MICRO_USD;
    return {
      allowed: false,
      spendDate,
      reservedMicroUsd: 0,
      dailyTotalReservedMicroUsd: current,
      remainingMicroUsd: Math.max(0, DAILY_LLM_BUDGET_MICRO_USD - current),
    };
  }

  const totalReserved = rows[0].reservedMicroUsd;
  return {
    allowed: true,
    spendDate,
    reservedMicroUsd: reserveMicroUsd,
    dailyTotalReservedMicroUsd: totalReserved,
    remainingMicroUsd: Math.max(0, DAILY_LLM_BUDGET_MICRO_USD - totalReserved),
  };
}

/**
 * Reconciles the pre-request reservation with actual token spend after completion.
 */
export async function reconcileDailyLlmBudget(
  spendDate: string,
  reservedMicroUsd: number,
  actualMicroUsd: number,
): Promise<void> {
  const db = getDb();
  const delta = actualMicroUsd - reservedMicroUsd;

  await db
    .update(dailyLlmSpend)
    .set({
      reservedMicroUsd: sql`GREATEST(0, ${dailyLlmSpend.reservedMicroUsd} + ${delta})`,
      actualMicroUsd: sql`${dailyLlmSpend.actualMicroUsd} + ${actualMicroUsd}`,
      updatedAt: new Date(),
    })
    .where(eq(dailyLlmSpend.spendDate, spendDate));
}

/**
 * Releases the pre-request reservation when an upstream call fails before returning usage.
 */
export async function releaseDailyLlmBudget(
  spendDate: string,
  reservedMicroUsd: number,
): Promise<void> {
  const db = getDb();

  await db
    .update(dailyLlmSpend)
    .set({
      reservedMicroUsd: sql`GREATEST(0, ${dailyLlmSpend.reservedMicroUsd} - ${reservedMicroUsd})`,
      updatedAt: new Date(),
    })
    .where(eq(dailyLlmSpend.spendDate, spendDate));
}
