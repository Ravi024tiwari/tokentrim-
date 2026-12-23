"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Check, Copy, ExternalLink, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { analyzeWorkloads, type AggregateOptimizationReport } from "@/lib/engine";
import {
  analyzeWorkloadsSchema,
  type InferredFieldName,
  type LeadIntentType,
  type NormalizedIntakeWorkload,
  type WorkloadLineInput,
} from "@/lib/schemas";
import { PlainEnglishIntake } from "./PlainEnglishIntake";
import { WORKLOAD_PRESETS } from "./presets";
import type { InferredFieldsByWorkloadId } from "./types";

const WorkloadForm = dynamic(
  () => import("./WorkloadForm").then((mod) => mod.WorkloadForm),
  {
    loading: () => (
      <div className="rounded-lg border border-border bg-card p-6 text-xs text-muted-foreground">
        Loading workload configuration editor...
      </div>
    ),
  },
);

const ResultsDashboard = dynamic(
  () =>
    import("@/components/results/ResultsDashboard").then(
      (mod) => mod.ResultsDashboard,
    ),
  {
    loading: () => (
      <div className="rounded-lg border border-border bg-card p-6 text-xs text-muted-foreground">
        Rendering optimization breakdown...
      </div>
    ),
  },
);

const SaveLeadDialog = dynamic(
  () => import("./SaveLeadDialog").then((mod) => mod.SaveLeadDialog),
  { ssr: false },
);

const STORAGE_KEY = "tokentrim:draft:v1";

interface PersistedDraft {
  plainEnglishText: string;
  workloads: WorkloadLineInput[];
  inferredMap: InferredFieldsByWorkloadId;
}

const DEFAULT_PRESET = WORKLOAD_PRESETS[0];

