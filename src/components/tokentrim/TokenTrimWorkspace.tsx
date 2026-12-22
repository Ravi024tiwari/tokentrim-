"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { analyzeWorkloads, type AggregateOptimizationReport } from "@/lib/engine";
import {
  analyzeWorkloadsSchema,
  type InferredFieldName,
  type NormalizedIntakeWorkload,
  type WorkloadLineInput,
} from "@/lib/schemas";
import { ResultsDashboard } from "@/components/results/ResultsDashboard";
import { PlainEnglishIntake } from "./PlainEnglishIntake";
import { WORKLOAD_PRESETS } from "./presets";
import type { InferredFieldsByWorkloadId } from "./types";
import { WorkloadForm } from "./WorkloadForm";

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
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);
  const [transitionDir, setTransitionDir] = useState<"forward" | "back">("forward");
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [stepperError, setStepperError] = useState<string | null>(null);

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
        setReport(computed);
        setNeedsReviewBanner(false);
        setActionNotice(null);
      }

      setTransitionDir(nextStep >= activeStep ? "forward" : "back");
      setActiveStep(nextStep);
      // Sync latest draft into externalWorkloads when navigating back to form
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
    setTransitionDir("back");
    setActiveStep(1);
    setActionNotice(null);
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
    setReport(computed);
    setActionNotice(null);
    setStepperError(null);
    setTransitionDir("forward");
    setActiveStep(3);
    setTimeout(scrollWorkspaceIntoView, 40);
  }

  function handleDay5ActionPreview(kind: string) {
    setActionNotice(
      `${kind} will connect to persistent report links & Resend email delivery in Day 5.`,
    );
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
            {actionNotice && (
              <div
                role="status"
                className="animate-in fade-in slide-in-from-top-2 duration-200 rounded-md border border-primary/30 bg-emerald-50/70 px-4 py-2.5 text-xs font-medium text-emerald-950"
              >
                {actionNotice}
              </div>
            )}
            <ResultsDashboard
              report={report}
              onEditWorkloadsClick={() => goToStep(2)}
              onSaveReportClick={() => handleDay5ActionPreview("Email & Save Report")}
              onBookCallClick={() =>
                handleDay5ActionPreview("Meterline Consultation Booking")
              }
              onPriceDropAlertClick={() =>
                handleDay5ActionPreview("Price-Drop Alert Signup")
              }
              onShareClick={() =>
                handleDay5ActionPreview("Public Share URL & Dynamic OG Card")
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
