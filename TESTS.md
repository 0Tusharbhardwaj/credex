# TESTS.md — TokenTrim

Automated test suite powered by **Vitest**. Total: **23 tests across 3 files** (minimum requirement: 8).

## How to run

```bash
npm run test          # Single run (used in CI)
npm run test:watch    # Interactive watch mode
npm run typecheck     # TypeScript strict check
npm run lint          # ESLint check
```

## Test inventory

### 1. `tests/cost-engine.test.ts` (13 tests)

Covers the model registry and every calculation invariant inside `lib/engine/`:

| # | Test description |
|---|---|
| 1 | Supports all 6 required providers with ≥18 distinct unique model IDs |
| 2 | Calculates baseline monthly cost accurately from published per-1M token pricing (`gpt-4o` verified exact) |
| 3 | Applies long-context threshold pricing (`claude-haiku-5.5` above 100K input tokens) |
| 4 | Selects a strictly cheaper eligible model when model replacement is enabled and returns top 3 alternatives |
| 5 | Enforces `must_stay_frontier` quality floor so non-frontier models are never recommended |
| 6 | Calculates prompt caching with minimum prefix gate (`1,024` tokens) and Anthropic explicit 1.25× write surcharge |
| 7 | Evaluates Batch API discounts on non-stacking providers (OpenAI) without invalidly stacking batch + cache |
| 8 | Stacks batch and caching linearly on Anthropic models with exact marginal attribution |
| 9 | Calculates conservative hybrid intelligent routing split (55% easy / 45% hard on chat) |
| 10 | Applies Meterline's assumed 20% committed capacity strictly last to remaining spend |
| 11 | **Zero double-counting invariant:** proves sum of all 5 levers equals `baseline − final` exactly across multi-workload portfolio |
| 12 | Handles unsupported optimizations gracefully (DeepSeek has no Batch API) |
| 13 | Handles zero-cost and already-efficient workloads honestly with `$0` fictional savings |

### 2. `tests/ai-intake.test.ts` (6 tests)

Covers Zod schema validation, model registry verification, metadata tagging, and prompt-injection defense inside `lib/ai/intake.ts`:

| # | Test description |
|---|---|
| 14 | Accepts valid structured intake JSON preserving `explicit`, `inferred`, and `unknown` field sources |
| 15 | Rejects malformed output (empty workloads) and out-of-range numeric values (negative requests, >95% prefix) |
| 16 | Clears hallucinated/unsupported model IDs and emits a warning so the engine never receives invalid pricing |
| 17 | Forces `null` fields to carry `fieldSource = "unknown"` even if the LLM mislabels them |
| 18 | Escapes `</user_workload>` tag-breakout prompt-injection attempts |
| 19 | Computes a positive conservative worst-case cost reservation for the `$5/day` cap |

### 3. `tests/security-privacy.test.ts` (4 tests)

Covers privacy stripping, hard budget enforcement math, and serialized concurrency safety:

| # | Test description |
|---|---|
| 20 | Strips emails, URLs, and phone-number patterns from public workload labels |
| 21 | Rejects daily LLM budget reservations once the `$5/day` cap would be exceeded |
| 22 | Simulates 100 serialized concurrent reservation attempts proving the cap is never breached (`16 × $0.003 = $0.048 ≤ $0.05`) |
| 23 | Verifies serialized audit report payloads exclude private lead fields (`email`, `companyName`, `company_name`) |

## Latest local test run

```text
Test Files  3 passed (3)
     Tests  23 passed (23)
  Duration  1.06s
```
