import { getModelById, MODELS, PRICING_VERSION, type ModelSpec } from "@/lib/models/registry";
import {
  DEFAULT_OPTIMIZATION_OPTIONS,
  QUALITY_TIER_RANK,
  REQUIRED_MIN_TIER,
  type OptimizationOptions,
  type QualityTier,
  type WorkloadLine,
} from "@/lib/schemas/workload";
import { calculateBaselineMonthlyCost } from "@/lib/engine/baseline";
import { evaluateTrafficModifiers } from "@/lib/engine/batch";
import { findRoutingTarget } from "@/lib/engine/routing";

/** Meterline hypothetical flat committed-capacity discount (20% off remaining eligible spend). */
export const COMMITTED_CAPACITY_DISCOUNT_RATE = 0.2;

export type ScenarioKind = "keep_current" | "replace_model" | "hybrid_routing";

export interface ModelAlternative {
  modelId: string;
  displayName: string;
  provider: string;
  monthlyCost: number;
  monthlySavingsVsBaseline: number;
  savingsPctVsBaseline: number;
  qualityTier: QualityTier;
  contextWindow: number;
  tradeOff: string;
  pricingUrl: string;
  benchmarkUrl: string;
  verifiedDate: string;
}

export interface LeverBreakdown {
  /** Marginal savings from model replacement or routing (before caching/batch/commit) */
  modelReplacement: number;
  intelligentRouting: number;
  promptCaching: number;
  batchProcessing: number;
  committedCapacity: number;
}

export interface RoadmapAction {
  id: string;
  workloadId: string;
  workloadName: string;
  title: string;
  lever: keyof LeverBreakdown;
  monthlySavings: number;
  effort: "Low" | "Medium" | "High";
  priorityScore: number;
  reason: string;
  qualityRisk: string;
  migrationAdvice: string;
}

export interface WorkloadOptimizationResult {
  workloadId: string;
  workloadName: string;
  provider: string;
  currentModelId: string;
  currentModelName: string;
  currentQualityTier: QualityTier;
  monthlyRequests: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: WorkloadLine["taskType"];
  qualityRequirement: WorkloadLine["qualityRequirement"];
  repeatedPrefixPct: number;
  batchEligiblePct: number;
  baselineMonthlyCost: number;
  recommendedScenario: ScenarioKind;
  recommendedSummary: string;
  recommendedReason: string;
  targetModelId: string | null;
  targetModelName: string | null;
  routingDetail: {
    easyModelId: string;
    easyModelName: string;
    easySharePct: number;
    hardSharePct: number;
    rationale: string;
  } | null;
  costAfterModelOrRouting: number;
  costAfterCachingAndBatch: number;
  finalMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  levers: LeverBreakdown;
  modifierNote: string;
  topAlternatives: ModelAlternative[];
  alreadyEfficient: boolean;
  warnings: string[];
}

export interface AuditReportResult {
  pricingVersion: string;
  baselineMonthlyCost: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPct: number;
  /** Exact reconciliation across all workloads */
  levers: LeverBreakdown;
  /** Sum of all levers (must equal baselineMonthlyCost - optimizedMonthlyCost) */
  sumOfLeverSavings: number;
  /** Classification driving lead-conversion UX */
  conversionTier: "high_savings" | "moderate_savings" | "low_savings";
  workloads: WorkloadOptimizationResult[];
  roadmap: RoadmapAction[];
  optionsUsed: OptimizationOptions;
  assumptions: string[];
}

function describeTradeOff(
  current: ModelSpec,
  candidate: ModelSpec,
  taskType: WorkloadLine["taskType"],
): string {
  const curTier = QUALITY_TIER_RANK[current.taskTiers[taskType]];
  const candTier = QUALITY_TIER_RANK[candidate.taskTiers[taskType]];

  if (candTier === curTier && candidate.provider === current.provider) {
    return "Same provider and quality tier at lower list cost; easiest low-friction swap.";
  }
  if (candTier === curTier) {
    return "Matches task quality tier across another provider; validate prompt formatting and latency.";
  }
  if (candTier < curTier) {
    return `Steps down from ${current.taskTiers[taskType]} to ${candidate.taskTiers[taskType]} tier; test on representative edge cases before switching production.`;
  }
  return "Higher quality tier than current model while remaining cheaper on this token mix.";
}

