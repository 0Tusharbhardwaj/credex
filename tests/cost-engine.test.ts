import { describe, expect, it } from "vitest";
import { calculateBaselineMonthlyCost } from "@/lib/engine/baseline";
import { evaluatePromptCaching } from "@/lib/engine/caching";
import { evaluateTrafficModifiers } from "@/lib/engine/batch";
import { optimizeWorkload, runCostAudit } from "@/lib/engine/optimizer";
import { SAMPLE_WORKLOADS } from "@/lib/engine/sample";
import { getModelById, MODELS, PROVIDERS } from "@/lib/models/registry";
import type { WorkloadLine } from "@/lib/schemas/workload";

describe("Model Registry completeness", () => {
  it("supports all 6 required providers with at least 18 distinct verified models", () => {
    const providerIds = Object.keys(PROVIDERS);
    expect(providerIds).toEqual(
      expect.arrayContaining(["openai", "anthropic", "google", "mistral", "deepseek", "groq"]),
    );
    expect(MODELS.length).toBeGreaterThanOrEqual(18);
    const ids = new Set(MODELS.map((m) => m.id));
    expect(ids.size).toBe(MODELS.length);
  });
});

describe("Deterministic Cost Engine", () => {
  it("1. calculates baseline monthly cost accurately from per-1M token pricing", () => {
    const model = getModelById("gpt-4o")!; // $2.50 in / $10.00 out
    // 100,000 req * (1,000 * 2.5 + 500 * 10) / 1,000,000 = 100,000 * 0.0075 = $750
    const cost = calculateBaselineMonthlyCost(model, 100_000, 1_000, 500);
    expect(cost).toBeCloseTo(750, 6);
  });

  it("2. applies long-context threshold pricing (Haiku 5.5 > 100K input tokens)", () => {
    const haiku = getModelById("claude-haiku-5.5")!;
    const shortCost = calculateBaselineMonthlyCost(haiku, 1_000, 50_000, 1_000);
    // 1000 * (50,000 * 0.10 + 1,000 * 0.50) / 1M = $5.50
    expect(shortCost).toBeCloseTo(5.5, 6);

    const longCost = calculateBaselineMonthlyCost(haiku, 1_000, 120_000, 1_000);
    // 1000 * (120,000 * 0.50 + 1,000 * 2.50) / 1M = $62.50
    expect(longCost).toBeCloseTo(62.5, 6);
  });

  it("3. selects a strictly cheaper eligible model when model replacement is enabled", () => {
    const workload: WorkloadLine = {
      id: "w1",
      name: "Ticket tagging",
      provider: "anthropic",
      modelId: "claude-opus-5.5",
      monthlyRequests: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    };
    const res = optimizeWorkload(workload, {
      modelReplacement: true,
      intelligentRouting: false,
      promptCaching: false,
      batchProcessing: false,
      committedCapacity: false,
    });
    expect(res.recommendedScenario).toBe("replace_model");
    expect(res.finalMonthlyCost).toBeLessThan(res.baselineMonthlyCost);
    expect(res.targetModelId).not.toBe("claude-opus-5.5");
    expect(res.topAlternatives.length).toBe(3);
  });

  it("4. enforces quality requirement (must_stay_frontier only considers frontier-tier models)", () => {
    const workload: WorkloadLine = {
      id: "w-frontier",
      name: "Mission-critical agent",
      provider: "anthropic",
      modelId: "claude-opus-5.5",
      monthlyRequests: 20_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 800,
      taskType: "agentic_multistep",
      qualityRequirement: "must_stay_frontier",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    };
    const res = optimizeWorkload(workload, {
      modelReplacement: true,
      intelligentRouting: true,
      promptCaching: false,
      batchProcessing: false,
      committedCapacity: false,
    });
    for (const alt of res.topAlternatives) {
      expect(alt.qualityTier).toBe("frontier");
    }
    if (res.targetModelId) {
      const target = getModelById(res.targetModelId)!;
      expect(target.taskTiers.agentic_multistep).toBe("frontier");
    }
  });

  it("5. calculates prompt caching including Anthropic explicit write surcharge and min-prefix gate", () => {
    const opus = getModelById("claude-opus-5.5")!; // $4 in, $5 write, $0.20 read, min 1024, 0.85 hit
    // Below minimum prefix (500 tokens < 1024)
    const tooShort = evaluatePromptCaching(opus, 10_000, 1_000, 50);
    expect(tooShort.eligible).toBe(false);
    expect(tooShort.monthlySavings).toBe(0);

    // Above minimum prefix (2,000 token prefix out of 4,000 input)
    const eligible = evaluatePromptCaching(opus, 10_000, 4_000, 50);
    expect(eligible.eligible).toBe(true);
    // Expected per req: uncached 2000*$4 + read 2000*0.85*$0.20 + write 2000*0.15*$5.00 = 8000 + 340 + 1500 = 9840 / 1M
    const expectedWithCache = (10_000 * 9_840) / 1_000_000;
    const expectedBase = (10_000 * 4_000 * 4) / 1_000_000;
    expect(eligible.monthlyInputCostWithCache).toBeCloseTo(expectedWithCache, 6);
    expect(eligible.monthlySavings).toBeCloseTo(expectedBase - expectedWithCache, 6);
  });

  it("6. evaluates batch processing and prevents invalid batch+caching stacking on non-stacking providers", () => {
    const gpt41 = getModelById("gpt-4.1")!; // batch 50%, stacksWithCaching: false
    const res = evaluateTrafficModifiers(
      gpt41,
      100_000,
      2_000,
      200,
      60, // 1,200 repeated prefix (>1024)
      100, // 100% batch eligible
      true,
      true,
    );
    const base = calculateBaselineMonthlyCost(gpt41, 100_000, 2_000, 200);
    // Exact reconciliation: caching + batch === base - final
    expect(res.cachingSavings + res.batchSavings).toBeCloseTo(base - res.finalCost, 6);
    // Because OpenAI does not stack batch+cache, one lever wins the 100% batch slice (never both stacked)
    expect(res.finalCost).toBeGreaterThanOrEqual(base * 0.49);
  });

  it("7. stacks batch and caching linearly on Anthropic models without double-counting", () => {
    const sonnet = getModelById("claude-sonnet-5.5")!;
    const base = calculateBaselineMonthlyCost(sonnet, 50_000, 4_000, 400);
    const res = evaluateTrafficModifiers(
      sonnet,
      50_000,
      4_000,
      400,
      50, // 2,000 repeated prefix
      100,
      true,
      true,
    );
    expect(res.cachingApplied).toBe(true);
    expect(res.batchApplied).toBe(true);
    expect(res.cachingSavings + res.batchSavings).toBeCloseTo(base - res.finalCost, 6);
  });

  it("8. calculates intelligent routing savings and keeps frontier tasks safe", () => {
    const workload: WorkloadLine = {
      id: "route-chat",
      name: "Live chat",
      provider: "openai",
      modelId: "gpt-4o",
      monthlyRequests: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 300,
      taskType: "chat",
      qualityRequirement: "good_enough_is_fine",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    };
    const res = optimizeWorkload(workload, {
      modelReplacement: false,
      intelligentRouting: true,
      promptCaching: false,
      batchProcessing: false,
      committedCapacity: false,
    });
    expect(res.recommendedScenario).toBe("hybrid_routing");
    expect(res.routingDetail?.easySharePct).toBe(55);
    expect(res.routingDetail?.hardSharePct).toBe(45);
    expect(res.levers.intelligentRouting).toBeCloseTo(res.baselineMonthlyCost - res.finalMonthlyCost, 6);
  });

  it("9. applies Meterline 20% committed capacity strictly last to remaining spend", () => {
    const workload = SAMPLE_WORKLOADS[0]!;
    const withoutCommit = optimizeWorkload(workload, {
      modelReplacement: true,
      intelligentRouting: true,
      promptCaching: true,
      batchProcessing: true,
      committedCapacity: false,
    });
    const withCommit = optimizeWorkload(workload, {
      modelReplacement: true,
      intelligentRouting: true,
      promptCaching: true,
      batchProcessing: true,
      committedCapacity: true,
    });
    expect(withCommit.levers.committedCapacity).toBeCloseTo(
      withoutCommit.finalMonthlyCost * 0.2,
      6,
    );
    expect(withCommit.finalMonthlyCost).toBeCloseTo(
      withoutCommit.finalMonthlyCost * 0.8,
      6,
    );
  });

  it("10. guarantees zero double-counting across ALL 5 levers in multi-workload audits", () => {
    const report = runCostAudit(SAMPLE_WORKLOADS);
    expect(report.sumOfLeverSavings).toBeCloseTo(
      report.baselineMonthlyCost - report.optimizedMonthlyCost,
      6,
    );
    expect(report.annualSavings).toBeCloseTo(report.monthlySavings * 12, 6);
    for (const w of report.workloads) {
      const sum =
        w.levers.modelReplacement +
        w.levers.intelligentRouting +
        w.levers.promptCaching +
        w.levers.batchProcessing +
        w.levers.committedCapacity;
      expect(sum).toBeCloseTo(w.baselineMonthlyCost - w.finalMonthlyCost, 6);
      expect(w.finalMonthlyCost).toBeGreaterThanOrEqual(0);
    }
  });

  it("11. handles unsupported optimizations gracefully (DeepSeek has no Batch API)", () => {
    const deepseek = getModelById("deepseek-v4-pro")!;
    const res = evaluateTrafficModifiers(
      deepseek,
      50_000,
      1_500,
      300,
      0,
      100,
      false,
      true,
    );
    expect(res.batchApplied).toBe(false);
    expect(res.batchSavings).toBe(0);
    expect(res.strategyNote).toMatch(/does not offer a Batch API/i);
  });

  it("12. handles zero-cost and already-efficient workloads honestly", () => {
    const zeroWorkload: WorkloadLine = {
      id: "zero",
      name: "Empty",
      provider: "groq",
      modelId: "llama-3.1-8b-instant",
      monthlyRequests: 0,
      avgInputTokens: 500,
      avgOutputTokens: 100,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    };
    const zeroReport = runCostAudit([zeroWorkload]);
    expect(zeroReport.baselineMonthlyCost).toBe(0);
    expect(zeroReport.monthlySavings).toBe(0);
    expect(zeroReport.conversionTier).toBe("low_savings");

    const alreadyOptimal: WorkloadLine = {
      id: "optimal",
      name: "Tiny tagger",
      provider: "groq",
      modelId: "llama-3.1-8b-instant",
      monthlyRequests: 10_000,
      avgInputTokens: 200,
      avgOutputTokens: 20,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixPct: 0,
      batchEligiblePct: 0,
    };
    const optReport = runCostAudit([alreadyOptimal], {
      modelReplacement: true,
      intelligentRouting: true,
      promptCaching: true,
      batchProcessing: true,
      committedCapacity: false,
    });
    expect(optReport.monthlySavings).toBe(0);
    expect(optReport.workloads[0]?.alreadyEfficient).toBe(true);
    expect(optReport.conversionTier).toBe("low_savings");
  });
});
