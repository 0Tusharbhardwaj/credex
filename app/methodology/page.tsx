import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MODELS, PRICING_VERSION, PROVIDERS } from "@/lib/models/registry";
import { TASK_TYPES, TASK_TYPE_LABELS } from "@/lib/schemas/workload";

export const metadata: Metadata = {
  title: "Methodology & Verified Pricing",
  description:
    "Every model price, caching rule, batch discount, and task-specific quality tier used inside the TokenTrim deterministic cost engine.",
};

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
      <div className="max-w-3xl space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#547663]">
          Pricing verified {PRICING_VERSION}
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-[#19251C]">
          Methodology &amp; official pricing registry
        </h1>
        <p className="text-sm leading-relaxed text-[#4F6155]">
          This table is rendered directly from the same typed TypeScript registry that powers our deterministic cost engine (`lib/models/registry.ts`). An LLM is never used to calculate prices, savings, or quality tiers.
        </p>
      </div>

      {/* Lever ordering rule */}
      <section className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-6">
        <h2 className="text-lg font-bold text-[#19251C]">
          How we prevent double-counting
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#3D5245]">
          <li>
            <strong>Evaluate mutually exclusive base scenarios:</strong> Keep current model, full replacement with an eligible cheaper model, or hybrid intelligent routing (easy share → economy model, hard share → current model).
          </li>
          <li>
            <strong>Apply compatible execution discounts per slice:</strong> Prompt caching and Batch API discounts are computed strictly on the actual models and request shares inside each scenario. Where batch and caching do not stack cleanly (OpenAI, Gemini, Mistral, Groq), the engine selects the cheaper option per slice.
          </li>
          <li>
            <strong>Apply committed capacity last:</strong> Meterline&apos;s illustrative flat 20% discount applies only to remaining spend after technical optimizations.
          </li>
        </ol>
      </section>

      {/* Live Pricing Registry Table */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#19251C]">
          Verified models ({MODELS.length})
        </h2>
        <div className="overflow-x-auto rounded-lg border border-[#DCE2D5] bg-[#FFFFFF]">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead className="border-b border-[#DCE2D5] bg-[#F7F8F3] text-[#547663]">
              <tr>
                <th className="px-4 py-3 font-semibold">Model</th>
                <th className="px-3 py-3 font-semibold">Provider</th>
                <th className="px-3 py-3 text-right font-semibold">Input / 1M</th>
                <th className="px-3 py-3 text-right font-semibold">Output / 1M</th>
                <th className="px-3 py-3 font-semibold">Caching</th>
                <th className="px-3 py-3 font-semibold">Batch API</th>
                <th className="px-3 py-3 font-semibold">Context</th>
                <th className="px-4 py-3 font-semibold">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE1]">
              {MODELS.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#19251C]">{m.displayName}</p>
                    <p className="font-mono text-[10px] text-[#547663]">{m.id}</p>
                  </td>
                  <td className="px-3 py-3 text-[#3D5245]">
                    {PROVIDERS[m.provider].shortName}
                  </td>
                  <td className="px-3 py-3 text-right font-medium text-[#19251C] tabular-nums">
                    ${m.inputPer1M.toFixed(3).replace(/0$/, "")}
                  </td>
                  <td className="px-3 py-3 text-right font-medium text-[#19251C] tabular-nums">
                    ${m.outputPer1M.toFixed(2)}
                  </td>
                  <td className="px-3 py-3 text-[#3D5245]">
                    {m.caching.supported
                      ? `Read $${m.caching.readPricePer1M}/1M${m.caching.writePricePer1M ? ` · Write $${m.caching.writePricePer1M}/1M` : ""} (≥${m.caching.minPrefixTokens})`
                      : "Unsupported"}
                  </td>
                  <td className="px-3 py-3 text-[#3D5245]">
                    {m.batch.supported
                      ? `${Math.round(m.batch.discountRate * 100)}% off${m.batch.stacksWithCaching ? " (stacks)" : ""}`
                      : "Unsupported"}
                  </td>
                  <td className="px-3 py-3 text-[#3D5245] tabular-nums">
                    {Math.round(m.contextWindow / 1000)}K
                  </td>
                  <td className="px-4 py-3">
                    <a
                      href={m.pricingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[#547663] underline hover:text-[#19251C]"
                    >
                      Official page
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Task-Specific Quality Tiers */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-[#19251C]">
          Task-specific quality tiers
        </h2>
        <div className="overflow-x-auto rounded-lg border border-[#DCE2D5] bg-[#FFFFFF]">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead className="border-b border-[#DCE2D5] bg-[#F7F8F3] text-[#547663]">
              <tr>
                <th className="px-4 py-3 font-semibold">Model</th>
                {TASK_TYPES.map((t) => (
                  <th key={t} className="px-2.5 py-3 font-semibold">
                    {TASK_TYPE_LABELS[t]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE1]">
              {MODELS.map((m) => (
                <tr key={m.id}>
                  <td className="px-4 py-2.5 font-semibold text-[#19251C]">
                    {m.displayName}
                  </td>
                  {TASK_TYPES.map((t) => {
                    const tier = m.taskTiers[t];
                    return (
                      <td key={t} className="px-2.5 py-2.5">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold capitalize ${
                            tier === "frontier"
                              ? "bg-[#19251C] text-[#C9F875]"
                              : tier === "strong"
                                ? "bg-[#EFF2E9] text-[#1E5622]"
                                : "bg-[#F7F8F3] text-[#547663]"
                          }`}
                        >
                          {tier}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="flex justify-start">
        <Link
          href="/optimize"
          className="inline-flex items-center gap-2 rounded-md bg-[#19251C] px-5 py-2.5 text-sm font-semibold text-[#C9F875] hover:bg-[#27382B]"
        >
          Run your workload audit
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