function getTopAlternatives(
  workload: WorkloadLine,
  currentModel: ModelSpec,
  baselineMonthlyCost: number,
): ModelAlternative[] {
  const minRank = QUALITY_TIER_RANK[REQUIRED_MIN_TIER[workload.qualityRequirement]];
  const totalTokens = workload.avgInputTokens + workload.avgOutputTokens;

  const eligible = MODELS.filter((m) => {
    if (m.id === currentModel.id) return false;
    if (m.contextWindow < totalTokens) return false;
    const rank = QUALITY_TIER_RANK[m.taskTiers[workload.taskType]];
    return rank >= minRank;
  });

  eligible.sort((a, b) => {
    const costA = calculateBaselineMonthlyCost(
      a,
      workload.monthlyRequests,
      workload.avgInputTokens,
      workload.avgOutputTokens,
    );
    const costB = calculateBaselineMonthlyCost(
      b,
      workload.monthlyRequests,
      workload.avgInputTokens,
      workload.avgOutputTokens,
    );
    return costA - costB;
  });

  return eligible.slice(0, 3).map((m) => {
    const cost = calculateBaselineMonthlyCost(
      m,
      workload.monthlyRequests,
      workload.avgInputTokens,
      workload.avgOutputTokens,
    );
    const diff = baselineMonthlyCost - cost;
    return {
      modelId: m.id,
      displayName: m.displayName,
      provider: m.provider,
      monthlyCost: cost,
      monthlySavingsVsBaseline: diff,
      savingsPctVsBaseline: baselineMonthlyCost > 0 ? (diff / baselineMonthlyCost) * 100 : 0,
      qualityTier: m.taskTiers[workload.taskType],
      contextWindow: m.contextWindow,
      tradeOff: describeTradeOff(currentModel, m, workload.taskType),
      pricingUrl: m.pricingUrl,
      benchmarkUrl: m.benchmarkUrl,
      verifiedDate: m.verifiedDate,
    };
  });
}

function effortFromAction(lever: keyof LeverBreakdown): "Low" | "Medium" | "High" {
  switch (lever) {
    case "promptCaching":
      return "Low";
    case "modelReplacement":
      return "Medium";
    case "batchProcessing":
      return "Medium";
    case "committedCapacity":
      return "Low";
    case "intelligentRouting":
      return "High";
  }
}

const EFFORT_WEIGHT: Record<"Low" | "Medium" | "High", number> = {
  Low: 1.0,
  Medium: 0.75,
  High: 0.5,
};

interface EvaluatedCandidate {
  kind: ScenarioKind;
  targetModel: ModelSpec | null;
  routingDetail: WorkloadOptimizationResult["routingDetail"];
  costAfterModelOrRouting: number;
  costAfterCachingAndBatch: number;
  finalMonthlyCost: number;
  levers: LeverBreakdown;
  modifierNote: string;
  summary: string;
  reason: string;
}

/**
 * Optimizes a single workload deterministically by comparing valid non-overlapping scenarios:
 *  1. Keep current model (+ compatible caching/batch)
 *  2. Replace with cheapest eligible model (+ compatible caching/batch on the NEW model)
 *  3. Hybrid routing between current model and cheapest easy-slice model (+ compatible caching/batch on each slice)
 *
 * Committed capacity (hypothetical flat 20% off remaining spend) is applied LAST to the
 * winning scenario's post-caching/batch cost.
 *
 * Invariant guaranteed:
 *   levers.modelReplacement + levers.intelligentRouting + levers.promptCaching
 *   + levers.batchProcessing + levers.committedCapacity === baselineMonthlyCost - finalMonthlyCost
 */
