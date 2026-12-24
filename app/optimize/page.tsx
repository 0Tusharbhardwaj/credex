import type { Metadata } from "next";
import { WorkloadBuilder } from "@/components/workload/WorkloadBuilder";
import { getServerConfig } from "@/lib/env";

export const metadata: Metadata = {
  title: "Workload Audit",
  description:
    "Describe your LLM workloads in plain English or enter exact token counts to get a deterministic cost optimization breakdown.",
};

export default async function OptimizePage({
  searchParams,
}: {
  searchParams: Promise<{ sample?: string }>;
}) {
  const sp = await searchParams;
  const loadSampleOnMount = sp.sample === "1";
  const cfg = getServerConfig();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-8 space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#547663]">
          No login required
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[#19251C] sm:text-3xl">
          Audit your LLM workload
        </h1>
        <p className="max-w-2xl text-sm text-[#4F6155]">
          Paste a plain-English summary or enter workloads manually. Your draft persists in this browser across reloads.
        </p>
      </div>

      <WorkloadBuilder
        loadSampleOnMount={loadSampleOnMount}
        consultationUrl={cfg.hasConsultationUrl ? cfg.consultationUrl : null}
      />
    </div>
  );
}
