"use client";

import { useEffect, useRef } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  useFieldArray,
  useForm,
  useWatch,
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";
import {
  ArrowLeft,
  Calculator,
  Copy,
  Info,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MODEL_CATALOG,
  PROVIDER_LIST,
  getModelById,
  getModelsByProvider,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
} from "@/lib/catalog";
import { getEffectiveRates } from "@/lib/engine";
import {
  analyzeWorkloadsSchema,
  type AnalyzeWorkloadsInput,
  type InferredFieldName,
  type WorkloadLineInput,
} from "@/lib/schemas";
import { createEmptyWorkload } from "./presets";
import {
  QUALITY_REQUIREMENT_META,
  TASK_TYPE_LABELS,
  formatUsdPrecise,
  type InferredFieldsByWorkloadId,
} from "./types";

interface WorkloadFormProps {
  workloads: WorkloadLineInput[];
  formRevision: number;
  inferredMap: InferredFieldsByWorkloadId;
  needsReviewBanner: boolean;
  onWorkloadsChange: (workloads: WorkloadLineInput[]) => void;
  onClearInferredField: (workloadId: string, field: InferredFieldName) => void;
  onConfirmReview: () => void;
  onResetDefaults: () => void;
  onBackToIntake?: () => void;
  onCalculate: (workloads: WorkloadLineInput[]) => void;
}

function InferredTag({
  workloadId,
  field,
  inferredMap,
}: {
  workloadId: string;
  field: InferredFieldName;
  inferredMap: InferredFieldsByWorkloadId;
}) {
  const isInferred = inferredMap[workloadId]?.fields.includes(field);
  if (!isInferred) return null;
  return (
    <Badge
      variant="outline"
      className="ml-1.5 border-amber-300 bg-amber-50 px-1.5 py-0 text-[10px] font-medium text-amber-800"
    >
      Inferred
    </Badge>
  );
}

interface WorkloadRowCardProps {
  index: number;
  totalLines: number;
  control: Control<AnalyzeWorkloadsInput>;
  register: UseFormRegister<AnalyzeWorkloadsInput>;
  setValue: UseFormSetValue<AnalyzeWorkloadsInput>;
  errors?: FieldErrors<WorkloadLineInput>;
  inferredMap: InferredFieldsByWorkloadId;
  onClearInferredField: (workloadId: string, field: InferredFieldName) => void;
  onDuplicate: (line: WorkloadLineInput) => void;
  onRemove: (index: number) => void;
}

