# Pricing Sources

Every price in `src/lib/catalog/models.ts` was verified against official provider pricing pages on `2026-12-19`. All rates below are in USD per 1 million tokens (`1M tokens`).

## OpenAI
- GPT-6.3 Astra (`gpt-6.3-astra`): input $8.00 / output $40.00 per 1M tokens (short context <=272K; >272K: $16.00 / $60.00) — https://openai.com/api/pricing/ — checked 2026-12-19
- GPT-6.2 Sol (`gpt-6.2-sol`): input $2.00 / output $10.00 per 1M tokens (short context <=272K; >272K: $4.00 / $15.00) — https://openai.com/api/pricing/ — checked 2026-12-19
- GPT-6 Luna (`gpt-6-luna`): input $0.10 / output $0.50 per 1M tokens (short context <=272K; >272K: $0.20 / $0.75) — https://openai.com/api/pricing/ — checked 2026-12-19
- Prompt caching (`gpt-6.3-astra`): write $8.00 (standard automatic prefix) / read $0.40 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-19
- Prompt caching (`gpt-6.2-sol`): write $2.00 (standard automatic prefix) / read $0.10 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-19
- Prompt caching (`gpt-6-luna`): write $0.10 (standard automatic prefix) / read $0.01 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-19
- Batch API: 50% discount across input, output, and cached input tokens for 24-hour async jobs (stacks with caching) — https://openai.com/api/pricing/ — checked 2026-12-19

## Anthropic
- Claude Opus 5.5 (`claude-opus-5-5`): input $4.00 / output $20.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Claude Sonnet 5.5 (`claude-sonnet-5-5`): input $2.00 / output $10.00 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Claude Haiku 5.5 (`claude-haiku-5-5`): input $0.10 / output $0.50 per 1M tokens (<=100K; >100K: $0.50 / $2.50) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Prompt caching (`claude-opus-5-5`, 5-min TTL): write $5.00 / read $0.20 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Prompt caching (`claude-sonnet-5-5`, 5-min TTL): write $2.50 / read $0.10 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Prompt caching (`claude-haiku-5-5`, 5-min TTL <=100K): write $0.125 / read $0.01 per 1M tokens — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19
- Batch API (Message Batches): 50% discount across input, output, cache writes, and cache reads (stacks with caching) — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-19

## Google Gemini
- Gemini 4 Carbon (`gemini-4-carbon`): input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- Gemini 3.8 Flash (`gemini-3.8-flash`): input $0.75 / output $3.75 per 1M tokens (introductory rate through 2026-12-31; scheduled standard $1.50 / $7.50 effective 2027-01-01) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- Gemini 3.1 Flash-Lite (`gemini-3.1-flash-lite`): input $0.25 / output $1.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- Prompt caching (`gemini-4-carbon`): write $5.00 (1.25x Gemini 4 multiplier) / read $0.20 (0.05x Gemini 4 multiplier) per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- Prompt caching (`gemini-3.8-flash`): write $0.75 / read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- Prompt caching (`gemini-3.1-flash-lite`): write $0.25 / read $0.025 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19
- Batch API: 50% discount across standard input and output token pricing — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-19

## Mistral
- Mistral Large 4 (`mistral-large-4-0`): input $0.70 / output $2.10 per 1M tokens — https://docs.mistral.ai/getting-started/pricing/ — checked 2026-12-19
- Mistral Small 4 (`mistral-small-2506`): input $0.15 / output $0.60 per 1M tokens — https://docs.mistral.ai/getting-started/pricing/ — checked 2026-12-19
- Ministral 3 3B (`ministral-3b-2512`): input $0.10 / output $0.10 per 1M tokens — https://docs.mistral.ai/getting-started/pricing/ — checked 2026-12-19
- Prompt caching (`mistral-large-4-0`): write $0.70 / read $0.07 per 1M tokens (10% of input) — https://docs.mistral.ai/getting-started/pricing/ — checked 2026-12-19
- Prompt caching (`mistral-small-2506`): write $0.15 / read $0.015 per 1M tokens (10% of input) — https://docs.mistral.ai/getting-started/pricing/ — checked 2026-12-19
- Prompt caching (`ministral-3b-2512`): not listed as supported — https://docs.mistral.ai/getting-started/pricing/ — checked 2026-12-19
- Batch API: 50% discount off standard rates — https://docs.mistral.ai/getting-started/pricing/ — checked 2026-12-19

## DeepSeek
- DeepSeek-V4-Pro (`deepseek-v4-pro`): input $1.32 / output $3.96 per 1M tokens (peak baseline; off-peak $0.66 / $1.98) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- DeepSeek Reasoner (`deepseek-reasoner`): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- DeepSeek-V4.1-Flash (`deepseek-flash`): input $0.30 / output $1.20 per 1M tokens (peak baseline; off-peak $0.15 / $0.60) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- Prompt caching (`deepseek-v4-pro`, automatic disk cache): write $1.32 / read $0.044 per 1M tokens (peak; off-peak read $0.022) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- Prompt caching (`deepseek-reasoner`, automatic disk cache): write $0.30 / read $0.028 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- Prompt caching (`deepseek-flash`, automatic disk cache): write $0.30 / read $0.006 per 1M tokens (peak; off-peak read $0.003) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19
- Batch / Async equivalent: DeepSeek does not expose a separate Batch API endpoint; instead, 50% off-peak pricing applies outside 01:00–04:00 and 06:00–10:00 UTC weekdays (including weekends/holidays) on `deepseek-v4-pro` and `deepseek-flash` — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-19

## Groq (Hosted Open-Weight)
Note: Groq moved legacy self-serve Llama 3.1 8B and Llama 3.3 70B endpoints to Enterprise "Contact Sales", so TokenTrim models Groq's published self-serve open-weight lineup (`qwen/qwen3.8-27b`, `openai/gpt-oss-120b`, `openai/gpt-oss-20b`).
- Qwen 3.8 27B (`qwen/qwen3.8-27b`, preview): input $0.80 / output $4.00 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-19
- GPT-OSS 120B (`openai/gpt-oss-120b`): input $0.33 / output $0.71 per 1M tokens — https://groq.com/pricing — checked 2026-12-19
- GPT-OSS 20B (`openai/gpt-oss-20b`): input $0.17 / output $0.36 per 1M tokens — https://groq.com/pricing — checked 2026-12-19
- Prompt caching (`openai/gpt-oss-120b`): write $0.33 / read $0.17 per 1M tokens (50% cached input discount) — https://groq.com/pricing — checked 2026-12-19
- Prompt caching (`openai/gpt-oss-20b`): write $0.17 / read $0.085 per 1M tokens (50% cached input discount) — https://groq.com/pricing — checked 2026-12-19
- Prompt caching (`qwen/qwen3.8-27b`): not listed as supported — https://console.groq.com/docs/models — checked 2026-12-19
- Batch API: 50% discount on async JSONL jobs; per Groq documentation, Batch API and prompt caching discounts do NOT stack — https://groq.com/pricing — checked 2026-12-19
