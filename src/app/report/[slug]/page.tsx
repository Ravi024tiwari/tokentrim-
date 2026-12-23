import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import type { Metadata } from "next";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CopyShareLinkButton } from "@/components/results/CopyShareLinkButton";
import { ResultsDashboard } from "@/components/results/ResultsDashboard";
import { getPublicReportBySlug } from "@/lib/reports/repository";

function formatSummaryDollar(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  let stored = null;
  try {
    stored = await getPublicReportBySlug(slug);
  } catch {
    stored = null;
  }

  if (!stored) {
    return {
      title: "Report Not Found · TokenTrim",
      description: "This TokenTrim LLM optimization report could not be found.",
    };
  }

  const r = stored.results;
  const title = `Save ${formatSummaryDollar(r.totalAnnualSavingsWithMeterlineUsd)}/yr (${r.totalSavingsPctWithMeterline.toFixed(0)}% cut) · TokenTrim Report`;
  const description = `Monthly LLM spend reduced from ${formatSummaryDollar(r.currentMonthlyCostUsd)}/mo to ${formatSummaryDollar(r.optimizedMonthlyCostWithMeterlineUsd)}/mo across ${r.workloads.length} workload${r.workloads.length === 1 ? "" : "s"}.`;
  const ogImagePath = `/api/og/${slug}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      url: `/report/${slug}`,
      images: [
        {
          url: ogImagePath,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImagePath],
    },
  };
}

async function DynamicMarker() {
  await connection();
  return null;
}

async function ReportContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const stored = await getPublicReportBySlug(slug);

  if (!stored) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-xs shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="font-medium text-foreground">
            Public Shareable Snapshot
          </span>
          <span className="text-muted-foreground">
            · Email and company details are stripped automatically.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="font-mono text-[11px]">
            /report/{stored.slug}
          </Badge>
          <CopyShareLinkButton />
        </div>
      </div>

      <ResultsDashboard report={stored.results} isPublicShare={true} />
    </div>
  );
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <Suspense fallback={null}>
        <DynamicMarker />
      </Suspense>

      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary font-mono text-xs font-bold text-primary-foreground">
              TT
            </span>
            <span className="text-sm font-bold tracking-tight">TokenTrim</span>
            <Badge
              variant="secondary"
              className="hidden text-[11px] font-normal text-muted-foreground sm:inline-flex"
            >
              by Meterline
            </Badge>
          </Link>

          <Link
            href="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Run Your Own Audit
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Suspense
          fallback={
            <div className="rounded-lg border border-border bg-card p-8 text-sm text-muted-foreground">
              Loading optimization report...
            </div>
          }
        >
          <ReportContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}