export function TokenTrimWorkspace() {
  const [plainEnglishText, setPlainEnglishText] = useState<string>(
    DEFAULT_PRESET.plainEnglish,
  );
  const [externalWorkloads, setExternalWorkloads] = useState<WorkloadLineInput[]>(
    DEFAULT_PRESET.workloads,
  );
  const [formRevision, setFormRevision] = useState(0);
  const [inferredMap, setInferredMap] = useState<InferredFieldsByWorkloadId>({});
  const [needsReviewBanner, setNeedsReviewBanner] = useState(false);
  const [report, setReport] = useState<AggregateOptimizationReport | null>(null);
  const [analyzedWorkloads, setAnalyzedWorkloads] = useState<WorkloadLineInput[]>(
    DEFAULT_PRESET.workloads,
  );
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const [transitionDir, setTransitionDir] = useState<"forward" | "back">("forward");
  const [stepperError, setStepperError] = useState<string | null>(null);

  // Share & Lead capture state
  const [savedReport, setSavedReport] = useState<{
    slug: string;
    reportPath: string;
    reportUrl: string;
  } | null>(null);
  const [isCreatingShare, setIsCreatingShare] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [leadDialogOpen, setLeadDialogOpen] = useState(false);
  const [leadIntent, setLeadIntent] = useState<LeadIntentType>("save_report");

  const hydratedRef = useRef(false);
  const draftWorkloadsRef = useRef<WorkloadLineInput[]>(DEFAULT_PRESET.workloads);
  const workspaceTopRef = useRef<HTMLDivElement>(null);

  const persistDraft = useCallback(
    (
      nextText: string,
      nextWorkloads: WorkloadLineInput[],
      nextInferred: InferredFieldsByWorkloadId,
    ) => {
      if (!hydratedRef.current) return;
      try {
        const payload: PersistedDraft = {
          plainEnglishText: nextText,
          workloads: nextWorkloads,
          inferredMap: nextInferred,
        };
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
    },
    [],
  );

  // Restore saved unfinished form state from localStorage after mount
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedDraft>;
        const validWorkloads = analyzeWorkloadsSchema.safeParse({
          workloads: parsed.workloads,
        });
        if (validWorkloads.success) {
          queueMicrotask(() => {
            if (typeof parsed.plainEnglishText === "string") {
              setPlainEnglishText(parsed.plainEnglishText);
            }
            draftWorkloadsRef.current = validWorkloads.data.workloads;
            setExternalWorkloads(validWorkloads.data.workloads);
            setFormRevision((r) => r + 1);
            if (parsed.inferredMap && typeof parsed.inferredMap === "object") {
              setInferredMap(parsed.inferredMap);
            }
          });
        }
      }
    } catch {
      // Ignore corrupt localStorage entries
    } finally {
      hydratedRef.current = true;
    }
  }, []);

  // Persist plain-English text or inferredMap changes cleanly
  useEffect(() => {
    persistDraft(plainEnglishText, draftWorkloadsRef.current, inferredMap);
  }, [plainEnglishText, inferredMap, persistDraft]);

  const scrollWorkspaceIntoView = useCallback(() => {
    workspaceTopRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, []);

  const goToStep = useCallback(
    (nextStep: 1 | 2 | 3) => {
      setStepperError(null);
      if (nextStep === 3) {
        const validation = analyzeWorkloadsSchema.safeParse({
          workloads: draftWorkloadsRef.current,
        });
        if (!validation.success) {
          setTransitionDir(activeStep === 1 ? "forward" : "back");
          setActiveStep(2);
          setExternalWorkloads(draftWorkloadsRef.current);
          setFormRevision((r) => r + 1);
          setStepperError(
            validation.error.issues[0]?.message ??
              "Please fix the highlighted workload fields before generating your report.",
          );
          setTimeout(scrollWorkspaceIntoView, 40);
          return;
        }
        const computed = analyzeWorkloads(validation.data.workloads);
        setAnalyzedWorkloads(validation.data.workloads);
        setReport(computed);
        setNeedsReviewBanner(false);
        setSavedReport(null);
        setShareError(null);
      }

      setTransitionDir(nextStep >= activeStep ? "forward" : "back");
      setActiveStep(nextStep);
      if (nextStep === 2) {
        setExternalWorkloads(draftWorkloadsRef.current);
        setFormRevision((r) => r + 1);
      }
      setTimeout(scrollWorkspaceIntoView, 40);
    },
    [activeStep, scrollWorkspaceIntoView],
  );

  const handleWorkloadsChange = useCallback(
    (next: WorkloadLineInput[]) => {
      draftWorkloadsRef.current = next;
      persistDraft(plainEnglishText, next, inferredMap);
    },
    [plainEnglishText, inferredMap, persistDraft],
  );

  const handleClearInferredField = useCallback(
    (workloadId: string, field: InferredFieldName) => {
      setInferredMap((prev) => {
        const current = prev[workloadId];
        if (!current || !current.fields.includes(field)) return prev;
        const remaining = current.fields.filter((f) => f !== field);
        if (remaining.length === 0) {
          const copy = { ...prev };
          delete copy[workloadId];
          return copy;
        }
        return {
          ...prev,
          [workloadId]: {
            ...current,
            fields: remaining,
          },
        };
      });
    },
    [],
  );

  function handleExtractedWorkloads(extracted: NormalizedIntakeWorkload[]) {
    const nextInferred: InferredFieldsByWorkloadId = {};
    const cleanWorkloads: WorkloadLineInput[] = extracted.map((item) => {
      if (item.inferredFields.length > 0 || item.assumptionsNote) {
        nextInferred[item.id] = {
          fields: item.inferredFields,
          assumptionsNote: item.assumptionsNote,
        };
      }
      return {
        id: item.id,
        name: item.name,
        provider: item.provider,
        modelId: item.modelId,
        monthlyRequests: item.monthlyRequests,
        avgInputTokens: item.avgInputTokens,
        avgOutputTokens: item.avgOutputTokens,
        taskType: item.taskType,
        qualityRequirement: item.qualityRequirement,
        repeatedPrefixPct: item.repeatedPrefixPct,
        batchEligiblePct: item.batchEligiblePct,
      };
    });

    draftWorkloadsRef.current = cleanWorkloads;
    setExternalWorkloads(cleanWorkloads);
    setFormRevision((r) => r + 1);
    setInferredMap(nextInferred);
    setNeedsReviewBanner(true);
    setReport(null);
    setSavedReport(null);
    setShareError(null);
    setTransitionDir("forward");
    setActiveStep(2);
    setTimeout(scrollWorkspaceIntoView, 40);
  }

  function handleLoadPreset(presetId: string) {
    const preset = WORKLOAD_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    draftWorkloadsRef.current = preset.workloads;
    setPlainEnglishText(preset.plainEnglish);
    setExternalWorkloads(preset.workloads);
    setFormRevision((r) => r + 1);
    setInferredMap({});
    setNeedsReviewBanner(false);
    setReport(null);
    setSavedReport(null);
    setShareError(null);
    setStepperError(null);
    setTransitionDir("forward");
    setActiveStep(2);
    setTimeout(scrollWorkspaceIntoView, 40);
  }

  function handleResetDefaults() {
    draftWorkloadsRef.current = DEFAULT_PRESET.workloads;
    setPlainEnglishText(DEFAULT_PRESET.plainEnglish);
    setExternalWorkloads(DEFAULT_PRESET.workloads);
    setFormRevision((r) => r + 1);
    setInferredMap({});
    setNeedsReviewBanner(false);
    setReport(null);
    setSavedReport(null);
    setShareError(null);
    setTransitionDir("back");
    setActiveStep(1);
    setStepperError(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setTimeout(scrollWorkspaceIntoView, 40);
  }

  function handleCalculate(validWorkloads: WorkloadLineInput[]) {
    draftWorkloadsRef.current = validWorkloads;
    persistDraft(plainEnglishText, validWorkloads, inferredMap);
    const computed = analyzeWorkloads(validWorkloads);
    setAnalyzedWorkloads(validWorkloads);
    setReport(computed);
    setSavedReport(null);
    setShareError(null);
    setStepperError(null);
    setTransitionDir("forward");
    setActiveStep(3);
    setTimeout(scrollWorkspaceIntoView, 40);
  }

  async function handleCreatePublicShareLink() {
    if (savedReport) {
      try {
        await navigator.clipboard.writeText(savedReport.reportUrl);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2000);
      } catch {
        // Ignore clipboard denial
      }
      return;
    }

    setIsCreatingShare(true);
    setShareError(null);
    try {
      const response = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workloads: analyzedWorkloads }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        slug?: string;
        reportPath?: string;
        reportUrl?: string;
        message?: string;
      };

      if (!response.ok || !data.ok || !data.slug || !data.reportUrl) {
        setShareError(data.message ?? "Could not create shareable link.");
        return;
      }

      setSavedReport({
        slug: data.slug,
        reportPath: data.reportPath ?? `/report/${data.slug}`,
        reportUrl: data.reportUrl,
      });

      try {
        await navigator.clipboard.writeText(data.reportUrl);
        setCopiedShare(true);
        setTimeout(() => setCopiedShare(false), 2000);
      } catch {
        // Clipboard optional
      }
    } catch {
      setShareError("Network error while creating public report URL.");
    } finally {
      setIsCreatingShare(false);
    }
  }

  function openLeadDialog(intent: LeadIntentType) {
    setLeadIntent(intent);
    setLeadDialogOpen(true);
  }

  const steps: Array<{
    id: 1 | 2 | 3;
    shortLabel: string;
    label: string;
    enabled: boolean;
  }> = [
    { id: 1, shortLabel: "Describe", label: "Describe Stack", enabled: true },
    { id: 2, shortLabel: "Workloads", label: "Configure & Review", enabled: true },
    {
      id: 3,
      shortLabel: "Report",
      label: "Optimization Report",
      enabled: true,
    },
  ];

  const animationClass =
    transitionDir === "back" ? "screen-enter-back" : "screen-enter-forward";

  return (
    <div ref={workspaceTopRef} className="scroll-mt-20 space-y-6">
      {/* Responsive 3-Step Animated Screen Switcher */}
      <nav
        aria-label="Optimization workflow steps"
        className="grid grid-cols-3 gap-1.5 rounded-xl border border-border bg-card p-1.5 shadow-xs sm:gap-2 sm:p-2"
      >
        {steps.map((step) => {
          const isCurrent = activeStep === step.id;
          const isDone =
            (step.id === 1 && activeStep > 1) ||
            (step.id === 2 && activeStep === 3) ||
            (step.id === 3 && Boolean(report));

          return (
            <button
              key={step.id}
              type="button"
              disabled={!step.enabled}
              onClick={() => {
                if (!step.enabled || isCurrent) return;
                goToStep(step.id);
              }}
              aria-current={isCurrent ? "step" : undefined}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-center text-xs font-medium transition-all duration-200 sm:justify-start sm:gap-2.5 sm:px-3.5 ${
                isCurrent
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : step.enabled
                    ? "bg-muted/45 text-foreground hover:bg-muted active:scale-[0.99]"
                    : "cursor-not-allowed bg-transparent text-muted-foreground/55"
              }`}
            >
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-colors ${
                  isCurrent
                    ? "bg-white/20 text-white"
                    : isDone
                      ? "bg-emerald-100 text-emerald-900"
                      : "bg-border/80 text-muted-foreground"
                }`}
              >
                {isDone && !isCurrent ? (
                  <Check className="h-3 w-3" aria-hidden="true" />
                ) : (
                  step.id
                )}
              </span>
              <span className="truncate sm:hidden">{step.shortLabel}</span>
              <span className="hidden truncate sm:inline">{step.label}</span>
            </button>
          );
        })}
      </nav>

      {stepperError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive"
        >
          {stepperError}
        </div>
      )}

      {/* Active Screen Container with Directional Smooth Animation */}
      <div key={activeStep} className={animationClass}>
        {activeStep === 1 && (
          <PlainEnglishIntake
            value={plainEnglishText}
            onChange={setPlainEnglishText}
            onExtracted={handleExtractedWorkloads}
            onLoadPreset={handleLoadPreset}
            onSkipToManual={() => goToStep(2)}
          />
        )}

        {activeStep === 2 && (
          <WorkloadForm
            workloads={externalWorkloads}
            formRevision={formRevision}
            inferredMap={inferredMap}
            needsReviewBanner={needsReviewBanner}
            onWorkloadsChange={handleWorkloadsChange}
            onClearInferredField={handleClearInferredField}
            onConfirmReview={() => setNeedsReviewBanner(false)}
            onResetDefaults={handleResetDefaults}
            onBackToIntake={() => goToStep(1)}
            onCalculate={handleCalculate}
          />
        )}

        {activeStep === 3 && report && (
          <div className="space-y-4">
            {isCreatingShare && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-md border border-border bg-card px-4 py-2.5 text-xs text-muted-foreground"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" aria-hidden="true" />
                Generating public anonymized report URL...
              </div>
            )}

            {shareError && (
              <div
                role="alert"
                className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-2.5 text-xs font-medium text-destructive"
              >
                {shareError}
              </div>
            )}

            {savedReport && (
              <div
                role="status"
                className="animate-in fade-in slide-in-from-top-2 duration-200 flex flex-col justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50/75 px-4 py-3 text-xs text-emerald-950 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold">
                    Public Shareable Report Ready (PII stripped)
                  </p>
                  <p className="truncate font-mono text-[11px] text-emerald-900">
                    {savedReport.reportUrl}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleCreatePublicShareLink}
                    className="h-8 gap-1 bg-white text-xs"
                  >
                    {copiedShare ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy Link
                      </>
                    )}
                  </Button>
                  <Button asChild size="sm" className="h-8 gap-1 text-xs">
                    <Link href={savedReport.reportPath}>
                      Open
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
            )}

            <ResultsDashboard
              report={report}
              onEditWorkloadsClick={() => goToStep(2)}
              onSaveReportClick={() => openLeadDialog("save_report")}
              onBookCallClick={() => openLeadDialog("meterline_consultation")}
              onPriceDropAlertClick={() => openLeadDialog("price_drop_alert")}
              onShareClick={handleCreatePublicShareLink}
            />
          </div>
        )}
      </div>

      {leadDialogOpen && (
        <SaveLeadDialog
          open={leadDialogOpen}
          intentType={leadIntent}
          workloads={analyzedWorkloads}
          existingSlug={savedReport?.slug ?? null}
          onOpenChange={setLeadDialogOpen}
          onSaved={(slug, reportUrl) => {
            setSavedReport({
              slug,
              reportPath: `/report/${slug}`,
              reportUrl,
            });
          }}
        />
      )}
    </div>
  );
}