export function optimizeWorkload(
  workload: WorkloadLine,
  options: OptimizationOptions = DEFAULT_OPTIMIZATION_OPTIONS,
): WorkloadOptimizationResult {
  const currentModel = getModelById(workload.modelId);
  if (!currentModel) {
    throw new Error(`Unsupported model ID: ${workload.modelId}`);
  }

  const warnings: string[] = [];
  const totalTokens = workload.avgInputTokens + workload.avgOutputTokens;
  if (totalTokens > currentModel.contextWindow) {
    warnings.push(
      `Combined input + output (${totalTokens.toLocaleString()} tokens) exceeds ${currentModel.displayName}'s context window (${currentModel.contextWindow.toLocaleString()}).`,
    );
  }

  const baseline = calculateBaselineMonthlyCost(
    currentModel,
    workload.monthlyRequests,
    workload.avgInputTokens,
    workload.avgOutputTokens,
  );

  const topAlternatives = getTopAlternatives(workload, currentModel, baseline);

  // Zero-cost / zero-volume fast path
  if (baseline <= 0) {
    return {
      workloadId: workload.id,
      workloadName: workload.name,
      provider: workload.provider,
      currentModelId: currentModel.id,
      currentModelName: currentModel.displayName,
      currentQualityTier: currentModel.taskTiers[workload.taskType],
      monthlyRequests: workload.monthlyRequests,
      avgInputTokens: workload.avgInputTokens,
      avgOutputTokens: workload.avgOutputTokens,
      taskType: workload.taskType,
      qualityRequirement: workload.qualityRequirement,
      repeatedPrefixPct: workload.repeatedPrefixPct,
      batchEligiblePct: workload.batchEligiblePct,
      baselineMonthlyCost: 0,
      recommendedScenario: "keep_current",
      recommendedSummary: "No usage volume entered — $0.00/mo baseline.",
      recommendedReason: "Add monthly requests and average tokens to calculate optimization savings.",
      targetModelId: null,
      targetModelName: null,
      routingDetail: null,
      costAfterModelOrRouting: 0,
      costAfterCachingAndBatch: 0,
      finalMonthlyCost: 0,
      monthlySavings: 0,
      annualSavings: 0,
      savingsPct: 0,
      levers: {
        modelReplacement: 0,
        intelligentRouting: 0,
        promptCaching: 0,
        batchProcessing: 0,
        committedCapacity: 0,
      },
      modifierNote: "No traffic to optimize.",
      topAlternatives,
      alreadyEfficient: true,
      warnings,
    };
  }

  const scenarios: EvaluatedCandidate[] = [];

  // Scenario 1: Keep current model
  {
    const mod = evaluateTrafficModifiers(
      currentModel,
      workload.monthlyRequests,
      workload.avgInputTokens,
      workload.avgOutputTokens,
      workload.repeatedPrefixPct,
      workload.batchEligiblePct,
      options.promptCaching,
      options.batchProcessing,
    );
    const committedSavings = options.committedCapacity
      ? mod.finalCost * COMMITTED_CAPACITY_DISCOUNT_RATE
      : 0;
    const finalCost = mod.finalCost - committedSavings;
    scenarios.push({
      kind: "keep_current",
      targetModel: currentModel,
      routingDetail: null,
      costAfterModelOrRouting: baseline,
      costAfterCachingAndBatch: mod.finalCost,
      finalMonthlyCost: finalCost,
      levers: {
        modelReplacement: 0,
        intelligentRouting: 0,
        promptCaching: mod.cachingSavings,
        batchProcessing: mod.batchSavings,
        committedCapacity: committedSavings,
      },
      modifierNote: mod.strategyNote,
      summary:
        mod.cachingSavings > 0 || mod.batchSavings > 0 || committedSavings > 0
          ? `Keep ${currentModel.displayName} and optimize execution`
          : `Keep ${currentModel.displayName} (already optimal)`,
      reason:
        mod.cachingSavings > 0 || mod.batchSavings > 0
          ? `Keeping ${currentModel.displayName} preserves current quality while capturing execution discounts on the actual traffic.`
          : `${currentModel.displayName} is already the lowest-cost eligible option for this quality requirement.`,
    });
  }

  // Scenario 2: Full model replacement (evaluate eligible alternatives cheaper than baseline)
  if (options.modelReplacement) {
    const minRank = QUALITY_TIER_RANK[REQUIRED_MIN_TIER[workload.qualityRequirement]];
    const cheaperEligible = MODELS.filter((m) => {
      if (m.id === currentModel.id) return false;
      if (m.contextWindow < totalTokens) return false;
      return QUALITY_TIER_RANK[m.taskTiers[workload.taskType]] >= minRank;
    });

    for (const candidate of cheaperEligible) {
      const candidateBaseline = calculateBaselineMonthlyCost(
        candidate,
        workload.monthlyRequests,
        workload.avgInputTokens,
        workload.avgOutputTokens,
      );
      if (candidateBaseline >= baseline) continue;

      const replacementSavings = baseline - candidateBaseline;
      // Caching & batch evaluated on the REPLACEMENT model (prevents double-counting!)
      const mod = evaluateTrafficModifiers(
        candidate,
        workload.monthlyRequests,
        workload.avgInputTokens,
        workload.avgOutputTokens,
        workload.repeatedPrefixPct,
        workload.batchEligiblePct,
        options.promptCaching,
        options.batchProcessing,
      );
      const committedSavings = options.committedCapacity
        ? mod.finalCost * COMMITTED_CAPACITY_DISCOUNT_RATE
        : 0;
      const finalCost = mod.finalCost - committedSavings;

      scenarios.push({
        kind: "replace_model",
        targetModel: candidate,
        routingDetail: null,
        costAfterModelOrRouting: candidateBaseline,
        costAfterCachingAndBatch: mod.finalCost,
        finalMonthlyCost: finalCost,
        levers: {
          modelReplacement: replacementSavings,
          intelligentRouting: 0,
          promptCaching: mod.cachingSavings,
          batchProcessing: mod.batchSavings,
          committedCapacity: committedSavings,
        },
        modifierNote: mod.strategyNote,
        summary: `Switch ${currentModel.displayName} → ${candidate.displayName}`,
        reason: `${candidate.displayName} meets your "${workload.qualityRequirement.replaceAll("_", " ")}" bar (${candidate.taskTiers[workload.taskType]} tier) at ${((1 - candidateBaseline / baseline) * 100).toFixed(0)}% lower token cost.`,
      });
    }
  }

  // Scenario 3: Hybrid intelligent routing (easy slice → cheap model, hard slice → current model)
  if (options.intelligentRouting) {
    const target = findRoutingTarget(
      currentModel,
      workload.taskType,
      workload.qualityRequirement,
      workload.avgInputTokens,
      workload.avgOutputTokens,
      workload.monthlyRequests,
    );
    if (target) {
      const easyRequests = workload.monthlyRequests * target.easyShare;
      const hardRequests = workload.monthlyRequests * target.hardShare;

      const easyBaseline = calculateBaselineMonthlyCost(
        target.easyModel,
        easyRequests,
        workload.avgInputTokens,
        workload.avgOutputTokens,
      );
      const hardBaseline = calculateBaselineMonthlyCost(
        currentModel,
        hardRequests,
        workload.avgInputTokens,
        workload.avgOutputTokens,
      );
      const routedBaseline = easyBaseline + hardBaseline;

      if (routedBaseline < baseline) {
        const routingSavings = baseline - routedBaseline;
        const easyMod = evaluateTrafficModifiers(
          target.easyModel,
          easyRequests,
          workload.avgInputTokens,
          workload.avgOutputTokens,
          workload.repeatedPrefixPct,
          workload.batchEligiblePct,
          options.promptCaching,
          options.batchProcessing,
        );
        const hardMod = evaluateTrafficModifiers(
          currentModel,
          hardRequests,
          workload.avgInputTokens,
          workload.avgOutputTokens,
          workload.repeatedPrefixPct,
          workload.batchEligiblePct,
          options.promptCaching,
          options.batchProcessing,
        );

        const combinedAfterMods = easyMod.finalCost + hardMod.finalCost;
        const combinedCaching = easyMod.cachingSavings + hardMod.cachingSavings;
        const combinedBatch = easyMod.batchSavings + hardMod.batchSavings;
        const committedSavings = options.committedCapacity
          ? combinedAfterMods * COMMITTED_CAPACITY_DISCOUNT_RATE
          : 0;
        const finalCost = combinedAfterMods - committedSavings;

        scenarios.push({
          kind: "hybrid_routing",
          targetModel: target.easyModel,
          routingDetail: {
            easyModelId: target.easyModel.id,
            easyModelName: target.easyModel.displayName,
            easySharePct: Math.round(target.easyShare * 100),
            hardSharePct: Math.round(target.hardShare * 100),
            rationale: target.rationale,
          },
          costAfterModelOrRouting: routedBaseline,
          costAfterCachingAndBatch: combinedAfterMods,
          finalMonthlyCost: finalCost,
          levers: {
            modelReplacement: 0,
            intelligentRouting: routingSavings,
            promptCaching: combinedCaching,
            batchProcessing: combinedBatch,
            committedCapacity: committedSavings,
          },
          modifierNote: `Easy slice (${Math.round(target.easyShare * 100)}%): ${easyMod.strategyNote} Hard slice (${Math.round(target.hardShare * 100)}%): ${hardMod.strategyNote}`,
          summary: `Route ${Math.round(target.easyShare * 100)}% → ${target.easyModel.displayName}, keep ${Math.round(target.hardShare * 100)}% on ${currentModel.displayName}`,
          reason: target.rationale,
        });
      }
    }
  }

  // Pick the cheapest eligible scenario (strict deterministic tie-breaker: keep_current > replace_model > hybrid_routing)
  const orderTie: Record<ScenarioKind, number> = {
    keep_current: 0,
    replace_model: 1,
    hybrid_routing: 2,
  };

  scenarios.sort((a, b) => {
    const diff = a.finalMonthlyCost - b.finalMonthlyCost;
    if (Math.abs(diff) > 1e-9) return diff;
    return orderTie[a.kind] - orderTie[b.kind];
  });

  const best = scenarios[0]!;
  const monthlySavings = Math.max(0, baseline - best.finalMonthlyCost);
  const savingsPct = baseline > 0 ? (monthlySavings / baseline) * 100 : 0;
  const alreadyEfficient =
    best.kind === "keep_current" &&
    best.levers.promptCaching < 1 &&
    best.levers.batchProcessing < 1;

  return {
    workloadId: workload.id,
    workloadName: workload.name,
    provider: workload.provider,
    currentModelId: currentModel.id,
    currentModelName: currentModel.displayName,
    currentQualityTier: currentModel.taskTiers[workload.taskType],
    monthlyRequests: workload.monthlyRequests,
    avgInputTokens: workload.avgInputTokens,
    avgOutputTokens: workload.avgOutputTokens,
    taskType: workload.taskType,
    qualityRequirement: workload.qualityRequirement,
    repeatedPrefixPct: workload.repeatedPrefixPct,
    batchEligiblePct: workload.batchEligiblePct,
    baselineMonthlyCost: baseline,
    recommendedScenario: best.kind,
    recommendedSummary: best.summary,
    recommendedReason: best.reason,
    targetModelId: best.targetModel?.id ?? null,
    targetModelName: best.targetModel?.displayName ?? null,
    routingDetail: best.routingDetail,
    costAfterModelOrRouting: best.costAfterModelOrRouting,
    costAfterCachingAndBatch: best.costAfterCachingAndBatch,
    finalMonthlyCost: best.finalMonthlyCost,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    savingsPct,
    levers: best.levers,
    modifierNote: best.modifierNote,
    topAlternatives,
    alreadyEfficient,
    warnings,
  };
}

