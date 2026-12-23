import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb, leads } from "@/db";
import { sendReportEmail } from "@/lib/email/resend";
import { getServerEnv } from "@/lib/env";
import {
  createAndStoreReport,
  getPublicReportBySlug,
} from "@/lib/reports/repository";
import { leadCaptureRequestSchema } from "@/lib/schemas";
import { checkRateLimit, extractClientIp } from "@/lib/security";

function resolveBaseOrigin(request: Request): string {
  const configured = getServerEnv().NEXT_PUBLIC_APP_URL;
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return new URL(request.url).origin;
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, message: "Invalid JSON request body." },
      { status: 400 },
    );
  }

  const parsed = leadCaptureRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "Please verify your details.",
      },
      { status: 400 },
    );
  }

  const { DATABASE_URL } = getServerEnv();
  if (!DATABASE_URL) {
    return NextResponse.json(
      {
        ok: false,
        message: "Database is not configured on the server.",
      },
      { status: 503 },
    );
  }

  const clientIp = extractClientIp(request.headers);

  try {
    const rate = await checkRateLimit({
      scope: "leads",
      ip: clientIp,
      limit: 10,
      windowSeconds: 600,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          message:
            "Too many save/email requests from this IP. Please wait a few minutes before trying again.",
        },
        { status: 429 },
      );
    }

    let reportRecord = parsed.data.reportSlug
      ? await getPublicReportBySlug(parsed.data.reportSlug)
      : null;

    if (!reportRecord && parsed.data.workloads?.length) {
      reportRecord = await createAndStoreReport(parsed.data.workloads);
    }

    if (!reportRecord) {
      return NextResponse.json(
        {
          ok: false,
          message: "Could not find or generate the associated optimization report.",
        },
        { status: 404 },
      );
    }

    const db = getDb();
    const [insertedLead] = await db
      .insert(leads)
      .values({
        reportId: reportRecord.id,
        email: parsed.data.email,
        companyName: parsed.data.companyName ?? null,
        role: parsed.data.role ?? null,
        monthlySpendBand: parsed.data.monthlySpendBand ?? null,
        intentType: parsed.data.intentType,
      })
      .returning({ id: leads.id });

    const reportPath = `/report/${reportRecord.slug}`;
    const reportUrl = `${resolveBaseOrigin(request)}${reportPath}`;

    const emailOutcome = await sendReportEmail({
      to: parsed.data.email,
      reportUrl,
      intentType: parsed.data.intentType,
      currentMonthlyCostUsd: reportRecord.results.currentMonthlyCostUsd,
      optimizedMonthlyCostUsd:
        reportRecord.results.optimizedMonthlyCostWithMeterlineUsd,
      annualSavingsUsd: reportRecord.results.totalAnnualSavingsWithMeterlineUsd,
      monthlySavingsUsd: reportRecord.results.totalMonthlySavingsWithMeterlineUsd,
    });

    if (emailOutcome.sent && insertedLead) {
      await db
        .update(leads)
        .set({ emailSentAt: new Date() })
        .where(eq(leads.id, insertedLead.id));
    }

    return NextResponse.json({
      ok: true,
      slug: reportRecord.slug,
      reportPath,
      reportUrl,
      emailSent: emailOutcome.sent,
      emailNote: emailOutcome.sent
        ? `Report link emailed to ${parsed.data.email}.`
        : "Your report is saved at the public link below (email delivery skipped because RESEND_API_KEY is not active or sender verification is pending).",
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        message: "Unable to save lead and report right now.",
      },
      { status: 500 },
    );
  }
}
