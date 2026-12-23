# Automated Tests

TokenTrim uses **Vitest** for unit testing deterministic cost math, model catalog invariants, and Zod schemas.

## How to Run

```bash
npm test
```

To run in watch mode during development:

```bash
npm run test:watch
```

## Test Inventory

| Test File | Test Name / Coverage | Category |
|---|---|---|
| `src/lib/__tests__/smoke.test.ts` | Tailwind `cn` helper utility merge check | Setup Smoke |
| `src/lib/__tests__/catalog.test.ts` | Verifies all 6 providers include `flagship`, `mid_tier`, and `smallest` models | Catalog Integrity |
| `src/lib/__tests__/catalog.test.ts` | Verifies positive token prices, HTTPS pricing/evidence URLs, `2026-12-19` verification dates, and cache price invariants | Catalog Integrity |
| `src/lib/__tests__/schemas.test.ts` | Accepts valid workload line with matching provider, model, and context limits | Schema Validation |
| `src/lib/__tests__/schemas.test.ts` | Rejects mismatched provider/model IDs and workloads exceeding a model's context window | Schema Validation |
| `src/lib/__tests__/engine.test.ts` | Calculates exact monthly/annual baseline costs and OpenAI long-context (>272K) surcharge | Cost Engine |
| `src/lib/__tests__/engine.test.ts` | Enforces `must_stay_frontier` quality requirement so `basic`/`strong` models are excluded | Cost Engine |
| `src/lib/__tests__/engine.test.ts` | **Anti-double-counting proof**: ensures caching uses the recommended model's pricing (not the replaced model's), levers sum exactly to direct savings, and routing is never stacked onto full replacement | Cost Engine |
| `src/lib/__tests__/engine.test.ts` | Enforces Groq non-stacking Batch+Caching rules, Anthropic stacking rules, and DeepSeek off-peak scheduling notes | Cost Engine |
| `src/lib/__tests__/engine.test.ts` | Excludes models whose context windows are smaller than `avgInputTokens + avgOutputTokens` | Cost Engine |
| `src/lib/__tests__/engine.test.ts` | Honestly flags `< $50/mo` efficient workloads and skips caching below 1,024 repeated prefix tokens | Cost Engine |
| `src/lib/__tests__/engine.test.ts` | Aggregates multi-line workloads, returns top-3 model alternatives, and triggers `> $1,000/mo` Meterline CTA | Cost Engine |
| `src/lib/__tests__/intake.test.ts` | Validates multi-workload LLM JSON output and preserves `inferredFields` vs explicit values | LLM Intake Validation |
| `src/lib/__tests__/intake.test.ts` | Rejects hallucinated model IDs, non-JSON strings, and empty workload arrays from LLM output | LLM Intake Validation |
| `src/lib/__tests__/intake.test.ts` | Rejects mismatched provider/model pairs and context-window overflows in LLM output | LLM Intake Validation |
| `src/lib/__tests__/intake.test.ts` | Verifies bounded micro-USD reservation and actual cost calculation under the `$5/day` cap | Cost Safety / Budget |
| `src/lib/__tests__/leads.test.ts` | Validates lead capture payloads with required email and optional company, role, and spend band | Lead & Report Validation |
| `src/lib/__tests__/leads.test.ts` | Rejects malformed emails and lead submissions missing both `reportSlug` and `workloads` | Lead & Report Validation |
