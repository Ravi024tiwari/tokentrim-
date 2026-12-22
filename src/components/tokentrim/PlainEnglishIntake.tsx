"use client";

import { useState } from "react";
import { Sparkles, AlertTriangle, Loader2, ArrowDownRight } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_INTAKE_DESCRIPTION_CHARS, type NormalizedIntakeWorkload } from "@/lib/schemas";
import { WORKLOAD_PRESETS } from "./presets";

interface PlainEnglishIntakeProps {
  value: string;
  onChange: (next: string) => void;
  onExtracted: (workloads: NormalizedIntakeWorkload[]) => void;
  onLoadPreset: (presetId: string) => void;
  onSkipToManual: () => void;
}

export function PlainEnglishIntake({
  value,
  onChange,
  onExtracted,
  onLoadPreset,
  onSkipToManual,
}: PlainEnglishIntakeProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const trimmedLength = value.trim().length;
  const overLimit = value.length > MAX_INTAKE_DESCRIPTION_CHARS;

  async function handleExtract() {
    setFallbackMessage(null);
    setValidationError(null);

    if (trimmedLength < 10) {
      setValidationError(
        "Describe your workload in at least 10 characters, or fill in the manual table below.",
      );
      return;
    }

    if (overLimit) {
      setValidationError(
        `Please keep your description under ${MAX_INTAKE_DESCRIPTION_CHARS} characters.`,
      );
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: value }),
      });

      const payload = (await response.json()) as {
        ok?: boolean;
        workloads?: NormalizedIntakeWorkload[];
        message?: string;
        fallbackToManual?: boolean;
      };

      if (!response.ok || !payload.ok || !payload.workloads?.length) {
        setFallbackMessage(
          payload.message ??
            "Could not extract workloads automatically. Please enter or adjust your numbers directly in the manual form below.",
        );
        return;
      }

      onExtracted(payload.workloads);
    } catch {
      setFallbackMessage(
        "Network error while contacting AI intake. Your manual workload editor below works offline without AI.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card className="border-border bg-card shadow-xs">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-emerald-950/5 text-primary">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <CardTitle className="text-base font-semibold tracking-tight">
                Step 1 · Describe Your Stack in Plain English (Optional)
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Don&apos;t know your exact token counts? Describe your setup and review the inferred fields before calculating.
              </p>
            </div>
          </div>
          <Badge variant="outline" className="font-mono text-[11px] font-normal">
            AI parser only · 0% AI in math
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="plain-english-intake" className="text-xs font-medium text-foreground">
              Workload description
            </Label>
            <span
              className={`font-mono text-[11px] tabular-nums ${
                overLimit ? "font-semibold text-destructive" : "text-muted-foreground"
              }`}
            >
              {value.length} / {MAX_INTAKE_DESCRIPTION_CHARS}
            </span>
          </div>
          <Textarea
            id="plain-english-intake"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={3}
            placeholder='Example: "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets."'
            className="resize-y bg-background/60 text-sm leading-relaxed"
          />
        </div>

        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-muted-foreground">Quick presets:</span>
            {WORKLOAD_PRESETS.map((preset) => (
              <Button
                key={preset.id}
                type="button"
                variant="secondary"
                size="sm"
                className="h-7 cursor-pointer px-2.5 text-xs font-medium transition-transform active:scale-[0.98]"
                onClick={() => onLoadPreset(preset.id)}
              >
                {preset.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onSkipToManual}
              className="h-9 w-full cursor-pointer justify-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground sm:w-auto"
            >
              Configure manually
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              onClick={handleExtract}
              disabled={isLoading || overLimit}
              className="h-10 w-full cursor-pointer gap-2 px-4 text-xs font-semibold transition-transform active:scale-[0.98] sm:h-9 sm:w-auto"
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Parsing workloads...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Parse into Structured Form
                </>
              )}
            </Button>
          </div>
        </div>

        {validationError && (
          <Alert variant="destructive" className="py-2.5">
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            <AlertDescription className="text-xs">{validationError}</AlertDescription>
          </Alert>
        )}

        {fallbackMessage && (
          <Alert className="border-amber-300 bg-amber-50/80 text-amber-950">
            <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
            <AlertTitle className="text-xs font-semibold">
              Manual Form Fallback Active
            </AlertTitle>
            <AlertDescription className="text-xs text-amber-900">
              {fallbackMessage}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
