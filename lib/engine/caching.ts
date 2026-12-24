import { getEffectiveRates, type ModelSpec } from "@/lib/models/registry";

export interface CachingEvaluation {
  eligible: boolean;
  prefixTokens: number;
  cachedReadTokensPerRequest: number;
  cacheWriteTokensPerRequest: number;
  uncachedInputTokensPerRequest: number;
  monthlyInputCostWithoutCache: number;
  monthlyInputCostWithCache: number;
  monthlySavings: number;
  reason: string;
}

/**
 * Evaluates prompt caching for a given model and request slice.
 *
 * Models:
 * - Minimum cacheable prefix tokens (e.g. 1,024 for OpenAI/Anthropic, 2,048 for Gemini Pro, 64 for Mistral/DeepSeek).
 * - Cache read price vs base input price.
 * - Explicit cache-write surcharge (e.g. Anthropic 1.25x for 5-min TTL) on misses.
 * - Conservative hit rate (default 0.85 for steady-state repeated prefixes).
 * - Optionally accepts a `discountMultiplier` (e.g. 0.5 when Anthropic Batch stacks with caching).
 *
 * Never produces negative savings: if cache write overhead outweighs read savings,
 * caching is marked ineligible for that slice.
 */
export function evaluatePromptCaching(
  model: ModelSpec,
  monthlyRequests: number,
  avgInputTokens: number,
  repeatedPrefixPct: number,
  discountMultiplier = 1,
): CachingEvaluation {
  const rates = getEffectiveRates(model, avgInputTokens);
  const effectiveInputRate = rates.inputPer1M * discountMultiplier;
  const baseInputCost =
    (monthlyRequests * avgInputTokens * effectiveInputRate) / 1_000_000;

  if (monthlyRequests <= 0 || avgInputTokens <= 0 || repeatedPrefixPct <= 0) {
    return {
      eligible: false,
      prefixTokens: 0,
      cachedReadTokensPerRequest: 0,
      cacheWriteTokensPerRequest: 0,
      uncachedInputTokensPerRequest: avgInputTokens,
      monthlyInputCostWithoutCache: baseInputCost,
      monthlyInputCostWithCache: baseInputCost,
      monthlySavings: 0,
      reason: "No repeated input prefix specified.",
    };
  }

  if (!model.caching.supported || rates.cacheReadPer1M === null) {
    return {
      eligible: false,
      prefixTokens: 0,
      cachedReadTokensPerRequest: 0,
      cacheWriteTokensPerRequest: 0,
      uncachedInputTokensPerRequest: avgInputTokens,
      monthlyInputCostWithoutCache: baseInputCost,
      monthlyInputCostWithCache: baseInputCost,
      monthlySavings: 0,
      reason: model.caching.note,
    };
  }

  const prefixTokens = avgInputTokens * (repeatedPrefixPct / 100);
  if (prefixTokens < model.caching.minPrefixTokens) {
    return {
      eligible: false,
      prefixTokens,
      cachedReadTokensPerRequest: 0,
      cacheWriteTokensPerRequest: 0,
      uncachedInputTokensPerRequest: avgInputTokens,
      monthlyInputCostWithoutCache: baseInputCost,
      monthlyInputCostWithCache: baseInputCost,
      monthlySavings: 0,
      reason: `Repeated prefix (~${Math.round(prefixTokens).toLocaleString()} tokens) is below ${model.displayName}'s ${model.caching.minPrefixTokens.toLocaleString()}-token minimum.`,
    };
  }

  const hitRate = model.caching.assumedHitRate;
  const missRate = 1 - hitRate;

  const readRate = rates.cacheReadPer1M * discountMultiplier;
  const writeRate =
    model.caching.mode === "explicit_write" && rates.cacheWritePer1M !== null
      ? rates.cacheWritePer1M * discountMultiplier
      : effectiveInputRate;

  const cachedReadTokensPerRequest = prefixTokens * hitRate;
  const cacheWriteTokensPerRequest = prefixTokens * missRate;
  const uncachedInputTokensPerRequest = avgInputTokens - prefixTokens;

  const costWithCache =
    (monthlyRequests *
      (uncachedInputTokensPerRequest * effectiveInputRate +
        cachedReadTokensPerRequest * readRate +
        cacheWriteTokensPerRequest * writeRate)) /
    1_000_000;

  const savings = baseInputCost - costWithCache;

  if (savings <= 0) {
    return {
      eligible: false,
      prefixTokens,
      cachedReadTokensPerRequest: 0,
      cacheWriteTokensPerRequest: 0,
      uncachedInputTokensPerRequest: avgInputTokens,
      monthlyInputCostWithoutCache: baseInputCost,
      monthlyInputCostWithCache: baseInputCost,
      monthlySavings: 0,
      reason: "Cache write overhead outweighs read discount at this hit rate.",
    };
  }

  return {
    eligible: true,
    prefixTokens,
    cachedReadTokensPerRequest,
    cacheWriteTokensPerRequest,
    uncachedInputTokensPerRequest,
    monthlyInputCostWithoutCache: baseInputCost,
    monthlyInputCostWithCache: costWithCache,
    monthlySavings: savings,
    reason:
      model.caching.mode === "explicit_write"
        ? `Assumes ${Math.round(hitRate * 100)}% cache hit rate on ~${Math.round(prefixTokens).toLocaleString()} repeated tokens (explicit write surcharge included).`
        : `Assumes ${Math.round(hitRate * 100)}% cache hit rate on ~${Math.round(prefixTokens).toLocaleString()} repeated tokens (automatic prefix caching).`,
  };
}
