import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/database/supabase";
import { getServerConfig } from "@/lib/env";
import { ReportView } from "@/components/report/ReportView";
import { formatCurrency, formatPercent, getAppBaseUrl } from "@/lib/utils";
import type { OptimizationOptions, WorkloadLine } from "@/lib/schemas/workload";
import type { AuditReportResult } from "@/lib/engine/optimizer";

export const dynamic = "force-dynamic";

interface StoredReportRow {
  public_slug: string;
  created_at: string;
  workload_data: {
    workloads: WorkloadLine[];
    options: OptimizationOptions;
  };
  result_data: AuditReportResult;
  pricing_version: string;
}

async function fetchPublicReport(slug: string): Promise<StoredReportRow | null> {
  if (!/^[a-zA-Z0-9_-]{6,64}$/.test(slug)) return null;
  const supabase = getSupabaseAdmin();
  if (!supabase) return null;

  // Explicitly select only non-PII public snapshot columns
  const { data, error } = await supabase
    .from("reports")
    .select("public_slug, created_at, workload_data, result_data, pricing_version")
    .eq("public_slug", slug)
    .single();

  if (error || !data) return null;
  return data as StoredReportRow;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const report = await fetchPublicReport(slug);
  const baseUrl = getAppBaseUrl();
  const canonical = `${baseUrl}/report/${slug}`;

  if (!report) {
    return {
      title: "Report not found",
      robots: { index: false, follow: false },
    };
  }

  const r = report.result_data;
  const title =
    r.monthlySavings >= 50
      ? `Save ${formatCurrency(r.annualSavings)}/yr (${formatPercent(r.savingsPct)}) on LLM APIs`
      : "LLM Cost Audit Snapshot";
  const description = `Current: ${formatCurrency(r.baselineMonthlyCost)}/mo → Optimized: ${formatCurrency(r.optimizedMonthlyCost)}/mo across ${report.workload_data.workloads.length} workload(s). Pricing verified ${report.pricing_version}.`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${title} · TokenTrim`,
      description,
      url: canonical,
      type: "article",
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · TokenTrim`,
      description,
    },
  };
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const row = await fetchPublicReport(slug);

  if (!row) {
    notFound();
  }

  const cfg = getServerConfig();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <ReportView
        workloads={row.workload_data.workloads}
        initialOptions={row.workload_data.options}
        initialReport={row.result_data}
        publicSlug={row.public_slug}
        consultationUrl={cfg.hasConsultationUrl ? cfg.consultationUrl : null}
        isPublicSnapshot
      />
    </div>
  );
}
