import Link from "next/link";
import { ArrowRight, ArrowDownRight } from "lucide-react";
import { runCostAudit } from "@/lib/engine/optimizer";
import { SAMPLE_WORKLOADS } from "@/lib/engine/sample";
import { formatCurrency, formatPercent } from "@/lib/utils";

export function SamplePreview() {
  const sample = runCostAudit(SAMPLE_WORKLOADS);

  const levers = [
    { label: "Model replacement", value: sample.levers.modelReplacement },
    { label: "Intelligent routing", value: sample.levers.intelligentRouting },
    { label: "Prompt caching", value: sample.levers.promptCaching },
    { label: "Batch API", value: sample.levers.batchProcessing },
    { label: "Committed capacity (assumed 20%)", value: sample.levers.committedCapacity },
  ].filter((l) => l.value > 0);

  return (
    <div className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(25,37,28,0.04),0_12px_32px_rgba(25,37,28,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7ECE1] px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#1E5622]" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[#547663]">
            Sample audit preview
          </span>
        </div>
        <span className="rounded border border-[#DCE2D5] bg-[#F7F8F3] px-2 py-0.5 text-[11px] font-medium text-[#547663]">
          Sample data · Illustrative
        </span>
      </div>

      <div className="p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-4 border-b border-[#E7ECE1] pb-5 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-[#547663]">Current monthly spend</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-[#19251C] tabular-nums">
              {formatCurrency(sample.baselineMonthlyCost)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#547663]">Optimized monthly</p>
            <p className="mt-1 text-2xl font-bold tracking-tight text-[#19251C] tabular-nums">
              {formatCurrency(sample.optimizedMonthlyCost)}
            </p>
          </div>
          <div className="rounded-md bg-[#F0F7E2] px-3 py-2 ring-1 ring-[#C9F875]">
            <p className="text-xs font-semibold text-[#1E5622]">Annual savings</p>
            <div className="mt-0.5 flex items-baseline gap-2">
              <p className="text-2xl font-bold tracking-tight text-[#19251C] tabular-nums">
                {formatCurrency(sample.annualSavings)}
              </p>
              <span className="inline-flex items-center text-xs font-semibold text-[#1E5622] tabular-nums">
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
                {formatPercent(sample.savingsPct)}
              </span>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#547663]">
            Per-workload recommendations
          </p>
          {sample.workloads.map((w) => (
            <div
              key={w.workloadId}
              className="flex flex-col justify-between gap-2 rounded-md border border-[#E7ECE1] bg-[#F7F8F3]/60 px-3.5 py-2.5 sm:flex-row sm:items-center"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#19251C]">
                  {w.workloadName}
                </p>
                <p className="truncate text-xs text-[#4F6155]">
                  {w.currentModelName} → {w.targetModelName ?? w.currentModelName}
                </p>
              </div>
              <div className="flex items-center gap-3 text-right tabular-nums">
                <span className="text-xs text-[#547663] line-through">
                  {formatCurrency(w.baselineMonthlyCost)}
                </span>
                <span className="text-sm font-bold text-[#1E5622]">
                  {formatCurrency(w.finalMonthlyCost)}/mo
                </span>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-[#E7ECE1] pt-4 sm:grid-cols-3">
          {levers.map((l) => (
            <div key={l.label} className="text-xs">
              <p className="text-[#547663]">{l.label}</p>
              <p className="font-semibold text-[#19251C] tabular-nums">
                -{formatCurrency(l.value)}/mo
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E7ECE1] pt-4">
          <p className="text-xs text-[#4F6155]">
            Calculated live by the deterministic engine — zero double-counting.
          </p>
          <Link
            href="/optimize?sample=1"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#19251C] underline decoration-[#C9F875] decoration-2 underline-offset-4 hover:opacity-80"
          >
            Load &amp; tweak this sample
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
