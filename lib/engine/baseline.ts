import { getEffectiveRates, type ModelSpec } from "@/lib/models/registry";

/**
 * Pure baseline monthly cost calculation using published list pricing.
 *
 * Monthly cost =
 *   monthlyRequests * (avgInputTokens * inputPer1M + avgOutputTokens * outputPer1M) / 1_000_000
 */
export function calculateBaselineMonthlyCost(
  model: ModelSpec,
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): number {
  if (monthlyRequests <= 0 || (avgInputTokens <= 0 && avgOutputTokens <= 0)) {
    return 0;
  }
  const rates = getEffectiveRates(model, avgInputTokens);
  const inputCost = (avgInputTokens * rates.inputPer1M) / 1_000_000;
  const outputCost = (avgOutputTokens * rates.outputPer1M) / 1_000_000;
  return monthlyRequests * (inputCost + outputCost);
}

export function calculateCostFromRates(
  monthlyRequests: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  inputPer1M: number,
  outputPer1M: number,
): number {
  if (monthlyRequests <= 0 || (avgInputTokens <= 0 && avgOutputTokens <= 0)) {
    return 0;
  }
  return (
    (monthlyRequests *
      (avgInputTokens * inputPer1M + avgOutputTokens * outputPer1M)) /
    1_000_000
  );
}
