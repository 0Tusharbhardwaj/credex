import { getEffectiveRates, type ModelSpec } from "@/lib/models/registry";
import { evaluatePromptCaching } from "@/lib/engine/caching";

export interface BatchAndCachingEvaluation {
  /** Final monthly cost for the entire request set after applying compatible batch + caching */
  finalCost: number;
  /** Marginal savings contributed specifically by prompt caching (avoiding double counting) */
  cachingSavings: number;
  /** Marginal savings contributed specifically by batch processing (avoiding double counting) */
  batchSavings: number;
  /** Whether prompt caching was actually applied */
  cachingApplied: boolean;
  /** Whether batch processing was actually applied */
  batchApplied: boolean;
  /** Short explanation of the combination / conflict resolution */
  strategyNote: string;
}

/**
 * Evaluates prompt caching and batch processing together on a specific model + traffic slice,
 * guaranteeing zero double-counting and respecting provider stacking rules.
 *
 * Strategy:
 * - Split traffic into `syncRequests` (1 - batchPct) and `batchRequests` (batchPct).
 * - Sync traffic can use prompt caching if enabled & eligible.
 * - Batch traffic:
 *   - If batch is unsupported (e.g. DeepSeek), it falls back to sync pricing (with caching if eligible).
 *   - If batch supports stacking with caching (e.g. Anthropic), apply batch 50% discount first
 *     and evaluate caching at the discounted batch rate.
 *   - If batch does NOT stack cleanly with caching (e.g. OpenAI, Gemini, Mistral, Groq),
 *     compare (batch-only) vs (sync + caching) on the batch slice and pick whichever is cheaper!
 */
