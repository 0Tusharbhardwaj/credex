import type { WorkloadLine } from "@/lib/schemas/workload";

/**
 * Realistic sample workload representing a typical Series A SaaS team
 * spending ~$4,465/mo on unoptimized LLM API calls (list pricing verified 2026-12-24).
 * Clearly labeled as sample data wherever displayed.
 */
export const SAMPLE_WORKLOADS: WorkloadLine[] = [
  {
    id: "sample-support-chat",
    name: "Customer support assistant",
    provider: "anthropic",
    modelId: "claude-opus-5.5",
    monthlyRequests: 120_000,
    avgInputTokens: 2_800,
    avgOutputTokens: 450,
    taskType: "chat",
    qualityRequirement: "good_enough_is_fine",
    repeatedPrefixPct: 60,
    batchEligiblePct: 0,
  },
  {
    id: "sample-ticket-tagging",
    name: "Nightly ticket classification",
    provider: "openai",
    modelId: "gpt-4.1",
    monthlyRequests: 500_000,
    avgInputTokens: 900,
    avgOutputTokens: 80,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixPct: 40,
    batchEligiblePct: 100,
  },
  {
    id: "sample-code-review",
    name: "Automated PR code review",
    provider: "openai",
    modelId: "gpt-4o",
    monthlyRequests: 45_000,
    avgInputTokens: 4_500,
    avgOutputTokens: 700,
    taskType: "code_generation",
    qualityRequirement: "must_stay_frontier",
    repeatedPrefixPct: 50,
    batchEligiblePct: 30,
  },
];

export function createEmptyWorkload(id: string): WorkloadLine {
  return {
    id,
    name: "New LLM workload",
    provider: "openai",
    modelId: "gpt-4o",
    monthlyRequests: 50_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough_is_fine",
    repeatedPrefixPct: 30,
    batchEligiblePct: 0,
  };
}
