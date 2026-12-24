import { MODELS, type ModelSpec } from "@/lib/models/registry";
import {
  QUALITY_TIER_RANK,
  REQUIRED_MIN_TIER,
  type QualityRequirement,
  type TaskType,
} from "@/lib/schemas/workload";
import { calculateBaselineMonthlyCost } from "@/lib/engine/baseline";

/**
 * Conservative task-specific share of requests assumed to be "easy" enough
 * for a smaller/cheaper model in a hybrid intelligent-routing setup.
 *
 * Documented in MODEL_TIERS.md and displayed transparently in the results UI.
 */
export const ROUTING_EASY_SHARE_BY_TASK: Record<
  TaskType,
  { easyShare: number; rationale: string }
> = {
  chat: {
    easyShare: 0.55,
    rationale:
      "55% of support/chat turns (FAQs, acknowledgments, intent lookup) typically resolve cleanly on a smaller model while escalations stay on the primary model.",
  },
  classification_extraction: {
    easyShare: 0.75,
    rationale:
      "75% of classification/extraction inputs match common schemas and labels, making them strong candidates for a fast economy model.",
  },
  summarization: {
    easyShare: 0.6,
    rationale:
      "60% of routine summarization requests (short docs, meeting notes) are well-served by a smaller model; long/nuanced syntheses stay on the primary model.",
  },
  code_generation: {
    easyShare: 0.35,
    rationale:
      "Conservative 35% split: boilerplate, docstrings, and small refactors route down while architecture and multi-file edits stay on the primary model.",
  },
  rag_qa: {
    easyShare: 0.55,
    rationale:
      "55% of grounded Q&A requests have direct answer spans in retrieved context; ambiguous or multi-hop queries remain on the primary model.",
  },
  agentic_multistep: {
    easyShare: 0.25,
    rationale:
      "Conservative 25% split: only simple tool-formatting or leaf classification steps route down; planning and verification stay on the primary model.",
  },
};

export interface RoutingTarget {
  easyModel: ModelSpec;
  easyShare: number;
  hardShare: number;
  rationale: string;
}

/**
 * Finds the cheapest eligible smaller model for hybrid routing.
 *
 * Important quality guardrail:
 * If the user marks `must_stay_frontier`, routing is DISABLED unless a strictly cheaper
 * model ALSO meets the frontier tier for that task (so we never silently route frontier-required
 * tasks to an economy/strong model that violates their requirement).
 */
export function findRoutingTarget(
  currentModel: ModelSpec,
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
  avgInputTokens: number,
  avgOutputTokens: number,
  monthlyRequests: number,
): RoutingTarget | null {
  if (monthlyRequests <= 0) return null;

  const { easyShare, rationale } = ROUTING_EASY_SHARE_BY_TASK[taskType];
  if (easyShare <= 0) return null;

  const minRank = QUALITY_TIER_RANK[REQUIRED_MIN_TIER[qualityRequirement]];
  // When qualityRequirement is "good_enough_is_fine" or "cheapest_that_works",
  // the easy slice can safely target economy models because a confidence router/fallback
  // escalates uncertain cases to the primary model. When "must_stay_frontier", we strictly
  // enforce frontier-only even for the routed slice.
  const easyMinRank =
    qualityRequirement === "must_stay_frontier" ? minRank : 1;

  const currentCostPerReq =
    calculateBaselineMonthlyCost(currentModel, 1, avgInputTokens, avgOutputTokens);

  const candidates = MODELS.filter((m) => {
    if (m.id === currentModel.id) return false;
    if (m.contextWindow < avgInputTokens + avgOutputTokens) return false;
    const rank = QUALITY_TIER_RANK[m.taskTiers[taskType]];
    if (rank < easyMinRank) return false;
    const costPerReq = calculateBaselineMonthlyCost(
      m,
      1,
      avgInputTokens,
      avgOutputTokens,
    );
    return costPerReq < currentCostPerReq;
  });

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => {
    const costA = calculateBaselineMonthlyCost(a, 1, avgInputTokens, avgOutputTokens);
    const costB = calculateBaselineMonthlyCost(b, 1, avgInputTokens, avgOutputTokens);
    return costA - costB;
  });

  const easyModel = candidates[0];
  if (!easyModel) return null;

  return {
    easyModel,
    easyShare,
    hardShare: 1 - easyShare,
    rationale,
  };
}