export function evaluateTrafficModifiers(
  model: ModelSpec,
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixPct: number,
  batchEligiblePct: number,
  enableCaching: boolean,
  enableBatch: boolean,
): BatchAndCachingEvaluation {
  if (monthlyRequests <= 0 || (avgInputTokens <= 0 && avgOutputTokens <= 0)) {
    return {
      finalCost: 0,
      cachingSavings: 0,
      batchSavings: 0,
      cachingApplied: false,
      batchApplied: false,
      strategyNote: "Zero-volume workload.",
    };
  }

  const rates = getEffectiveRates(model, avgInputTokens);
  const fullOutputCost =
    (monthlyRequests * avgOutputTokens * rates.outputPer1M) / 1_000_000;
  const fullInputCost =
    (monthlyRequests * avgInputTokens * rates.inputPer1M) / 1_000_000;
  const baseCost = fullInputCost + fullOutputCost;

  const canBatch = enableBatch && model.batch.supported && batchEligiblePct > 0;
  const batchShare = canBatch ? Math.min(1, Math.max(0, batchEligiblePct / 100)) : 0;
  const syncShare = 1 - batchShare;

  const syncRequests = monthlyRequests * syncShare;
  const batchRequests = monthlyRequests * batchShare;

  // 1. Evaluate sync slice (with optional caching)
  const syncInputBase = fullInputCost * syncShare;
  const syncOutputBase = fullOutputCost * syncShare;
  const syncCacheEval = enableCaching
    ? evaluatePromptCaching(model, syncRequests, avgInputTokens, repeatedPrefixPct, 1)
    : null;
  const syncCachingSavings = syncCacheEval?.eligible ? syncCacheEval.monthlySavings : 0;
  const syncCost = syncInputBase - syncCachingSavings + syncOutputBase;

  // 2. Evaluate batch-eligible slice
  if (batchRequests <= 0) {
    return {
      finalCost: syncCost,
      cachingSavings: syncCachingSavings,
      batchSavings: 0,
      cachingApplied: syncCachingSavings > 0,
      batchApplied: false,
      strategyNote:
        enableBatch && !model.batch.supported && batchEligiblePct > 0
          ? `${model.displayName} does not offer a Batch API; ${syncCachingSavings > 0 ? "caching applied to eligible traffic." : "standard pricing used."}`
          : syncCachingSavings > 0
            ? syncCacheEval?.reason ?? "Prompt caching applied."
            : "Standard synchronous pricing.",
    };
  }

  const batchMult = 1 - model.batch.discountRate;
  const batchInputBase = fullInputCost * batchShare;
  const batchOutputBase = fullOutputCost * batchShare;
  const batchSliceBaseCost = batchInputBase + batchOutputBase;

  if (model.batch.stacksWithCaching) {
    // Provider supports stacking (e.g. Anthropic): apply caching first to preserve stage ordering clarity,
    // or compute exact stacked cost and attribute marginal deltas.
    // Stage 1 (caching on full slice without batch) vs Stage 2 (batch on top of cached slice)
    // guarantees Caching + Batch = Base - StackedFinal exactly.
    const cacheBeforeBatch = enableCaching
      ? evaluatePromptCaching(model, batchRequests, avgInputTokens, repeatedPrefixPct, 1)
      : null;
    const batchSliceCacheSavings = cacheBeforeBatch?.eligible
      ? cacheBeforeBatch.monthlySavings
      : 0;
    const costAfterCache = batchSliceBaseCost - batchSliceCacheSavings;

    // Applying batch discount multiplier to the cached slice is exact mathematically for Anthropic
    // because write/read/uncached/output rates all scale linearly by `batchMult` (0.5x).
    const costAfterCacheAndBatch = costAfterCache * batchMult;
    const batchSliceBatchSavings = costAfterCache - costAfterCacheAndBatch;

    return {
      finalCost: syncCost + costAfterCacheAndBatch,
      cachingSavings: syncCachingSavings + batchSliceCacheSavings,
      batchSavings: batchSliceBatchSavings,
      cachingApplied: syncCachingSavings + batchSliceCacheSavings > 0,
      batchApplied: batchSliceBatchSavings > 0,
      strategyNote:
        batchSliceCacheSavings > 0
          ? `${model.displayName} stacks ${Math.round(model.batch.discountRate * 100)}% batch discount with prompt caching (best-effort cache hits on async jobs).`
          : `${Math.round(model.batch.discountRate * 100)}% batch discount applied to ${Math.round(batchShare * 100)}% of traffic.`,
    };
  }

  // Non-stacking provider: compare (batch-only) vs (sync + caching) on the batch-eligible slice
  const batchOnlyCost = batchSliceBaseCost * batchMult;
  const batchCacheAlt = enableCaching
    ? evaluatePromptCaching(model, batchRequests, avgInputTokens, repeatedPrefixPct, 1)
    : null;
  const batchCacheAltSavings = batchCacheAlt?.eligible ? batchCacheAlt.monthlySavings : 0;
  const cacheOnlyCostOnBatchSlice = batchSliceBaseCost - batchCacheAltSavings;

  if (batchCacheAltSavings > 0 && cacheOnlyCostOnBatchSlice < batchOnlyCost) {
    // Caching alone beats Batch API on the async slice!
    return {
      finalCost: syncCost + cacheOnlyCostOnBatchSlice,
      cachingSavings: syncCachingSavings + batchCacheAltSavings,
      batchSavings: 0,
      cachingApplied: true,
      batchApplied: false,
      strategyNote:
        "Prompt caching beats the 50% Batch API discount on this repeated-prefix workload; batch skipped to avoid invalid stacking.",
    };
  }

  // Batch wins on the async slice; caching only applies to sync slice
  const batchSavings = batchSliceBaseCost - batchOnlyCost;
  const totalCost = syncCost + batchOnlyCost;

  // Sanity guard against floating-point drift
  const reconciled = baseCost - (syncCachingSavings + batchSavings);
  return {
    finalCost: Math.max(0, Math.min(totalCost, reconciled + 1e-12) === totalCost ? totalCost : reconciled),
    cachingSavings: syncCachingSavings,
    batchSavings,
    cachingApplied: syncCachingSavings > 0,
    batchApplied: batchSavings > 0,
    strategyNote:
      syncCachingSavings > 0 && enableCaching
        ? `Batch (${Math.round(batchShare * 100)}%) and prompt caching (${Math.round(syncShare * 100)}% sync traffic) applied to separate slices with no double-counting.`
        : `${Math.round(batchShare * 100)}% of requests moved to ${Math.round(model.batch.discountRate * 100)}% Batch API.`,
  };
}
