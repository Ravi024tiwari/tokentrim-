# Model Quality Tiers

TokenTrim classifies every model in `src/lib/catalog/models.ts` into a **task-specific quality tier** (`frontier`, `strong`, or `basic`) across the six supported task types. The deterministic recommendation engine maps user quality requirements as follows:

- `must_stay_frontier`: Eligible models must hold `frontier` tier for the selected task type.
- `good_enough`: Eligible models must hold `frontier` or `strong` tier for the selected task type.
- `cheapest_that_works`: Eligible models may hold `frontier`, `strong`, or `basic` tier (any model that meets context-window constraints).

## Tier Matrix by Task Type

| Model ID | Provider | Chat | Classification & Extraction | Summarisation | Code Generation | RAG & Q&A | Agentic / Multi-Step | Primary Evidence |
|---|---|---|---|---|---|---|---|---|
| `gpt-6.3-astra` | OpenAI | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | [Artificial Analysis](https://artificialanalysis.ai/leaderboards/models) |
| `gpt-6.2-sol` | OpenAI | `frontier` | `frontier` | `frontier` | `strong` | `frontier` | `strong` | [OpenAI Models](https://platform.openai.com/docs/models) |
| `gpt-6-luna` | OpenAI | `strong` | `strong` | `strong` | `basic` | `basic` | `basic` | [OpenAI Models](https://platform.openai.com/docs/models) |
| `claude-opus-5-5` | Anthropic | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | [SWE-bench](https://www.swebench.com/) |
| `claude-sonnet-5-5` | Anthropic | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `strong` | [Anthropic Pricing & Models](https://platform.claude.com/docs/en/about-claude/pricing) |
| `claude-haiku-5-5` | Anthropic | `strong` | `frontier` | `strong` | `basic` | `strong` | `basic` | [Anthropic Pricing & Models](https://platform.claude.com/docs/en/about-claude/pricing) |
| `gemini-4-carbon` | Google | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | [Artificial Analysis](https://artificialanalysis.ai/leaderboards/models) |
| `gemini-3.8-flash` | Google | `frontier` | `frontier` | `frontier` | `strong` | `frontier` | `strong` | [Gemini Models](https://ai.google.dev/gemini-api/docs/models) |
| `gemini-3.1-flash-lite` | Google | `strong` | `strong` | `strong` | `basic` | `strong` | `basic` | [Gemini Pricing & Tiers](https://ai.google.dev/gemini-api/docs/pricing) |
| `mistral-large-4-0` | Mistral | `frontier` | `frontier` | `frontier` | `strong` | `frontier` | `strong` | [Mistral Models](https://docs.mistral.ai/getting-started/models/models_overview/) |
| `mistral-small-2506` | Mistral | `strong` | `strong` | `strong` | `basic` | `strong` | `basic` | [Mistral Pricing](https://docs.mistral.ai/getting-started/pricing/) |
| `ministral-3b-2512` | Mistral | `basic` | `strong` | `basic` | `basic` | `basic` | `basic` | [Mistral Pricing](https://docs.mistral.ai/getting-started/pricing/) |
| `deepseek-v4-pro` | DeepSeek | `frontier` | `frontier` | `frontier` | `strong` | `frontier` | `strong` | [Artificial Analysis](https://artificialanalysis.ai/leaderboards/models) |
| `deepseek-reasoner` | DeepSeek | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) |
| `deepseek-flash` | DeepSeek | `strong` | `frontier` | `strong` | `strong` | `strong` | `basic` | [DeepSeek Docs](https://api-docs.deepseek.com/quick_start/pricing) |
| `qwen/qwen3.8-27b` | Groq | `strong` | `frontier` | `strong` | `strong` | `strong` | `strong` | [Groq Models](https://console.groq.com/docs/models) |
| `openai/gpt-oss-120b` | Groq | `strong` | `frontier` | `strong` | `strong` | `strong` | `strong` | [Groq Models](https://console.groq.com/docs/models) |
| `openai/gpt-oss-20b` | Groq | `basic` | `strong` | `basic` | `basic` | `basic` | `basic` | [Groq Models](https://console.groq.com/docs/models) |

## Evidence & Judgment Notes

1. **Frontier Flagships (`gpt-6.3-astra`, `claude-opus-5-5`, `gemini-4-carbon`)**: Public Artificial Analysis Intelligence Index and SWE-bench evaluations place these three models at the top of multi-step agentic, scientific reasoning (GPQA), and repository-level software engineering benchmarks. They are the only models marked `frontier` on `agentic_multistep`.
2. **Task-Relative Frontier Placement**: On bounded tasks like `classification_extraction` and `summarisation`, mid-tier and fast models (`claude-haiku-5-5`, `gemini-3.8-flash`, `deepseek-flash`, `openai/gpt-oss-120b`) achieve parity with flagship models in structured JSON accuracy and instruction following. We therefore classify them as `frontier` or `strong` on extraction/classification, allowing safe downgrades without forcing users onto expensive reasoning models.
3. **Code Generation Nuance**: `claude-sonnet-5-5` keeps `frontier` status for `code_generation` because Anthropic's Sonnet line is purpose-built for production coding loops, whereas mid-tier reasoning models (`gpt-6.2-sol`, `gemini-3.8-flash`, `mistral-large-4-0`, `deepseek-v4-pro`, `openai/gpt-oss-120b` at ~62% SWE-bench Verified and ~83% LiveCodeBench) are marked `strong`—ideal for `good_enough` coding workloads at 3x–10x lower cost.
4. **Groq Open-Weight Selection**: Legacy Llama 3.1/3.3 endpoints on Groq now require Enterprise Contact Sales (`console.groq.com/docs/models`). Rather than inventing unverified enterprise quotes, we included Groq's three publicly priced self-serve open-weight models: `qwen/qwen3.8-27b` (strong GPQA ~89% & LiveCodeBench coding preview), `openai/gpt-oss-120b` (Apache-2.0 120B MoE, ~90% MMLU), and `openai/gpt-oss-20b` (high-speed 20B edge/routing tier).
5. **DeepSeek Peak Baseline**: DeepSeek publishes 50% lower off-peak pricing outside UTC peak hours (`01:00-04:00` and `06:00-10:00` UTC). Judgment call: we store **Peak** prices as the standard list price so synchronous real-time workloads are never underestimated, and apply the 50% off-peak discount only to the user's declared 24h-tolerant batch share.
6. **Gemini 3.8 Flash Introductory Pricing**: `gemini-3.8-flash` has promotional pricing (`$0.75 / $3.75`) valid through `2026-12-31`, reverting to `$1.50 / $7.50` on `2027-01-01`. Since this submission falls in December 2026, we use the active rate and explicitly disclose the scheduled Jan 1 change in `PRICING_SOURCES.md` and UI tooltips.
