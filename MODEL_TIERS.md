# MODEL_TIERS.md — TokenTrim

## Evaluation methodology

Models are NOT assigned a single universal rank. Instead, every model is placed into a task-specific quality tier:

- **`frontier`**: Eligible for `must_stay_frontier`, `good_enough_is_fine`, and `cheapest_that_works`.
- **`strong`**: Eligible for `good_enough_is_fine` and `cheapest_that_works`.
- **`economy`**: Eligible only for `cheapest_that_works` (and for the conservative "easy" slice in hybrid intelligent routing when the workload allows non-frontier routing).

Recommendations are strictly **evaluation candidates**, never guarantees of identical production quality.

## Benchmark & documentation sources

- **SWE-bench Verified** (repository-level coding): https://www.swebench.com/
- **LiveBench 2.0** (contamination-free reasoning, coding, agentic): https://livebench.ai/
- **Artificial Analysis** (intelligence, throughput, cost trade-offs): https://artificialanalysis.ai/
- **Provider docs:** OpenAI (https://platform.openai.com/docs/models), Anthropic (https://www.anthropic.com/pricing), Google Gemini (https://ai.google.dev/gemini-api/docs/pricing), Mistral (https://docs.mistral.ai/getting-started/models/models_overview/), DeepSeek (https://api-docs.deepseek.com/quick_start/pricing), Groq (https://console.groq.com/docs/models)

## Task-specific tier matrix

| Model | Chat | Classification / Extraction | Summarization | Code gen | RAG / Q&A | Agentic / Multi-step |
|---|---|---|---|---|---|---|
| GPT-5 | frontier | frontier | frontier | frontier | frontier | frontier |
| GPT-5 mini | strong | strong | strong | strong | strong | strong |
| GPT-5 nano | economy | **strong** | economy | economy | economy | economy |
| GPT-4.1 | frontier | frontier | frontier | strong | frontier | strong |
| GPT-4o | strong | strong | strong | strong | strong | strong |
| Claude Opus 5.5 | frontier | frontier | frontier | frontier | frontier | frontier |
| Claude Sonnet 5.5 | frontier | frontier | frontier | frontier | strong | strong |
| Claude Haiku 5.5 | strong | strong | strong | economy | economy | economy |
| Gemini 3.1 Pro | frontier | frontier | frontier | frontier | frontier | frontier |
| Gemini 2.5 Flash | strong | strong | strong | strong | strong | strong |
| Gemini 2.5 Flash-Lite | economy | **strong** | economy | economy | economy | economy |
| Mistral Large 4 | frontier | frontier | frontier | strong | strong | strong |
| Mistral Small 4 | strong | strong | strong | economy | economy | economy |
| Ministral 3 8B | economy | economy | economy | economy | economy | economy |
| Ministral 3 3B | economy | economy | economy | economy | economy | economy |
| DeepSeek V4 Pro | frontier | frontier | frontier | frontier | strong | strong |
| DeepSeek V4.1 Flash | strong | strong | strong | strong | strong | economy |
| Llama 3.3 70B (Groq) | strong | strong | strong | strong | strong | economy |
| GPT-OSS 120B (Groq) | strong | strong | strong | strong | strong | strong |
| GPT-OSS 20B (Groq) | economy | **strong** | economy | economy | economy | economy |
| Llama 3.1 8B (Groq) | economy | economy | economy | economy | economy | economy |

## Where human judgment was applied

Public leaderboards rarely publish clean extraction/tagging accuracy scores on private schemas, and newer variants occasionally lack head-to-head SWE-bench Pro evaluations:

1. **Legacy models (`gpt-4o`, `gpt-4.1`):** Placed `strong` on code generation and agentic tasks relative to newer frontier flagships (`gpt-5`, `claude-opus-5.5`, `gemini-3.1-pro-preview`) so teams still running GPT-4o/4.1 receive realistic upgrade-and-save candidates.
2. **Task-specific elevation for classification/extraction:** Models such as `gpt-5-nano`, `gemini-2.5-flash-lite`, and `openai/gpt-oss-20b` are intentionally elevated from `economy` to `strong` *solely* for bounded `classification_extraction` tasks, based on provider documentation positioning them for structured JSON extraction and tagging — not because they equal frontier models on open-ended reasoning.
3. **Conservative routing splits (`lib/engine/routing.ts`):** Because real prompt difficulty distributions are unobserved before audit, hybrid routing assumes conservative easy-traffic shares: `25%` agentic, `35%` code generation, `55%` chat/RAG, `60%` summarization, `75%` classification/extraction. These percentages are heuristic starting assumptions and are surfaced transparently on every routed recommendation.
4. **Open-weight multi-step caution:** `llama-3.3-70b-versatile` and `deepseek-flash` are capped at `economy` for `agentic_multistep` to avoid recommending fragile tool-calling loops on multi-step workflows.
