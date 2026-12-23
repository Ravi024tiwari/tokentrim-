import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env";
import { createAndStoreReport } from "@/lib/reports/repository";
import { createReportRequestSchema } from "@/lib/schemas";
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

  const parsed = createReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        message:
          parsed.error.issues[0]?.message ?? "Invalid workload configuration.",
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
      scope: "reports",
      ip: clientIp,
      limit: 30,
      windowSeconds: 600,
    });
    if (!rate.allowed) {
      return NextResponse.json(
        {
          ok: false,
          message:
            "Too many report generation requests from this IP. Please try again in a few minutes.",
        },
        { status: 429 },
      );
    }

    const stored = await createAndStoreReport(parsed.data.workloads);
    const reportPath = `/report/${stored.slug}`;
    const reportUrl = `${resolveBaseOrigin(request)}${reportPath}`;

    return NextResponse.json({
      ok: true,
      slug: stored.slug,
      reportPath,
      reportUrl,
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        message: "Unable to create shareable report right now.",
      },
      { status: 500 },
    );
  }
}
