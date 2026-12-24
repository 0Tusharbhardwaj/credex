"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowDownRight,
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Share2,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { runCostAudit, type AuditReportResult } from "@/lib/engine/optimizer";
import { PROVIDERS, getModelById } from "@/lib/models/registry";
import {
  DEFAULT_OPTIMIZATION_OPTIONS,
  TASK_TYPE_LABELS,
  QUALITY_REQUIREMENT_LABELS,
  type OptimizationOptions,
  type WorkloadLine,
} from "@/lib/schemas/workload";
import {
  formatCurrency,
  formatExactCurrency,
  formatNumber,
  formatPercent,
} from "@/lib/utils";
import { LeadCaptureCard } from "@/components/report/LeadCaptureCard";

const SavingsWaterfall = dynamic(
  () =>
    import("@/components/report/SavingsWaterfall").then(
      (mod) => mod.SavingsWaterfall,
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[290px] w-full items-center justify-center rounded-md bg-[#F7F8F3] text-xs text-[#547663]">
        Loading chart…
      </div>
    ),
  },
);

interface ReportViewProps {
  workloads: WorkloadLine[];
  initialOptions?: OptimizationOptions;
  initialReport?: AuditReportResult;
  publicSlug?: string | null;
  onEditWorkload?: () => void;
  consultationUrl?: string | null;
  isPublicSnapshot?: boolean;
}

const SIMULATOR_LEVERS: Array<{
  key: keyof OptimizationOptions;
  label: string;
  desc: string;
}> = [
  {
    key: "modelReplacement",
    label: "Model replacement",
    desc: "Switch to cheaper model meeting quality tier",
  },
  {
    key: "intelligentRouting",
    label: "Intelligent routing",
    desc: "Hybrid split: easy traffic to smaller model",
  },
  {
    key: "promptCaching",
    label: "Prompt caching",
    desc: "Provider-accurate cache reads & writes",
  },
  {
    key: "batchProcessing",
    label: "Batch API (24h)",
    desc: "50% off eligible async traffic where supported",
  },
  {
    key: "committedCapacity",
    label: "Committed capacity*",
    desc: "Assumed 20% Meterline discount applied last",
  },
];

