"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookmarkCheck,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  GitBranch,
  Info,
  Share2,
  ShieldCheck,
  TrendingDown,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PROVIDERS } from "@/lib/catalog";
import type { AggregateOptimizationReport } from "@/lib/engine";
import {
  QUALITY_REQUIREMENT_META,
  TASK_TYPE_LABELS,
  formatCompactNumber,
  formatUsd,
  formatUsdPrecise,
} from "@/components/tokentrim/types";

const LazyLeverSavingsChart = dynamic(
  () => import("./LeverSavingsChart").then((mod) => mod.LeverSavingsChart),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 w-full items-center justify-center rounded-md border border-dashed border-border bg-muted/30 text-xs text-muted-foreground">
        Loading lever savings chart...
      </div>
    ),
  },
);

interface ResultsDashboardProps {
  report: AggregateOptimizationReport;
  isPublicShare?: boolean;
  onEditWorkloadsClick?: () => void;
  onSaveReportClick?: () => void;
  onBookCallClick?: () => void;
  onPriceDropAlertClick?: () => void;
  onShareClick?: () => void;
}

function qualityBadgeClass(tier: "frontier" | "strong" | "basic"): string {
  if (tier === "frontier") {
    return "border-emerald-300 bg-emerald-50 text-emerald-900";
  }
  if (tier === "strong") {
    return "border-amber-300 bg-amber-50 text-amber-900";
  }
  return "border-stone-300 bg-stone-100 text-stone-800";
}