function WorkloadRowCard({
  index,
  totalLines,
  control,
  register,
  setValue,
  errors,
  inferredMap,
  onClearInferredField,
  onDuplicate,
  onRemove,
}: WorkloadRowCardProps) {
  const line = useWatch({
    control,
    name: `workloads.${index}`,
  });

  if (!line) return null;

  const providerModels = getModelsByProvider(line.provider);
  const selectedModel = getModelById(line.modelId);
  const meta = inferredMap[line.id];
  const repeatedTokensEstimate = Math.round(
    (line.avgInputTokens || 0) * ((line.repeatedPrefixPct || 0) / 100),
  );
  const lineMonthlyUsd = (() => {
    if (!selectedModel) return 0;
    const reqs = Number(line.monthlyRequests) || 0;
    const inTok = Number(line.avgInputTokens) || 0;
    const outTok = Number(line.avgOutputTokens) || 0;
    if (reqs <= 0 || inTok <= 0) return 0;
    const rates = getEffectiveRates(selectedModel, inTok);
    return (
      ((reqs * inTok) / 1_000_000) * rates.inputPer1M +
      ((reqs * outTok) / 1_000_000) * rates.outputPer1M
    );
  })();

  function handleProviderChange(nextProvider: ProviderId) {
    const models = getModelsByProvider(nextProvider);
    const defaultModel =
      models.find((m) => m.tier === "mid_tier") ?? models[0];

    setValue(`workloads.${index}.provider`, nextProvider, {
      shouldValidate: true,
      shouldDirty: true,
    });
    if (defaultModel) {
      setValue(`workloads.${index}.modelId`, defaultModel.id, {
        shouldValidate: true,
        shouldDirty: true,
      });
    }
    onClearInferredField(line.id, "provider");
    onClearInferredField(line.id, "modelId");
  }

  return (
    <Card className="interactive-card border-border bg-card shadow-xs">
      <CardHeader className="border-b border-border/70 bg-muted/30 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-foreground font-mono text-xs font-semibold text-background">
              {index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <Label htmlFor={`wl-name-${index}`} className="sr-only">
                Workload {index + 1} name
              </Label>
              <Input
                id={`wl-name-${index}`}
                {...register(`workloads.${index}.name`)}
                className="h-8 max-w-xs border-transparent bg-transparent px-1.5 text-sm font-semibold shadow-none hover:border-border focus-visible:border-ring focus-visible:bg-card"
                placeholder="e.g. Support Bot"
              />
            </div>
            {meta && meta.fields.length > 0 && (
              <Badge
                variant="outline"
                className="border-amber-300 bg-amber-50 text-[11px] font-medium text-amber-900"
              >
                {meta.fields.length} inferred field{meta.fields.length > 1 ? "s" : ""}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <Badge
              variant="secondary"
              className="font-mono text-[11px] font-semibold tabular-nums"
            >
              {formatUsdPrecise(lineMonthlyUsd)}/mo
            </Badge>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground"
              onClick={() => onDuplicate(line)}
              aria-label={`Duplicate ${line.name}`}
            >
              <Copy className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Duplicate</span>
            </Button>
            {totalLines > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                onClick={() => onRemove(index)}
                aria-label={`Remove ${line.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>

        {meta?.assumptionsNote && (
          <p className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-900">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
            <span>{meta.assumptionsNote}</span>
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        {errors?.name?.message && (
          <p className="text-xs font-medium text-destructive">{errors.name.message}</p>
        )}

        {/* Row 1: Provider & Model */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`wl-provider-${index}`} className="text-xs font-medium">
              Current LLM Provider
              <InferredTag workloadId={line.id} field="provider" inferredMap={inferredMap} />
            </Label>
            <Select
              value={line.provider}
              onValueChange={(val) => handleProviderChange(val as ProviderId)}
            >
              <SelectTrigger id={`wl-provider-${index}`} className="w-full bg-background/50">
                <SelectValue placeholder="Select provider" />
              </SelectTrigger>
              <SelectContent>
                {PROVIDER_LIST.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`wl-model-${index}`} className="text-xs font-medium">
              Current Model
              <InferredTag workloadId={line.id} field="modelId" inferredMap={inferredMap} />
            </Label>
            <Select
              value={line.modelId}
              onValueChange={(val) => {
                setValue(`workloads.${index}.modelId`, val, {
                  shouldValidate: true,
                  shouldDirty: true,
                });
                onClearInferredField(line.id, "modelId");
              }}
            >
              <SelectTrigger id={`wl-model-${index}`} className="w-full bg-background/50">
                <SelectValue placeholder="Select model" />
              </SelectTrigger>
              <SelectContent>
                {providerModels.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    <span className="font-medium">{m.name}</span>
                    <span className="ml-2 font-mono text-[11px] text-muted-foreground">
                      (${m.inputPricePer1M.toFixed(2)} / ${m.outputPricePer1M.toFixed(2)} per 1M)
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedModel && (
              <p className="font-mono text-[11px] text-muted-foreground">
                Context: {selectedModel.contextWindowTokens.toLocaleString("en-US")} tokens ·{" "}
                {selectedModel.caching.supported ? "Caching supported" : "No cache discount"}
              </p>
            )}
            {errors?.modelId?.message && (
              <p className="text-xs font-medium text-destructive">{errors.modelId.message}</p>
            )}
          </div>
        </div>

        {/* Row 2: Volume & Tokens */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor={`wl-reqs-${index}`} className="text-xs font-medium">
              Monthly API Requests
              <InferredTag
                workloadId={line.id}
                field="monthlyRequests"
                inferredMap={inferredMap}
              />
            </Label>
            <Input
              id={`wl-reqs-${index}`}
              type="number"
              min={1}
              step={1}
              {...register(`workloads.${index}.monthlyRequests`, {
                valueAsNumber: true,
                onChange: () => onClearInferredField(line.id, "monthlyRequests"),
              })}
              className="font-mono tabular-nums"
            />
            {errors?.monthlyRequests?.message && (
              <p className="text-xs font-medium text-destructive">
                {errors.monthlyRequests.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`wl-in-${index}`} className="text-xs font-medium">
              Avg Input Tokens / Req
              <InferredTag
                workloadId={line.id}
                field="avgInputTokens"
                inferredMap={inferredMap}
              />
            </Label>
            <Input
              id={`wl-in-${index}`}
              type="number"
              min={1}
              step={1}
              {...register(`workloads.${index}.avgInputTokens`, {
                valueAsNumber: true,
                onChange: () => onClearInferredField(line.id, "avgInputTokens"),
              })}
              className="font-mono tabular-nums"
            />
            {errors?.avgInputTokens?.message && (
              <p className="text-xs font-medium text-destructive">
                {errors.avgInputTokens.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`wl-out-${index}`} className="text-xs font-medium">
              Avg Output Tokens / Req
              <InferredTag
                workloadId={line.id}
                field="avgOutputTokens"
                inferredMap={inferredMap}
              />
            </Label>
            <Input
              id={`wl-out-${index}`}
              type="number"
              min={0}
              step={1}
              {...register(`workloads.${index}.avgOutputTokens`, {
                valueAsNumber: true,
                onChange: () => onClearInferredField(line.id, "avgOutputTokens"),
              })}
              className="font-mono tabular-nums"
            />
            {errors?.avgOutputTokens?.message && (
              <p className="text-xs font-medium text-destructive">
                {errors.avgOutputTokens.message}
              </p>
            )}
          </div>
        </div>

        {/* Row 3: Task Type & Quality Requirement */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor={`wl-task-${index}`} className="text-xs font-medium">
              Task Type
              <InferredTag workloadId={line.id} field="taskType" inferredMap={inferredMap} />
            </Label>
            <Select
              value={line.taskType}
              onValueChange={(val) => {
                setValue(`workloads.${index}.taskType`, val as TaskType, {
                  shouldValidate: true,
                  shouldDirty: true,
                });
                onClearInferredField(line.id, "taskType");
              }}
            >
              <SelectTrigger id={`wl-task-${index}`} className="w-full bg-background/50">
                <SelectValue placeholder="Select task type" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map((task) => (
                  <SelectItem key={task} value={task}>
                    {TASK_TYPE_LABELS[task]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor={`wl-quality-${index}`} className="text-xs font-medium">
              Quality Requirement
              <InferredTag
                workloadId={line.id}
                field="qualityRequirement"
                inferredMap={inferredMap}
              />
            </Label>
            <Select
              value={line.qualityRequirement}
              onValueChange={(val) => {
                setValue(
                  `workloads.${index}.qualityRequirement`,
                  val as QualityRequirement,
                  { shouldValidate: true, shouldDirty: true },
                );
                onClearInferredField(line.id, "qualityRequirement");
              }}
            >
              <SelectTrigger id={`wl-quality-${index}`} className="w-full bg-background/50">
                <SelectValue placeholder="Select quality bar" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(QUALITY_REQUIREMENT_META) as QualityRequirement[]).map(
                  (q) => (
                    <SelectItem key={q} value={q}>
                      <span>{QUALITY_REQUIREMENT_META[q].label}</span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        — {QUALITY_REQUIREMENT_META[q].hint}
                      </span>
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Row 4: Caching & Batch Sliders */}
        <div className="grid grid-cols-1 gap-4 rounded-lg border border-border/80 bg-muted/25 p-3.5 md:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`wl-prefix-${index}`} className="text-xs font-medium">
                Repeated Prefix % (Prompt Caching)
                <InferredTag
                  workloadId={line.id}
                  field="repeatedPrefixPct"
                  inferredMap={inferredMap}
                />
              </Label>
              <span className="font-mono text-xs font-semibold tabular-nums">
                {line.repeatedPrefixPct ?? 0}%
              </span>
            </div>
            <input
              id={`wl-prefix-${index}`}
              type="range"
              min={0}
              max={100}
              step={5}
              value={line.repeatedPrefixPct ?? 0}
              onChange={(e) => {
                setValue(
                  `workloads.${index}.repeatedPrefixPct`,
                  Number(e.target.value),
                  { shouldValidate: true, shouldDirty: true },
                );
                onClearInferredField(line.id, "repeatedPrefixPct");
              }}
              className="h-2 w-full cursor-pointer accent-primary"
            />
            <p className="text-[11px] text-muted-foreground">
              System prompt / shared context (~
              <span className="font-mono tabular-nums">
                {repeatedTokensEstimate.toLocaleString("en-US")}
              </span>{" "}
              tokens/req; most providers require &ge; 1,024 tokens).
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`wl-batch-${index}`} className="text-xs font-medium">
                24h Batch-Eligible Traffic %
                <InferredTag
                  workloadId={line.id}
                  field="batchEligiblePct"
                  inferredMap={inferredMap}
                />
              </Label>
              <span className="font-mono text-xs font-semibold tabular-nums">
                {line.batchEligiblePct ?? 0}%
              </span>
            </div>
            <input
              id={`wl-batch-${index}`}
              type="range"
              min={0}
              max={100}
              step={5}
              value={line.batchEligiblePct ?? 0}
              onChange={(e) => {
                setValue(
                  `workloads.${index}.batchEligiblePct`,
                  Number(e.target.value),
                  { shouldValidate: true, shouldDirty: true },
                );
                onClearInferredField(line.id, "batchEligiblePct");
              }}
              className="h-2 w-full cursor-pointer accent-primary"
            />
            <p className="text-[11px] text-muted-foreground">
              Share of requests that can wait up to 24h for async batch or off-peak discounts.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function WorkloadForm({
  workloads,
  formRevision,
  inferredMap,
  needsReviewBanner,
  onWorkloadsChange,
  onClearInferredField,
  onConfirmReview,
  onResetDefaults,
  onBackToIntake,
  onCalculate,
}: WorkloadFormProps) {
  const {
    control,
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<AnalyzeWorkloadsInput>({
    resolver: zodResolver(analyzeWorkloadsSchema),
    defaultValues: { workloads },
    mode: "onChange",
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: "workloads",
  });

  const lastRevisionRef = useRef(formRevision);

  // Only reset RHF when parent loads an external preset, AI extraction, or saved draft
  useEffect(() => {
    if (formRevision !== lastRevisionRef.current) {
      lastRevisionRef.current = formRevision;
      reset({ workloads });
    }
  }, [formRevision, workloads, reset]);

  const watchedWorkloads = useWatch({ control, name: "workloads" });

  // Sync manual form edits back to parent for localStorage persistence
  useEffect(() => {
    if (watchedWorkloads && watchedWorkloads.length > 0) {
      onWorkloadsChange(watchedWorkloads);
    }
  }, [watchedWorkloads, onWorkloadsChange]);

  function handleAddWorkload() {
    if (fields.length >= 20) return;
    append(createEmptyWorkload(fields.length + 1));
  }

  function handleDuplicateWorkload(source: WorkloadLineInput) {
    if (fields.length >= 20) return;
    append({
      ...source,
      id: `wl-${Date.now()}-${fields.length + 1}`,
      name: `${source.name} (Copy)`,
    });
  }

  const onValidSubmit = handleSubmit((data) => {
    onConfirmReview();
    onCalculate(data.workloads);
  });

  const catalogCount = MODEL_CATALOG.length;

  const liveBaselineMonthlyUsd = (watchedWorkloads ?? workloads).reduce(
    (sum, item) => {
      const spec = getModelById(item?.modelId);
      if (!spec) return sum;
      const reqs = Number(item.monthlyRequests) || 0;
      const inTok = Number(item.avgInputTokens) || 0;
      const outTok = Number(item.avgOutputTokens) || 0;
      if (reqs <= 0 || inTok <= 0) return sum;
      const rates = getEffectiveRates(spec, inTok);
      return (
        sum +
        ((reqs * inTok) / 1_000_000) * rates.inputPer1M +
        ((reqs * outTok) / 1_000_000) * rates.outputPer1M
      );
    },
    0,
  );

  return (
    <section id="manual-workloads" aria-labelledby="workloads-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="workloads-heading" className="text-lg font-semibold tracking-tight">
            Step 2 · Review &amp; Configure Workload Lines
          </h2>
          <p className="text-xs text-muted-foreground">
            Changes auto-save in your browser across reloads · Comparing {catalogCount} verified models across 6 providers.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetDefaults}
            className="h-8 gap-1.5 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleAddWorkload}
            disabled={fields.length >= 20}
            className="h-8 gap-1.5 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Workload Line
          </Button>
        </div>
      </div>

      {needsReviewBanner && (
        <Alert className="border-amber-300 bg-amber-50/90 text-amber-950">
          <Info className="h-4 w-4 text-amber-700" aria-hidden="true" />
          <AlertTitle className="text-xs font-semibold">
            Review Inferred Estimates Before Calculating
          </AlertTitle>
          <AlertDescription className="text-xs text-amber-900">
            Fields marked with an amber <strong>Inferred</strong> badge were estimated from your plain-English description. Verify or tweak any values below, then click <strong>Calculate Optimization</strong>.
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={onValidSubmit} className="space-y-4" noValidate>
        <div className="space-y-4">
          {fields.map((fieldItem, idx) => (
            <WorkloadRowCard
              key={fieldItem.id}
              index={idx}
              totalLines={fields.length}
              control={control}
              register={register}
              setValue={setValue}
              errors={errors.workloads?.[idx]}
              inferredMap={inferredMap}
              onClearInferredField={onClearInferredField}
              onDuplicate={handleDuplicateWorkload}
              onRemove={(i) => remove(i)}
            />
          ))}
        </div>

        {errors.workloads?.root?.message && (
          <Alert variant="destructive">
            <AlertDescription className="text-xs">
              {errors.workloads.root.message}
            </AlertDescription>
          </Alert>
        )}

        <Card className="border-primary/25 bg-card shadow-xs transition-shadow duration-200 hover:shadow-sm">
          <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-foreground">
                  Ready to run the deterministic cost engine?
                </p>
                <Badge
                  variant="secondary"
                  className="font-mono text-[11px] font-semibold tabular-nums"
                >
                  Live Baseline: {formatUsdPrecise(liveBaselineMonthlyUsd)}/mo
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                No email required to see your full breakdown, top-3 model alternatives, and lever chart.
              </p>
            </div>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
              {onBackToIntake && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onBackToIntake}
                  className="h-10 w-full gap-1.5 text-xs font-medium sm:w-auto"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Describe Stack
                </Button>
              )}
              <Button
                type="submit"
                size="lg"
                className="h-10 w-full gap-2 px-6 font-semibold transition-transform duration-150 active:scale-[0.98] sm:w-auto"
              >
                <Calculator className="h-4 w-4" aria-hidden="true" />
                Calculate Optimization
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </section>
  );
}
