"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
} from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  LeadIntentType,
  MonthlySpendBand,
  WorkloadLineInput,
} from "@/lib/schemas";

interface SaveLeadDialogProps {
  open: boolean;
  intentType: LeadIntentType;
  workloads: WorkloadLineInput[];
  existingSlug: string | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (slug: string, reportUrl: string) => void;
}

const INTENT_COPY: Record<
  LeadIntentType,
  { title: string; description: string; submitLabel: string }
> = {
  save_report: {
    title: "Email & Save Your Report",
    description:
      "Get a permanent link to this optimization breakdown emailed to your inbox. Public share links strip your email and company name automatically.",
    submitLabel: "Save & Email Report",
  },
  meterline_consultation: {
    title: "Book a Meterline Capacity Review",
    description:
      "Share your email so Meterline can send this report and follow up with committed-use pricing and smart-routing options.",
    submitLabel: "Request Meterline Call & Save Report",
  },
  price_drop_alert: {
    title: "Notify Me When Prices Drop",
    description:
      "Your stack is already lean. Enter your email to save this baseline and get notified if providers lower pricing for your models.",
    submitLabel: "Enable Price-Drop Alerts",
  },
};

export function SaveLeadDialog({
  open,
  intentType,
  workloads,
  existingSlug,
  onOpenChange,
  onSaved,
}: SaveLeadDialogProps) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState<MonthlySpendBand | "">(
    "",
  );

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedResult, setSavedResult] = useState<{
    slug: string;
    reportPath: string;
    reportUrl: string;
    emailNote: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const copy = INTENT_COPY[intentType];

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setErrorMsg(null);
      setSavedResult(null);
      setCopied(false);
    }
    onOpenChange(nextOpen);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim()) {
      setErrorMsg("Email address is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          companyName: companyName.trim() || undefined,
          role: role.trim() || undefined,
          monthlySpendBand: monthlySpendBand || undefined,
          intentType,
          reportSlug: existingSlug ?? undefined,
          workloads,
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        slug?: string;
        reportPath?: string;
        reportUrl?: string;
        emailNote?: string;
        message?: string;
      };

      if (!response.ok || !data.ok || !data.slug || !data.reportUrl) {
        setErrorMsg(data.message ?? "Unable to save report right now.");
        return;
      }

      setSavedResult({
        slug: data.slug,
        reportPath: data.reportPath ?? `/report/${data.slug}`,
        reportUrl: data.reportUrl,
        emailNote: data.emailNote ?? "Report saved.",
      });
      onSaved(data.slug, data.reportUrl);
    } catch {
      setErrorMsg("Network error while saving your report.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopyUrl() {
    if (!savedResult) return;
    try {
      await navigator.clipboard.writeText(savedResult.reportUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>{copy.description}</DialogDescription>
        </DialogHeader>

        {savedResult ? (
          <div className="space-y-4 py-2">
            <Alert className="border-emerald-300 bg-emerald-50/80 text-emerald-950">
              <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
              <AlertDescription className="text-xs leading-relaxed">
                {savedResult.emailNote}
              </AlertDescription>
            </Alert>

            <div className="space-y-1.5">
              <Label htmlFor="saved-report-url" className="text-xs font-medium">
                Public Shareable URL (PII stripped)
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="saved-report-url"
                  readOnly
                  value={savedResult.reportUrl}
                  className="font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleCopyUrl}
                  className="shrink-0 gap-1 text-xs"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </Button>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => handleOpenChange(false)}
              >
                Close
              </Button>
              <Button asChild size="sm" className="gap-1.5">
                <Link href={savedResult.reportPath}>
                  Open Public Report
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lead-email" className="text-xs font-medium">
                Work Email <span className="text-destructive">*</span>
              </Label>
              <Input
                id="lead-email"
                type="email"
                required
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="lead-company" className="text-xs font-medium">
                  Company (optional)
                </Label>
                <Input
                  id="lead-company"
                  placeholder="Acme AI"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="lead-role" className="text-xs font-medium">
                  Role (optional)
                </Label>
                <Input
                  id="lead-role"
                  placeholder="CTO / Staff Eng"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="lead-spend" className="text-xs font-medium">
                Monthly LLM Spend Band (optional)
              </Label>
              <Select
                value={monthlySpendBand}
                onValueChange={(val) => setMonthlySpendBand(val as MonthlySpendBand)}
              >
                <SelectTrigger id="lead-spend" className="w-full">
                  <SelectValue placeholder="Select approximate range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="<$500">Under $500 / month</SelectItem>
                  <SelectItem value="$500-$2k">$500 – $2,000 / month</SelectItem>
                  <SelectItem value="$2k-$10k">$2,000 – $10,000 / month</SelectItem>
                  <SelectItem value="$10k+">$10,000+ / month</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {errorMsg && (
              <Alert variant="destructive" className="py-2">
                <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => handleOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting} className="gap-1.5">
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    {copy.submitLabel}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