export function ResultsDashboard({
  report,
  isPublicShare = false,
  onEditWorkloadsClick,
  onSaveReportClick,
  onBookCallClick,
  onPriceDropAlertClick,
  onShareClick,
}: ResultsDashboardProps) {
  const [strategyView, setStrategyView] = useState<"full" | "direct" | "routing">(
    "full",
  );

  return (
    <section
      id="results-dashboard"
      aria-labelledby="results-heading"
      className="space-y-6"
    >
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="border-emerald-300 bg-emerald-50 font-mono text-[11px] font-medium text-emerald-900"
            >
              Deterministic Report
            </Badge>
            <span className="font-mono text-xs text-muted-foreground">
              {report.workloads.length} workload{report.workloads.length > 1 ? "s" : ""} analyzed
            </span>
          </div>
          <h2
            id="results-heading"
            className="mt-1 text-2xl font-bold tracking-tight text-foreground"
          >
            LLM Cost Optimization Breakdown
          </h2>
        </div>

        {!isPublicShare && (
          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            {onEditWorkloadsClick && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onEditWorkloadsClick}
                className="h-9 w-full gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:w-auto"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Edit Workloads
              </Button>
            )}
            {onShareClick && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onShareClick}
                className="h-9 w-full gap-1.5 text-xs font-medium transition-transform active:scale-[0.98] sm:w-auto"
              >
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                Create Public Share Link
              </Button>
            )}
            {onSaveReportClick && (
              <Button
                type="button"
                size="sm"
                onClick={onSaveReportClick}
                className="h-9 w-full gap-1.5 text-xs font-semibold transition-transform active:scale-[0.98] sm:w-auto"
              >
                <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Email &amp; Save Report
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Headline KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-border bg-card shadow-xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Current Monthly Spend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-3xl font-bold tracking-tight text-foreground tabular-nums">
              {formatUsd(report.currentMonthlyCostUsd)}
            </p>
            <p className="mt-1 font-mono text-xs text-muted-foreground tabular-nums">
              {formatUsd(report.currentAnnualCostUsd)} / year baseline
            </p>
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Direct Optimized Spend
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-3xl font-bold tracking-tight text-foreground tabular-nums">
              {formatUsd(report.directOptimizedMonthlyCostUsd)}
            </p>
            <p className="mt-1 font-mono text-xs text-primary tabular-nums">
              -{report.directSavingsPct.toFixed(1)}% via API-native levers
            </p>
          </CardContent>
        </Card>

        <Card className="border-primary/35 bg-emerald-50/40 shadow-xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-emerald-900">
              With Meterline (Est. -20%)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-3xl font-bold tracking-tight text-primary tabular-nums">
              {formatUsd(report.optimizedMonthlyCostWithMeterlineUsd)}
            </p>
            <p className="mt-1 font-mono text-xs font-medium text-emerald-900 tabular-nums">
              -{report.totalSavingsPctWithMeterline.toFixed(1)}% total potential cut
            </p>
          </CardContent>
        </Card>

        <Card className="border-primary bg-primary text-primary-foreground shadow-xs">
          <CardHeader className="pb-1.5">
            <CardTitle className="text-xs font-medium uppercase tracking-wider text-emerald-100">
              Estimated Annual Savings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-mono text-3xl font-bold tracking-tight tabular-nums">
              {formatUsd(report.totalAnnualSavingsWithMeterlineUsd)}
            </p>
            <p className="mt-1 font-mono text-xs text-emerald-100 tabular-nums">
              {formatUsd(report.totalMonthlySavingsWithMeterlineUsd)} / mo total saved
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Threshold CTAs (> $1,000/mo OR < $50/mo) */}
      {report.highSavingsMeterlineCta && (
        <Card className="border-2 border-primary bg-emerald-950 text-stone-50 shadow-sm">
          <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-800/80 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-100">
                <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                High-Impact Savings Opportunity (&gt; $1,000/mo)
              </div>
              <h3 className="text-lg font-bold tracking-tight text-white">
                Capture {formatUsd(report.totalMonthlySavingsWithMeterlineUsd)}/mo ({formatUsd(report.totalAnnualSavingsWithMeterlineUsd)}/yr) with Meterline
              </h3>
              <p className="max-w-2xl text-xs leading-relaxed text-emerald-100/90">
                Direct model switches &amp; caching save{" "}
                <strong className="font-mono text-white">
                  {formatUsd(report.directMonthlySavingsUsd)}/mo
                </strong>
                , and Meterline&apos;s assumed 20% committed-capacity rate plus smart routing adds{" "}
                <strong className="font-mono text-white">
                  {formatUsd(report.meterlineAdditionalMonthlySavingsUsd)}/mo
                </strong>{" "}
                on top.
              </p>
            </div>

            {!isPublicShare && (
              <Button
                type="button"
                size="lg"
                variant="secondary"
                onClick={onBookCallClick ?? onSaveReportClick}
                className="shrink-0 gap-2 bg-white font-semibold text-emerald-950 hover:bg-stone-100"
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                Book a Meterline Call
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {report.alreadyEfficientOrLowSavings && (
        <Alert className="border-border bg-card shadow-xs">
          <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
          <AlertTitle className="text-sm font-semibold">
            Your Stack Is Already Cost-Efficient ({formatUsdPrecise(report.totalMonthlySavingsWithMeterlineUsd)}/mo max delta)
          </AlertTitle>
          <AlertDescription className="mt-1 flex flex-col justify-between gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center">
            <span>
              We won&apos;t manufacture artificial savings. At your current volume and model tier, migration effort likely outweighs a &lt;$50/month reduction. Want us to alert you when providers cut prices for your stack?
            </span>
            {!isPublicShare && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onPriceDropAlertClick ?? onSaveReportClick}
                className="shrink-0 gap-1.5 font-medium text-foreground"
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                Tell me when prices drop
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Chart + Lever Strategy Ledger */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="border-border bg-card shadow-xs lg:col-span-7">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              Monthly Savings by Optimization Lever
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Sequential calculation guarantees caching and batch discounts are never double-counted on replaced models.
            </p>
          </CardHeader>
          <CardContent>
            <LazyLeverSavingsChart report={report} />
          </CardContent>
        </Card>

        <Card className="border-border bg-card shadow-xs lg:col-span-5">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              Non-Overlapping Savings Ledger
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Toggle views to compare API-native levers, Meterline capacity, and Hybrid routing.
            </p>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <Tabs
              value={strategyView}
              onValueChange={(v) => setStrategyView(v as "full" | "direct" | "routing")}
            >
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="full" className="text-[11px]">
                  Full Plan
                </TabsTrigger>
                <TabsTrigger value="direct" className="text-[11px]">
                  Direct API
                </TabsTrigger>
                <TabsTrigger value="routing" className="text-[11px]">
                  Routing Alt
                </TabsTrigger>
              </TabsList>

              <TabsContent value="full" className="mt-3 space-y-2.5 animate-in fade-in duration-200">
                <div className="space-y-2 rounded-lg border border-border bg-muted/25 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">1. Model Downgrade</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatUsdPrecise(report.levers.modelDowngradeUsd)}/mo
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">
                      2. Prompt Caching (on recommended model)
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatUsdPrecise(report.levers.promptCachingUsd)}/mo
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">3. Batch / Off-Peak</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatUsdPrecise(report.levers.batchProcessingUsd)}/mo
                    </span>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between font-semibold text-foreground">
                    <span>Direct API Savings Subtotal</span>
                    <span className="font-mono text-primary tabular-nums">
                      {formatUsdPrecise(report.directMonthlySavingsUsd)}/mo
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                  <div>
                    <p className="font-semibold text-emerald-950">
                      4. Meterline Committed Capacity (Est. 20%)
                    </p>
                    <p className="text-[11px] text-emerald-900/80">
                      Applied on top of direct optimized spend
                    </p>
                  </div>
                  <span className="font-mono text-sm font-bold text-primary tabular-nums">
                    +{formatUsdPrecise(report.meterlineAdditionalMonthlySavingsUsd)}/mo
                  </span>
                </div>
              </TabsContent>

              <TabsContent value="direct" className="mt-3 space-y-2.5 animate-in fade-in duration-200">
                <div className="space-y-2 rounded-lg border border-border bg-muted/25 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Baseline Monthly Spend</span>
                    <span className="font-mono tabular-nums">
                      {formatUsdPrecise(report.currentMonthlyCostUsd)}/mo
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">Direct API Levers Saved</span>
                    <span className="font-mono font-semibold text-primary tabular-nums">
                      -{formatUsdPrecise(report.directMonthlySavingsUsd)}/mo
                    </span>
                  </div>
                  <Separator />
                  <div className="flex items-center justify-between font-semibold text-foreground">
                    <span>New Direct Provider Bill</span>
                    <span className="font-mono text-sm tabular-nums">
                      {formatUsdPrecise(report.directOptimizedMonthlyCostUsd)}/mo
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Achievable immediately using only provider-native pricing switches, caching headers, and batch endpoints—no external gateway required.
                </p>
              </TabsContent>

              <TabsContent value="routing" className="mt-3 space-y-2.5 animate-in fade-in duration-200">
                {report.routingAlternativeMonthlySavingsUsd > 0 ? (
                  <div className="rounded-lg border border-stone-300 bg-stone-50 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-stone-900">
                        <GitBranch className="h-3.5 w-3.5 text-stone-600" aria-hidden="true" />
                        Hybrid Model Routing Alternative
                      </span>
                      <span className="font-mono font-semibold text-stone-900 tabular-nums">
                        {formatUsdPrecise(report.routingAlternativeMonthlySavingsUsd)}/mo
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
                      Keeps your current model for complex queries while routing easy requests to a smaller eligible model. Reported separately and never stacked onto full replacement savings.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-lg border border-border bg-muted/25 p-3 text-xs text-muted-foreground">
                    Your current models are already at the smallest eligible tier for these constraints, so hybrid routing adds $0 extra savings.
                  </div>
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Per-Workload Breakdown */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold tracking-tight">
            Per-Workload Recommendations &amp; Top 3 Model Comparisons
          </h3>
          {report.workloads.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {report.workloads.map((wl) => (
                <a
                  key={wl.workloadId}
                  href={`#result-${wl.workloadId}`}
                  className="rounded-full border border-border bg-card px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                >
                  {wl.workloadName}
                </a>
              ))}
            </div>
          )}
        </div>

        {report.workloads.map((wl) => (
          <Card
            key={wl.workloadId}
            id={`result-${wl.workloadId}`}
            className="interactive-card scroll-mt-20 overflow-hidden border-border bg-card shadow-xs"
          >
            <CardHeader className="border-b border-border/70 bg-muted/25 p-4 sm:p-5">
              <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base font-bold">
                      {wl.workloadName}
                    </CardTitle>
                    <Badge variant="secondary" className="text-[11px]">
                      {TASK_TYPE_LABELS[wl.taskType]}
                    </Badge>
                    <Badge variant="outline" className="text-[11px]">
                      {QUALITY_REQUIREMENT_META[wl.qualityRequirement].label}
                    </Badge>
                  </div>
                  <p className="font-mono text-xs text-muted-foreground tabular-nums">
                    {formatCompactNumber(wl.monthlyRequests)} req/mo ·{" "}
                    {formatCompactNumber(wl.avgInputTokens)} in /{" "}
                    {formatCompactNumber(wl.avgOutputTokens)} out ·{" "}
                    {wl.repeatedPrefixPct}% cached prefix · {wl.batchEligiblePct}% batch
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-card px-3.5 py-2">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Current ({wl.currentModelName})
                    </p>
                    <p className="font-mono text-sm font-semibold text-foreground tabular-nums">
                      {formatUsdPrecise(wl.currentMonthlyCostUsd)}/mo
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-primary">
                      Recommended ({wl.recommendedModelName})
                    </p>
                    <p className="font-mono text-sm font-bold text-primary tabular-nums">
                      {formatUsdPrecise(wl.directOptimizedMonthlyCostUsd)}/mo
                    </p>
                  </div>
                  <Separator orientation="vertical" className="hidden h-7 sm:block" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Direct Save
                    </p>
                    <p className="font-mono text-sm font-bold text-primary tabular-nums">
                      {formatUsdPrecise(wl.directMonthlySavingsUsd)}/mo ({wl.directSavingsPct.toFixed(0)}%)
                    </p>
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 p-4 sm:p-5">
              {/* 1-sentence recommendation reason */}
              <div className="rounded-md border border-emerald-200/80 bg-emerald-50/40 px-3.5 py-2.5 text-xs text-emerald-950">
                <span className="font-semibold">Why this change: </span>
                {wl.recommendationReason}
              </div>

              {/* Engine notes & routing alternative */}
              {(wl.notes.length > 0 || wl.routingAlternative) && (
                <div className="space-y-1.5 text-xs text-muted-foreground">
                  {wl.notes.map((note) => (
                    <p key={note} className="flex items-start gap-1.5">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                      <span>{note}</span>
                    </p>
                  ))}
                  {wl.routingAlternative && (
                    <p className="flex items-start gap-1.5">
                      <GitBranch className="mt-0.5 h-3.5 w-3.5 shrink-0 text-stone-600" aria-hidden="true" />
                      <span>
                        <strong>Hybrid routing option:</strong> Route{" "}
                        {Math.round(wl.routingAlternative.easyTrafficShare * 100)}% easy requests to{" "}
                        <strong>{wl.routingAlternative.targetModelName}</strong> and keep{" "}
                        {Math.round(wl.routingAlternative.hardTrafficShare * 100)}% on{" "}
                        {wl.currentModelName} →{" "}
                        <span className="font-mono font-semibold text-foreground">
                          {formatUsdPrecise(wl.routingAlternative.monthlyCostUsd)}/mo
                        </span>{" "}
                        (saves{" "}
                        <span className="font-mono font-semibold text-primary">
                          {formatUsdPrecise(wl.routingAlternative.monthlySavingsVsCurrentUsd)}/mo
                        </span>
                        ). {wl.routingAlternative.rationale}
                      </span>
                    </p>
                  )}
                </div>
              )}

              {/* Top 3 Eligible Alternatives Table */}
              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Top {wl.topAlternatives.length} Eligible Model Options
                </h4>
                <div className="overflow-x-auto rounded-md border border-border">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/40">
                        <TableHead className="text-xs">Model &amp; Provider</TableHead>
                        <TableHead className="text-xs">Task Tier</TableHead>
                        <TableHead className="text-right text-xs">Base / mo</TableHead>
                        <TableHead className="text-right text-xs">Optimized / mo</TableHead>
                        <TableHead className="text-right text-xs">Monthly Delta</TableHead>
                        <TableHead className="text-xs">Trade-off &amp; Sources</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {wl.topAlternatives.map((alt) => (
                        <TableRow
                          key={alt.modelId}
                          className={alt.isRecommended ? "bg-emerald-50/35" : undefined}
                        >
                          <TableCell className="align-top text-xs">
                            <div className="font-semibold text-foreground">
                              {alt.modelName}
                            </div>
                            <div className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                              <span>{PROVIDERS[alt.provider].name}</span>
                              {alt.isRecommended && (
                                <Badge className="h-4 px-1.5 text-[10px]">
                                  Recommended
                                </Badge>
                              )}
                              {alt.isCurrentModel && (
                                <Badge variant="outline" className="h-4 px-1.5 text-[10px]">
                                  Current
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="align-top">
                            <Badge
                              variant="outline"
                              className={`text-[10px] capitalize ${qualityBadgeClass(alt.taskQualityTier)}`}
                            >
                              {alt.taskQualityTier}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right align-top font-mono text-xs tabular-nums">
                            {formatUsdPrecise(alt.unoptimizedMonthlyCostUsd)}
                          </TableCell>
                          <TableCell className="text-right align-top font-mono text-xs font-semibold tabular-nums">
                            {formatUsdPrecise(alt.optimizedMonthlyCostUsd)}
                          </TableCell>
                          <TableCell className="text-right align-top font-mono text-xs font-semibold tabular-nums">
                            <span
                              className={
                                alt.monthlySavingsUsd >= 0
                                  ? "text-primary"
                                  : "text-destructive"
                              }
                            >
                              {alt.monthlySavingsUsd >= 0
                                ? `-${formatUsdPrecise(alt.monthlySavingsUsd)}`
                                : `+${formatUsdPrecise(Math.abs(alt.monthlySavingsUsd))}`}
                            </span>
                          </TableCell>
                          <TableCell className="max-w-xs align-top text-[11px] text-muted-foreground">
                            <p className="leading-relaxed">{alt.tradeOff}</p>
                            <div className="mt-1 flex items-center gap-3">
                              <a
                                href={alt.pricingUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 font-medium text-foreground underline-offset-2 hover:text-primary hover:underline"
                              >
                                Pricing
                                <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                              </a>
                              <a
                                href={alt.evidenceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-0.5 font-medium text-foreground underline-offset-2 hover:text-primary hover:underline"
                              >
                                Evidence
                                <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
                              </a>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Assumptions & Methodology */}
      <Card className="border-border bg-muted/25 shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            Calculation Assumptions &amp; Verified Sources
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted-foreground">
            {report.engineAssumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </section>
  );
}