export function ReportView({
  workloads,
  initialOptions = DEFAULT_OPTIMIZATION_OPTIONS,
  initialReport,
  publicSlug: initialSlug = null,
  onEditWorkload,
  consultationUrl,
  isPublicSnapshot = false,
}: ReportViewProps) {
  const [options, setOptions] = useState<OptimizationOptions>(initialOptions);
  const [slug, setSlug] = useState<string | null>(initialSlug);
  const [savedOptionsKey, setSavedOptionsKey] = useState<string | null>(
    initialSlug ? JSON.stringify(initialOptions) : null,
  );
  const [savingLink, setSavingLink] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const currentOptionsKey = JSON.stringify(options);
  const isSlugFresh = Boolean(slug && savedOptionsKey === currentOptionsKey);

  // Recalculate deterministically whenever simulator toggles change
  const report = useMemo(() => {
    const isInitial =
      initialReport &&
      options.modelReplacement === initialOptions.modelReplacement &&
      options.intelligentRouting === initialOptions.intelligentRouting &&
      options.promptCaching === initialOptions.promptCaching &&
      options.batchProcessing === initialOptions.batchProcessing &&
      options.committedCapacity === initialOptions.committedCapacity;
    if (isInitial) return initialReport;
    return runCostAudit(workloads, options);
  }, [workloads, options, initialReport, initialOptions]);

  function toggleLever(key: keyof OptimizationOptions) {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  async function ensureSaved(): Promise<string | null> {
    // Reuse existing slug only when the simulator toggles still match the saved snapshot
    if (slug && savedOptionsKey === currentOptionsKey) return slug;
    setSavingLink(true);
    setSaveError(null);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workloads, options }),
      });
      const payload = (await res.json()) as { slug?: string; error?: string };
      if (!res.ok || !payload.slug) {
        setSaveError(
          payload.error ||
            "Could not create a public share link right now.",
        );
        return null;
      }
      setSlug(payload.slug);
      setSavedOptionsKey(currentOptionsKey);
      return payload.slug;
    } catch {
      setSaveError("Network error while saving report.");
      return null;
    } finally {
      setSavingLink(false);
    }
  }

  async function handleCopyLink() {
    const activeSlug = await ensureSaved();
    if (!activeSlug) return;
    const url = `${window.location.origin}/report/${activeSlug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setSaveError(`Copy this URL: ${url}`);
    }
  }

  async function handleNativeShare() {
    const activeSlug = await ensureSaved();
    if (!activeSlug) return;
    const url = `${window.location.origin}/report/${activeSlug}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "TokenTrim LLM Cost Audit",
          text: `Found ${formatCurrency(report.annualSavings)}/year in potential LLM API savings.`,
          url,
        });
        return;
      } catch {
        // User cancelled or share failed; fall back to clipboard copy
      }
    }
    handleCopyLink();
  }

  const reconciliationDiff = Math.abs(
    report.sumOfLeverSavings -
      (report.baselineMonthlyCost - report.optimizedMonthlyCost),
  );

  return (
    <div className="space-y-8">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {onEditWorkload ? (
            <button
              type="button"
              onClick={onEditWorkload}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-3 py-1.5 text-sm font-medium text-[#19251C] transition-colors hover:bg-[#EFF2E9]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Edit workload
            </button>
          ) : (
            <Link
              href="/optimize"
              className="inline-flex items-center gap-1.5 rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-3 py-1.5 text-sm font-medium text-[#19251C] transition-colors hover:bg-[#EFF2E9]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Audit your own workload
            </Link>
          )}
          {isPublicSnapshot && (
            <span className="inline-flex items-center gap-1.5 rounded border border-[#DCE2D5] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#547663]">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Public snapshot · Zero PII
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            disabled={savingLink}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-3 py-1.5 text-sm font-medium text-[#19251C] transition-colors hover:bg-[#EFF2E9] disabled:opacity-60"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#1E5622]" aria-hidden="true" />
                Link copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                {savingLink ? "Saving..." : "Copy report link"}
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            disabled={savingLink}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#19251C] px-3 py-1.5 text-sm font-semibold text-[#C9F875] transition-colors hover:bg-[#27382B] disabled:opacity-60"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
            Share
          </button>
        </div>
      </div>

      {slug && !isPublicSnapshot && isSlugFresh && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#DCE2D5] bg-[#FFFFFF] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-[#3D5245]">
            <Link2 className="h-3.5 w-3.5 text-[#547663]" aria-hidden="true" />
            <span>Public link ready (email &amp; company name stripped):</span>
            <Link
              href={`/report/${slug}`}
              className="font-mono font-semibold text-[#19251C] underline underline-offset-2"
            >
              /report/{slug}
            </Link>
          </div>
          <Link
            href={`/report/${slug}`}
            className="inline-flex items-center gap-1 font-semibold text-[#547663] hover:text-[#19251C]"
          >
            Open link
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </Link>
        </div>
      )}

      {saveError && (
        <div
          role="alert"
          className="rounded-md border border-[#9B1C1C]/30 bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#9B1C1C]"
        >
          {saveError}
        </div>
      )}

      {/* Headline Financial Metrics */}
      <section className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7ECE1] pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#547663]">
              LLM Cost Audit Summary
            </p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-[#19251C] sm:text-2xl">
              {report.conversionTier === "low_savings"
                ? "Your current stack is already running efficiently"
                : `Estimated ${formatPercent(report.savingsPct)} cost reduction identified`}
            </h1>
          </div>
          <span className="rounded border border-[#DCE2D5] bg-[#F7F8F3] px-2.5 py-1 text-xs font-medium text-[#547663]">
            Pricing verified {report.pricingVersion}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-md border border-[#E7ECE1] bg-[#F7F8F3]/60 p-4">
            <p className="text-xs font-medium text-[#547663]">Current monthly spend</p>
            <p className="mt-1.5 text-3xl font-bold tracking-tight text-[#19251C] tabular-nums">
              {formatCurrency(report.baselineMonthlyCost)}
            </p>
            <p className="mt-1 text-xs text-[#547663] tabular-nums">
              {formatCurrency(report.baselineMonthlyCost * 12)} / year list price
            </p>
          </div>

          <div className="rounded-md border border-[#E7ECE1] bg-[#F7F8F3]/60 p-4">
            <p className="text-xs font-medium text-[#547663]">Optimized monthly</p>
            <p className="mt-1.5 text-3xl font-bold tracking-tight text-[#19251C] tabular-nums">
              {formatCurrency(report.optimizedMonthlyCost)}
            </p>
            <p className="mt-1 text-xs text-[#547663] tabular-nums">
              {formatCurrency(report.optimizedMonthlyCost * 12)} / year
            </p>
          </div>

          <div className="rounded-md border border-[#E7ECE1] bg-[#F7F8F3]/60 p-4">
            <p className="text-xs font-medium text-[#547663]">Monthly savings</p>
            <p className="mt-1.5 text-3xl font-bold tracking-tight text-[#1E5622] tabular-nums">
              {formatCurrency(report.monthlySavings)}
            </p>
            <p className="mt-1 inline-flex items-center text-xs font-semibold text-[#1E5622] tabular-nums">
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              {formatPercent(report.savingsPct, 1)} reduction
            </p>
          </div>

          <div className="rounded-md bg-[#F0F7E2] p-4 ring-1 ring-[#C9F875]">
            <p className="text-xs font-semibold text-[#1E5622]">Annual savings</p>
            <p className="mt-1.5 text-3xl font-bold tracking-tight text-[#19251C] tabular-nums">
              {formatCurrency(report.annualSavings)}
            </p>
            <p className="mt-1 text-xs text-[#3D5245]">
              Reconciles exactly with levers below
            </p>
          </div>
        </div>
      </section>

      {/* Interactive Simulator + Waterfall Chart */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-5 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-bold tracking-tight text-[#19251C]">
            Interactive optimization simulator
          </h2>
          <p className="mt-1 text-xs text-[#4F6155]">
            Toggle any lever to re-run the deterministic engine live without double-counting.
          </p>

          <div className="mt-4 space-y-2.5">
            {SIMULATOR_LEVERS.map((item) => {
              const checked = options[item.key];
              const leverSavings = report.levers[item.key];
              return (
                <label
                  key={item.key}
                  className={`flex cursor-pointer items-start justify-between gap-3 rounded-md border px-3.5 py-2.5 transition-colors ${
                    checked
                      ? "border-[#547663] bg-[#F7F8F3]"
                      : "border-[#E7ECE1] bg-[#FFFFFF] hover:bg-[#F7F8F3]/50"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleLever(item.key)}
                      className="mt-0.5 h-4 w-4 rounded border-[#547663] accent-[#19251C]"
                    />
                    <div>
                      <span className="block text-sm font-semibold text-[#19251C]">
                        {item.label}
                      </span>
                      <span className="block text-[11px] text-[#4F6155]">
                        {item.desc}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-semibold text-[#1E5622] tabular-nums">
                    {leverSavings > 0.01 ? `-${formatCurrency(leverSavings)}` : "$0"}
                  </span>
                </label>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] text-[#547663]">
            *Committed capacity is Meterline&apos;s hypothetical flat 20% discount applied last to remaining spend.
          </p>
        </div>

        <div className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-5 sm:p-6 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-tight text-[#19251C]">
                Monthly savings bridge
              </h2>
              <p className="text-xs text-[#4F6155]">
                Each bar is the marginal delta after the prior optimization stage.
              </p>
            </div>
            <span className="text-[11px] font-medium text-[#1E5622] tabular-nums">
              {reconciliationDiff < 0.01
                ? "✓ Reconciles to $0.00 diff"
                : `Diff: ${formatExactCurrency(reconciliationDiff)}`}
            </span>
          </div>

          <SavingsWaterfall report={report} />

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-[#E7ECE1] pt-3 text-xs sm:grid-cols-3">
            <div>
              <span className="text-[#547663]">Sum of levers</span>
              <p className="font-semibold text-[#19251C] tabular-nums">
                {formatExactCurrency(report.sumOfLeverSavings)}/mo
              </p>
            </div>
            <div>
              <span className="text-[#547663]">Baseline − Optimized</span>
              <p className="font-semibold text-[#19251C] tabular-nums">
                {formatExactCurrency(
                  report.baselineMonthlyCost - report.optimizedMonthlyCost,
                )}
                /mo
              </p>
            </div>
            <div>
              <span className="text-[#547663]">Order applied</span>
              <p className="font-medium text-[#19251C]">
                Model/Route → Cache/Batch → Commit
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Lead Capture (strictly AFTER displaying results!) */}
      <LeadCaptureCard
        conversionTier={report.conversionTier}
        monthlySavings={report.monthlySavings}
        reportSlug={isSlugFresh ? slug : null}
        onEnsureSaved={ensureSaved}
        consultationUrl={consultationUrl}
      />

      {/* Per-workload breakdown + Top 3 Alternatives */}
      <section className="space-y-5">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#19251C]">
            Per-workload breakdown &amp; top alternatives
          </h2>
          <p className="text-sm text-[#4F6155]">
            Every recommendation respects your task type, context window, and quality floor.
          </p>
        </div>

        {report.workloads.map((w) => {
          const currentSpec = getModelById(w.currentModelId);
          return (
            <article
              key={w.workloadId}
              className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-5 sm:p-6"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-[#E7ECE1] pb-4 sm:flex-row sm:items-start">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#19251C]">
                      {w.workloadName}
                    </h3>
                    <span className="rounded bg-[#EFF2E9] px-2 py-0.5 text-[11px] font-medium text-[#3D5245]">
                      {TASK_TYPE_LABELS[w.taskType]}
                    </span>
                    <span className="rounded border border-[#DCE2D5] px-2 py-0.5 text-[11px] font-medium text-[#547663]">
                      {QUALITY_REQUIREMENT_LABELS[w.qualityRequirement]}
                    </span>
                  </div>
                  <p className="text-xs text-[#4F6155] tabular-nums">
                    {formatNumber(w.monthlyRequests)} req/mo · {formatNumber(w.avgInputTokens)} in /{" "}
                    {formatNumber(w.avgOutputTokens)} out tokens · {w.repeatedPrefixPct}% repeated prefix ·{" "}
                    {w.batchEligiblePct}% batch-eligible
                  </p>
                </div>

                <div className="flex items-baseline gap-3 text-right tabular-nums">
                  <div>
                    <p className="text-[11px] text-[#547663]">Baseline</p>
                    <p className="text-sm font-medium text-[#547663] line-through">
                      {formatExactCurrency(w.baselineMonthlyCost)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-[#547663]">Optimized</p>
                    <p className="text-lg font-bold text-[#19251C]">
                      {formatExactCurrency(w.finalMonthlyCost)}/mo
                    </p>
                  </div>
                </div>
              </div>

              {w.warnings.length > 0 && (
                <div className="mt-3 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{w.warnings.join(" ")}</span>
                </div>
              )}

              <div className="mt-4 rounded-md border border-[#DCE2D5] bg-[#F7F8F3] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#19251C]">
                    Recommendation: {w.recommendedSummary}
                  </p>
                  <span className="text-xs font-bold text-[#1E5622] tabular-nums">
                    Save {formatExactCurrency(w.monthlySavings)}/mo ({formatPercent(w.savingsPct, 1)})
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#3D5245]">
                  {w.recommendedReason}
                </p>
                <p className="mt-1.5 text-[11px] text-[#547663]">
                  <strong>Execution note:</strong> {w.modifierNote}
                </p>
              </div>

              {/* Top 3 eligible alternatives */}
              <div className="mt-5">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#547663]">
                  Top {w.topAlternatives.length} eligible model alternatives (raw list price, before cache/batch/commit)
                </p>
                {w.topAlternatives.length === 0 ? (
                  <p className="text-xs text-[#4F6155]">
                    No alternative models in our registry meet this task&apos;s quality floor and context window.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#DCE2D5] text-[#547663]">
                          <th className="py-2 pr-3 font-semibold">Model</th>
                          <th className="py-2 px-3 font-semibold">Quality tier</th>
                          <th className="py-2 px-3 text-right font-semibold">Est. monthly</th>
                          <th className="py-2 px-3 text-right font-semibold">vs. current</th>
                          <th className="py-2 pl-3 font-semibold">Trade-off</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7ECE1]">
                        {w.topAlternatives.map((alt) => (
                          <tr key={alt.modelId}>
                            <td className="py-2.5 pr-3">
                              <p className="font-semibold text-[#19251C]">
                                {alt.displayName}
                              </p>
                              <p className="text-[11px] text-[#547663]">
                                {PROVIDERS[alt.provider as keyof typeof PROVIDERS]?.shortName ?? alt.provider} ·{" "}
                                <a
                                  href={alt.pricingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="underline hover:text-[#19251C]"
                                >
                                  pricing
                                </a>
                              </p>
                            </td>
                            <td className="py-2.5 px-3 capitalize text-[#3D5245]">
                              {alt.qualityTier}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-[#19251C] tabular-nums">
                              {formatExactCurrency(alt.monthlyCost)}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-semibold tabular-nums ${
                                alt.monthlySavingsVsBaseline > 0
                                  ? "text-[#1E5622]"
                                  : "text-[#9B1C1C]"
                              }`}
                            >
                              {alt.monthlySavingsVsBaseline > 0
                                ? `-${formatExactCurrency(alt.monthlySavingsVsBaseline)}`
                                : `+${formatExactCurrency(Math.abs(alt.monthlySavingsVsBaseline))}`}
                            </td>
                            <td className="py-2.5 pl-3 text-[#4F6155]">
                              {alt.tradeOff}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                {currentSpec && (
                  <p className="mt-2 text-[11px] text-[#547663]">
                    Current baseline source:{" "}
                    <a
                      href={currentSpec.pricingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-[#19251C]"
                    >
                      {currentSpec.pricingUrl}
                    </a>{" "}
                    (verified {currentSpec.verifiedDate}).
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {/* Prioritized Implementation Roadmap */}
      {report.roadmap.length > 0 && (
        <section className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-5 sm:p-6">
          <h2 className="text-lg font-bold tracking-tight text-[#19251C]">
            Prioritized implementation roadmap
          </h2>
          <p className="mt-1 text-sm text-[#4F6155]">
            Ranked by monthly dollar impact weighted against engineering effort.
          </p>
          <ol className="mt-4 divide-y divide-[#E7ECE1]">
            {report.roadmap.map((step, idx) => (
              <li key={step.id} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#19251C] text-xs font-bold text-[#C9F875] tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[#19251C]">{step.title}</p>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          step.effort === "Low"
                            ? "bg-[#F0F7E2] text-[#1E5622]"
                            : step.effort === "Medium"
                              ? "bg-[#EFF2E9] text-[#3D5245]"
                              : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {step.effort} effort
                      </span>
                    </div>
                    <p className="text-xs text-[#4F6155]">{step.workloadName} — {step.migrationAdvice}</p>
                    <p className="text-[11px] text-[#547663]">
                      <strong>Quality risk:</strong> {step.qualityRisk}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 pl-9 text-left sm:pl-4 sm:text-right tabular-nums">
                  <p className="text-sm font-bold text-[#1E5622]">
                    {formatExactCurrency(step.monthlySavings)}/mo
                  </p>
                  <p className="text-[11px] text-[#547663]">
                    {formatCurrency(step.monthlySavings * 12)}/yr
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Assumptions & Limitations */}
      <section className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-5 sm:p-6">
        <h2 className="text-base font-bold tracking-tight text-[#19251C]">
          Assumptions, sources &amp; limitations
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[#4F6155]">
          {report.assumptions.map((a) => (
            <li key={a}>{a}</li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-[#547663]">
          Full per-model pricing URLs and task benchmark evidence are documented on our{" "}
          <Link href="/methodology" className="font-semibold text-[#19251C] underline underline-offset-2">
            Methodology page
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
