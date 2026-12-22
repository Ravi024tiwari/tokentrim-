import { Suspense } from "react";
import { ArrowRight, CheckCircle2, ChevronDown, Layers, LockKeyhole, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { TokenTrimWorkspace } from "@/components/tokentrim/TokenTrimWorkspace";

const FAQS = [
  {
    q: "Is my data stored?",
    a: "Your workload edits stay in your browser localStorage across reloads. When using plain-English intake, only that short summary is parsed server-side and is never stored in our database. Reports are saved to PostgreSQL only when you explicitly generate a shareable link or email copy—and public links always strip email and company names.",
  },
  {
    q: "How accurate is this?",
    a: "Every token price, prompt-caching multiplier, and batch discount comes directly from official provider pricing pages verified on December 19, 2026, and model quality placements cite public leaderboards and docs. All cost calculations run in deterministic TypeScript with conservative 90% steady-state cache hit modeling.",
  },
  {
    q: "Does TokenTrim connect to my OpenAI or Anthropic account?",
    a: "No. TokenTrim never asks for your production API keys, never reads private logs or prompts, and never proxies your live traffic.",
  },
  {
    q: "Why shouldn't I just switch every prompt to the cheapest model?",
    a: "Blindly downgrading breaks multi-step agents and production coding loops. Tagging each workload by task type and quality requirement ensures savings never compromise output quality.",
  },
  {
    q: "What is Meterline's 20% committed capacity discount?",
    a: "After calculating direct API-native savings (model downgrade, caching, and batching), TokenTrim shows an estimated additional 20% reduction assuming Meterline committed capacity—always displayed separately from direct API levers.",
  },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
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
          </div>

          <nav aria-label="Primary navigation" className="flex items-center gap-5 text-xs font-medium text-muted-foreground">
            <a href="#calculator" className="transition-colors hover:text-foreground">
              Calculator
            </a>
            <a href="#social-proof" className="transition-colors hover:text-foreground">
              Benchmarks
            </a>
            <a href="#faq" className="transition-colors hover:text-foreground">
              FAQ
            </a>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        {/* Editorial Hero */}
        <section className="mb-10 max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Verified Dec 2026 pricing · 6 providers · 18 models</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-5xl sm:leading-[1.1]">
            Cut Your LLM API Bill Without Guessing Quality.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            Compare 18 verified models across six providers, uncover caching and batch savings, and get a defensible cost plan in 30 seconds.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <a
              href="#calculator"
              className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-xs transition-colors hover:bg-primary/90"
            >
              Audit My LLM Spend
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <LockKeyhole className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                No login required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Multi-workload support
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Zero double-counting
              </span>
            </div>
          </div>
        </section>

        {/* Interactive Intake + Form + Results Workspace */}
        <section id="calculator" aria-label="LLM Cost Optimizer Workspace">
          <Suspense
            fallback={
              <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
                Loading interactive LLM cost calculator...
              </div>
            }
          >
            <TokenTrimWorkspace />
          </Suspense>
        </section>

        {/* Mocked Social Proof Block */}
        <section id="social-proof" aria-labelledby="social-proof-heading" className="mt-16 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="social-proof-heading" className="text-lg font-semibold tracking-tight">
              Built for Teams Who Actually Pay the API Invoice
            </h2>
            <Badge variant="outline" className="font-mono text-[11px] text-muted-foreground">
              Mocked pre-launch preview metrics
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="border-border bg-card shadow-xs">
              <CardContent className="space-y-3 p-5">
                <p className="text-sm leading-relaxed text-foreground">
                  &ldquo;We had a 3,200-token system prompt hitting GPT-6.3 Astra on every ticket tag. TokenTrim showed us how to drop that line item by 88% in five minutes.&rdquo;
                </p>
                <p className="text-xs font-medium text-muted-foreground">
                  Mocked Testimonial · VP Engineering, Series A SaaS
                </p>
              </CardContent>
            </Card>

            <Card className="border-border bg-card shadow-xs">
              <CardContent className="space-y-3 p-5">
                <p className="text-sm leading-relaxed text-foreground">
                  &ldquo;Finally a calculator that doesn&apos;t double-count prompt caching on top of a model downgrade—and admits when a workload is already lean.&rdquo;
                </p>
                <p className="text-xs font-medium text-muted-foreground">
                  Mocked Testimonial · Staff ML Engineer, Fintech
                </p>
              </CardContent>
            </Card>
          </div>
        </section>

        {/* 5-Question FAQ */}
        <section id="faq" aria-labelledby="faq-heading" className="mt-14 space-y-4">
          <h2 id="faq-heading" className="text-lg font-semibold tracking-tight">
            Frequently Asked Questions
          </h2>

          <div className="space-y-2.5">
            {FAQS.map((item, idx) => (
              <details
                key={item.q}
                open={idx < 2}
                className="group rounded-lg border border-border bg-card shadow-xs transition-colors hover:border-primary/40"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-sm font-semibold text-foreground select-none">
                  <span>{item.q}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="border-t border-border/60 px-5 py-3.5 text-xs leading-relaxed text-muted-foreground">
                  {item.a}
                </div>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card/60 py-6">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-2 px-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:px-6">
          <p>
            <strong>TokenTrim</strong> by Meterline · Deterministic LLM FinOps Calculator
          </p>
          <p>
            Pricing verified 2026-12-19 across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq.
          </p>
        </div>
      </footer>
    </div>
  );
}
