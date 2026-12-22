# Landing Copy

## Hero Headline (8 words — limit <= 10 words)
Cut Your LLM API Bill Without Guessing Quality.

## Subheadline (21 words — limit <= 25 words)
Compare 18 verified models across six providers, uncover caching and batch savings, and get a defensible cost plan in 30 seconds.

## Primary CTA Copy
Audit My LLM Spend

## Social Proof Block (Mocked)
> **[Mocked — pre-launch placeholder metrics and quotes for layout preview]**
>
> - **2,400+ workloads modeled** across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq.
> - **Average 54% monthly spend reduction** uncovered before committed-capacity discounts.
> - *"We had a 3,200-token system prompt hitting GPT-6.3 Astra on every ticket tag. TokenTrim showed us how to drop that line item by 88% in five minutes."* — **Mocked Testimonial, VP Engineering (Series A SaaS)**
> - *"Finally a calculator that doesn't double-count caching on top of a model downgrade."* — **Mocked Testimonial, Staff ML Engineer (Fintech)**

## FAQ (5 Questions)

### 1. Is my data stored?
When you run an analysis in your browser, your workload parameters are saved locally in `localStorage` so you do not lose edits on reload. If you use the plain-English intake box, only that short workload summary is sent to our server-side parser and is **not** persisted to our database. Your workload numbers and calculated report are stored in PostgreSQL **only** when you choose to save or generate a shareable public report link—and public links always strip your email and company name.

### 2. How accurate is this?
Every token price, prompt-caching multiplier, and batch rule in TokenTrim comes directly from official provider pricing pages verified on December 19, 2026 (`PRICING_SOURCES.md`), and every model quality placement cites public benchmarks (`MODEL_TIERS.md`). All cost math is 100% deterministic TypeScript—no LLM guesses your bill. Actual production savings still depend on your real cache-hit ratio (we conservatively model 90% steady-state hits) and traffic latency tolerance.

### 3. Does TokenTrim connect to my OpenAI or Anthropic account?
No. TokenTrim never asks for your production API keys, never reads your private prompts or logs, and never sits in your production request path. You stay in complete control of what numbers you enter and which changes you ship.

### 4. Why shouldn't I just switch every prompt to the cheapest model?
Blindly switching everything to a tiny model breaks multi-step agents and complex code generation. TokenTrim lets you tag each workload line by task type and quality requirement (`Must stay frontier`, `Good enough is fine`, or `Cheapest that works`) so savings never come at the expense of production quality.

### 5. What is Meterline's 20% committed capacity discount?
After calculating direct API-native savings (model replacement, prompt caching, and batch/off-peak processing), TokenTrim shows an estimated **additional 20% reduction** assuming Meterline's committed-use capacity rates. Direct API savings and Meterline committed-capacity estimates are always displayed separately so you can evaluate both independently.
