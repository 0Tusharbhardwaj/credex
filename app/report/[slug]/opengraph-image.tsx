import { ImageResponse } from "next/og";
import { getSupabaseAdmin } from "@/lib/database/supabase";
import type { AuditReportResult } from "@/lib/engine/optimizer";
import { formatCurrency, formatPercent } from "@/lib/utils";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let baseline = 0;
  let optimized = 0;
  let annualSavings = 0;
  let savingsPct = 0;
  let workloadCount = 0;
  let found = false;

  const supabase = getSupabaseAdmin();
  if (supabase && /^[a-zA-Z0-9_-]{6,64}$/.test(slug)) {
    const { data } = await supabase
      .from("reports")
      .select("result_data")
      .eq("public_slug", slug)
      .single();

    if (data?.result_data) {
      const r = data.result_data as AuditReportResult;
      baseline = r.baselineMonthlyCost ?? 0;
      optimized = r.optimizedMonthlyCost ?? 0;
      annualSavings = r.annualSavings ?? 0;
      savingsPct = r.savingsPct ?? 0;
      workloadCount = r.workloads?.length ?? 0;
      found = true;
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#F7F8F3",
          color: "#19251C",
          padding: "56px 64px",
          fontFamily: "sans-serif",
          border: "10px solid #19251C",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 10,
                backgroundColor: "#19251C",
                color: "#C9F875",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 24,
                fontWeight: 800,
              }}
            >
              T
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.5 }}>
                TokenTrim
              </span>
              <span style={{ fontSize: 15, color: "#547663" }}>
                Less spend. Same ambition.
              </span>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#19251C",
              color: "#C9F875",
              padding: "8px 18px",
              borderRadius: 999,
              fontSize: 16,
              fontWeight: 700,
            }}
          >
            LLM COST AUDIT REPORT
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <span style={{ fontSize: 22, color: "#547663", fontWeight: 600 }}>
            {found
              ? `Estimated annual savings across ${workloadCount} workload${workloadCount === 1 ? "" : "s"}`
              : "Free deterministic LLM cost audit"}
          </span>
          <div style={{ display: "flex", alignItems: "baseline", gap: 24 }}>
            <span style={{ fontSize: 92, fontWeight: 800, letterSpacing: -3 }}>
              {found ? formatCurrency(annualSavings) : "Audit yours"}
            </span>
            {found && (
              <span
                style={{
                  backgroundColor: "#C9F875",
                  color: "#19251C",
                  padding: "10px 22px",
                  borderRadius: 10,
                  fontSize: 32,
                  fontWeight: 800,
                }}
              >
                -{formatPercent(savingsPct)}
              </span>
            )}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid #DCE2D5",
            paddingTop: 28,
          }}
        >
          <div style={{ display: "flex", gap: 56 }}>
            {found ? (
              <>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 16, color: "#547663" }}>Current monthly</span>
                  <span style={{ fontSize: 34, fontWeight: 700 }}>
                    {formatCurrency(baseline)}
                  </span>
                </div>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span style={{ fontSize: 16, color: "#547663" }}>Optimized monthly</span>
                  <span style={{ fontSize: 34, fontWeight: 700, color: "#1E5622" }}>
                    {formatCurrency(optimized)}
                  </span>
                </div>
              </>
            ) : (
              <span style={{ fontSize: 22, color: "#3D5245" }}>
                6 providers · 21 verified models · No login required
              </span>
            )}
          </div>
          <span style={{ fontSize: 18, color: "#547663" }}>
            Deterministic pricing · Zero PII
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