function buildRoadmap(results: WorkloadOptimizationResult[]): RoadmapAction[] {
  const actions: RoadmapAction[] = [];

  for (const r of results) {
    if (r.levers.promptCaching >= 0.5) {
      const effort = effortFromAction("promptCaching");
      actions.push({
        id: `${r.workloadId}-caching`,
        workloadId: r.workloadId,
        workloadName: r.workloadName,
        title: `Enable prompt caching on ${r.targetModelName ?? r.currentModelName}`,
        lever: "promptCaching",
        monthlySavings: r.levers.promptCaching,
        effort,
        priorityScore: r.levers.promptCaching * EFFORT_WEIGHT[effort],
        reason: r.modifierNote,
        qualityRisk: "None — identical model weights and outputs.",
        migrationAdvice: "Place static system instructions and shared context at the start of every prompt.",
      });
    }
    if (r.levers.modelReplacement >= 0.5) {
      const effort = effortFromAction("modelReplacement");
      actions.push({
        id: `${r.workloadId}-replace`,
        workloadId: r.workloadId,
        workloadName: r.workloadName,
        title: `Replace ${r.currentModelName} with ${r.targetModelName}`,
        lever: "modelReplacement",
        monthlySavings: r.levers.modelReplacement,
        effort,
        priorityScore: r.levers.modelReplacement * EFFORT_WEIGHT[effort],
        reason: r.recommendedReason,
        qualityRisk: "Moderate — verify formatting, edge-case accuracy, and latency parity.",
        migrationAdvice: "Run an offline eval on 100–200 real production prompts before shifting 100% of traffic.",
      });
    }
    if (r.levers.intelligentRouting >= 0.5 && r.routingDetail) {
      const effort = effortFromAction("intelligentRouting");
      actions.push({
        id: `${r.workloadId}-routing`,
        workloadId: r.workloadId,
        workloadName: r.workloadName,
        title: `Route ${r.routingDetail.easySharePct}% of easy traffic to ${r.routingDetail.easyModelName}`,
        lever: "intelligentRouting",
        monthlySavings: r.levers.intelligentRouting,
        effort,
        priorityScore: r.levers.intelligentRouting * EFFORT_WEIGHT[effort],
        reason: r.routingDetail.rationale,
        qualityRisk: "Low–Moderate — misclassified hard prompts can hurt answer quality if fallback confidence is too low.",
        migrationAdvice: "Start in shadow mode and escalate uncertain responses back to the primary model.",
      });
    }
    if (r.levers.batchProcessing >= 0.5) {
      const effort = effortFromAction("batchProcessing");
      actions.push({
        id: `${r.workloadId}-batch`,
        workloadId: r.workloadId,
        workloadName: r.workloadName,
        title: `Move ${r.batchEligiblePct}% of async traffic to Batch API`,
        lever: "batchProcessing",
        monthlySavings: r.levers.batchProcessing,
        effort,
        priorityScore: r.levers.batchProcessing * EFFORT_WEIGHT[effort],
        reason: "Asynchronous workloads that tolerate up to 24h turnaround capture provider batch discounts.",
        qualityRisk: "None on output quality; requires queueing and webhook/polling handling.",
        migrationAdvice: "Split nightly/backfill jobs from live user-facing endpoints.",
      });
    }
  }

  const totalCommitted = results.reduce(
    (sum, r) => sum + r.levers.committedCapacity,
    0,
  );
  if (totalCommitted >= 1) {
    const effort = effortFromAction("committedCapacity");
    actions.push({
      id: "portfolio-committed-capacity",
      workloadId: "portfolio",
      workloadName: "All workloads",
      title: "Lock in committed-use capacity with Meterline (assumed 20% off)",
      lever: "committedCapacity",
      monthlySavings: totalCommitted,
      effort,
      priorityScore: totalCommitted * EFFORT_WEIGHT[effort],
      reason: "Applied last to remaining eligible spend after engineering optimizations so savings are never overstated.",
      qualityRisk: "Commercial commitment risk if usage drops materially below committed volume.",
      migrationAdvice: "Right-size models and caching first, then commit ~70–80% of steady-state baseline spend.",
    });
  }

  return actions.sort((a, b) => b.priorityScore - a.priorityScore);
}

