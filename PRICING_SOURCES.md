# PRICING_SOURCES.md — TokenTrim

Every price below matches `lib/models/registry.ts` (and the live `/methodology` table) verbatim. Verified on **2026-12-24**.

> Note on availability: Prices reflect standard published list rates (USD per 1M tokens) without enterprise volume discounts or regional data-residency surcharges.

## OpenAI
- `gpt-5` (GPT-5): input $1.25 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-24
  - Prompt caching: read $0.125 per 1M tokens (implicit, min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-24
  - Batch API: 50% off standard input/output (modeled non-stacking with caching) — https://openai.com/api/pricing/ — checked 2026-12-24
- `gpt-5-mini` (GPT-5 mini): input $0.25 / output $2.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-24
  - Prompt caching: read $0.025 per 1M tokens (implicit, min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-24
- `gpt-5-nano` (GPT-5 nano): input $0.05 / output $0.40 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-24
  - Prompt caching: read $0.005 per 1M tokens (implicit, min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-24
- `gpt-4.1` (GPT-4.1): input $2.00 / output $8.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-24
  - Prompt caching: read $0.50 per 1M tokens (implicit, min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-24
- `gpt-4o` (GPT-4o): input $2.50 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-24
  - Prompt caching: read $1.25 per 1M tokens (implicit, min 1,024 tokens) — https://openai.com/api/pricing/ — checked 2026-12-24

## Anthropic
- `claude-opus-5.5` (Claude Opus 5.5): input $4.00 / output $20.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-24
  - Prompt caching: write $5.00 (5-min TTL, 1.25×) / read $0.20 (0.05×) per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-24
  - Batch API: 50% off standard input/output (stacks with prompt caching on best-effort hits) — https://www.anthropic.com/pricing — checked 2026-12-24
- `claude-sonnet-5.5` (Claude Sonnet 5.5): input $2.00 / output $10.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-24
  - Prompt caching: write $2.50 (5-min TTL, 1.25×) / read $0.10 (0.05×) per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-24
- `claude-haiku-5.5` (Claude Haiku 5.5, ≤100K input): input $0.10 / output $0.50 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-24
  - Long-context (>100K input): input $0.50 / output $2.50 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-24
  - Prompt caching (≤100K): write $0.125 / read $0.01 per 1M tokens (>100K: write $0.625 / read $0.05) — https://www.anthropic.com/pricing — checked 2026-12-24

## Google Gemini
- `gemini-3.1-pro-preview` (Gemini 3.1 Pro): input $2.00 / output $12.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-24
  - Context caching: implicit read $0.20 per 1M tokens (90% off, min 2,048 tokens, no storage fee) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-24
  - Batch API: 50% off standard input/output (modeled non-stacking with caching) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-24
- `gemini-2.5-flash` (Gemini 2.5 Flash): input $0.30 / output $2.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-24
  - Context caching: implicit read $0.03 per 1M tokens (90% off, min 1,024 tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-24
- `gemini-2.5-flash-lite` (Gemini 2.5 Flash-Lite): input $0.10 / output $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-24
  - Context caching: implicit read $0.01 per 1M tokens (90% off, min 1,024 tokens) — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-24

## Mistral AI
- `mistral-large-4` (Mistral Large 4): input $0.70 / output $2.10 per 1M tokens — https://mistral.ai/pricing#api-pricing — checked 2026-12-24
  - Prompt caching: read $0.07 per 1M tokens (10% of input, 64-token blocks) — https://docs.mistral.ai/getting-started/models/models_overview/ — checked 2026-12-24
  - Batch API: 50% off standard input/output — https://mistral.ai/pricing#api-pricing — checked 2026-12-24
- `mistral-small-4` (Mistral Small 4): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing#api-pricing — checked 2026-12-24
  - Prompt caching: unsupported / not listed on official table
  - Batch API: 50% off standard input/output — https://mistral.ai/pricing#api-pricing — checked 2026-12-24
- `ministral-3-8b` (Ministral 3 8B): input $0.15 / output $0.15 per 1M tokens — https://mistral.ai/pricing#api-pricing — checked 2026-12-24
  - Prompt caching: unsupported / not published
- `ministral-3-3b` (Ministral 3 3B): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing#api-pricing — checked 2026-12-24
  - Prompt caching: unsupported / not published

## DeepSeek
*Documented limitation:* DeepSeek's first-party API exposes two distinct current model tiers (`deepseek-v4-pro` and `deepseek-flash`), replacing retired `deepseek-chat` and `deepseek-reasoner`. No third tier was fabricated. Engine conservatively uses **Peak UTC rates** (Mon–Fri 01:00–04:00 & 06:00–10:00 UTC); Off-Peak is 50% lower.

- `deepseek-v4-pro` (DeepSeek V4 Pro, Peak UTC): input $1.32 / output $3.96 per 1M tokens (Off-Peak: $0.66 / $1.98) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-24
  - Context caching (Peak): hit $0.044 per 1M tokens (Off-Peak: $0.022; min 64 tokens) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-24
  - Batch API: unsupported
- `deepseek-flash` (DeepSeek V4.1 Flash, Peak UTC): input $0.30 / output $1.20 per 1M tokens (Off-Peak: $0.15 / $0.60) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-24
  - Context caching (Peak): hit $0.006 per 1M tokens (Off-Peak: $0.003; min 64 tokens) — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-24
  - Batch API: unsupported

## Groq (Hosted Open-Weight)
- `llama-3.3-70b-versatile` (Llama 3.3 70B): input $0.59 / output $0.79 per 1M tokens — https://groq.com/pricing — checked 2026-12-24
  - Prompt caching: unsupported (Groq prompt caching is documented on GPT-OSS models)
  - Batch API: 50% off standard input/output — https://console.groq.com/docs/models — checked 2026-12-24
- `openai/gpt-oss-120b` (GPT-OSS 120B): input $0.15 / output $0.60 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-24
  - Prompt caching: read $0.075 per 1M tokens (50% off input, min 1,024 tokens) — https://console.groq.com/docs/models — checked 2026-12-24
  - Batch API: 50% off standard input/output — https://console.groq.com/docs/models — checked 2026-12-24
- `openai/gpt-oss-20b` (GPT-OSS 20B): input $0.075 / output $0.30 per 1M tokens — https://console.groq.com/docs/models — checked 2026-12-24
  - Prompt caching: read $0.0375 per 1M tokens (50% off input, min 1,024 tokens) — https://console.groq.com/docs/models — checked 2026-12-24
  - Batch API: 50% off standard input/output — https://console.groq.com/docs/models — checked 2026-12-24
- `llama-3.1-8b-instant` (Llama 3.1 8B): input $0.05 / output $0.08 per 1M tokens — https://groq.com/pricing — checked 2026-12-24
  - Prompt caching: unsupported
  - Batch API: 50% off standard input/output — https://console.groq.com/docs/models — checked 2026-12-24
