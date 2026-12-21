import { NextResponse } from "next/server";
import { extractWorkloadsFromText } from "@/lib/ai/intake";
import { getServerEnv } from "@/lib/env";
import { intakeRequestSchema } from "@/lib/schemas";
import {
  calculateActualCostMicroUsd,
  checkRateLimit,
  estimateMaxReservationMicroUsd,
  extractClientIp,
  getUtcDateKey,
  reconcileDailyLlmBudget,
  releaseDailyLlmBudget,
  reserveDailyLlmBudget,
} from "@/lib/security";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        message: "Invalid JSON request body.",
      },
      { status: 400 },
    );
  }

  const parsedRequest = intakeRequestSchema.safeParse(body);
  if (!parsedRequest.success) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: false,
        message:
          parsedRequest.error.issues[0]?.message ??
          "Please check your workload description.",
      },
      { status: 400 },
    );
  }

  const { geminiApiKey, DATABASE_URL } = getServerEnv();
  if (!geminiApiKey) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        reason: "missing_api_key",
        message:
          "AI intake is currently turned off. You can enter your workload directly in the manual form.",
      },
      { status: 503 },
    );
  }

  if (!DATABASE_URL) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        reason: "database_unavailable",
        message:
          "Budget protection store is not connected right now. Falling back to the manual form.",
      },
      { status: 503 },
    );
  }

  const clientIp = extractClientIp(request.headers);

  try {
    const rateCheck = await checkRateLimit({
      scope: "intake",
      ip: clientIp,
      limit: 15,
      windowSeconds: 600,
    });

    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          ok: false,
          fallbackToManual: true,
          reason: "rate_limited",
          message:
            "Too many AI intake requests from this IP. Please wait a few minutes or enter your workload manually.",
        },
        { status: 429 },
      );
    }
  } catch {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        reason: "security_store_error",
        message:
          "Unable to verify rate limit and daily budget right now. Please use the manual form.",
      },
      { status: 503 },
    );
  }

  const spendDate = getUtcDateKey();
  const reserveMicroUsd = estimateMaxReservationMicroUsd();

  let reservationAllowed = false;
  try {
    const reservation = await reserveDailyLlmBudget(reserveMicroUsd, spendDate);
    reservationAllowed = reservation.allowed;
  } catch {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        reason: "budget_store_error",
        message:
          "Unable to reserve daily AI budget right now. Please use the manual form.",
      },
      { status: 503 },
    );
  }

  if (!reservationAllowed) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        reason: "daily_budget_exhausted",
        message:
          "TokenTrim's $5/day public AI intake budget has been reached for today. Please enter your workload manually below — the cost calculator still works at full accuracy.",
      },
      { status: 429 },
    );
  }

  const extraction = await extractWorkloadsFromText(
    parsedRequest.data.description,
  );

  try {
    if (extraction.inputTokens > 0 || extraction.outputTokens > 0) {
      const actualMicroUsd = calculateActualCostMicroUsd(
        extraction.inputTokens,
        extraction.outputTokens,
      );
      await reconcileDailyLlmBudget(spendDate, reserveMicroUsd, actualMicroUsd);
    } else {
      await releaseDailyLlmBudget(spendDate, reserveMicroUsd);
    }
  } catch {
    // Non-fatal reconciliation failure; reservation remains bounded
  }

  if (!extraction.ok) {
    const status = extraction.reason === "timeout" ? 504 : 502;
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        reason: extraction.reason,
        message: extraction.message,
      },
      { status },
    );
  }

  return NextResponse.json({
    ok: true,
    workloads: extraction.workloads,
  });
}