/**
 * Full portfolio audit entrypoint. Pure deterministic function with zero side effects.
 */
export function runCostAudit(
  workloads: WorkloadLine[],
  options: OptimizationOptions = DEFAULT_OPTIMIZATION_OPTIONS,
): AuditReportResult {
  const results = workloads.map((w) => optimizeWorkload(w, options));

  const baselineMonthlyCost = results.reduce(
    (sum, r) => sum + r.baselineMonthlyCost,
    0,
  );
  const optimizedMonthlyCost = results.reduce(
    (sum, r) => sum + r.finalMonthlyCost,
    0,
  );

  const levers: LeverBreakdown = {
    modelReplacement: results.reduce((s, r) => s + r.levers.modelReplacement, 0),
    intelligentRouting: results.reduce((s, r) => s + r.levers.intelligentRouting, 0),
    promptCaching: results.reduce((s, r) => s + r.levers.promptCaching, 0),
    batchProcessing: results.reduce((s, r) => s + r.levers.batchProcessing, 0),
    committedCapacity: results.reduce((s, r) => s + r.levers.committedCapacity, 0),
  };

  const sumOfLeverSavings =
    levers.modelReplacement +
    levers.intelligentRouting +
    levers.promptCaching +
    levers.batchProcessing +
    levers.committedCapacity;

  const monthlySavings = Math.max(0, baselineMonthlyCost - optimizedMonthlyCost);
  const savingsPct =
    baselineMonthlyCost > 0 ? (monthlySavings / baselineMonthlyCost) * 100 : 0;

  let conversionTier: AuditReportResult["conversionTier"] = "moderate_savings";
  if (monthlySavings >= 1000) {
    conversionTier = "high_savings";
  } else if (monthlySavings < 50) {
    conversionTier = "low_savings";
  }

  const assumptions = [
    `Baseline uses published standard list pricing verified on ${PRICING_VERSION} (no existing enterprise discounts assumed).`,
    "Lever order to prevent double-counting: (1) choose cheapest eligible base scenario (keep, replace, or hybrid route), (2) apply compatible prompt caching & batch API discounts to that scenario's actual models/slices, (3) apply assumed 20% Meterline committed-capacity discount last.",
    "Prompt caching assumes an 85% steady-state cache hit rate on repeated prefixes meeting each provider's minimum token threshold; Anthropic 5-min TTL write premiums (1.25x) are deducted.",
    "Where batch and prompt caching do not clearly stack (OpenAI, Gemini, Mistral, Groq), the engine selects the cheaper compatible option per traffic slice.",
    "DeepSeek models are conservatively priced at Peak UTC rates; off-peak scheduling (outside 01:00–04:00 and 06:00–10:00 UTC weekdays) is 50% cheaper.",
    "Meterline's 20% committed-capacity discount is an illustrative commercial assumption for this tool, not an independently verified third-party provider rate.",
    "Quality recommendations are evaluation candidates based on task-specific benchmarks — always test on representative production prompts before switching.",
  ];

  return {
    pricingVersion: PRICING_VERSION,
    baselineMonthlyCost,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings: monthlySavings * 12,
    savingsPct,
    levers,
    sumOfLeverSavings,
    conversionTier,
    workloads: results,
    roadmap: buildRoadmap(results),
    optionsUsed: options,
    assumptions,
  };
}
