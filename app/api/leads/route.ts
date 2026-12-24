import { NextResponse } from "next/server";
import { leadRequestSchema } from "@/lib/schemas/workload";
import { getSupabaseAdmin } from "@/lib/database/supabase";
import { sendReportEmail } from "@/lib/email/resend";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { getAppBaseUrl } from "@/lib/utils";
import type { AuditReportResult } from "@/lib/engine/optimizer";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 8_000) {
      return NextResponse.json({ error: "Payload too large." }, { status: 413 });
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = leadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid submission." },
      { status: 400 },
    );
  }

  // Per-IP rate limit on lead capture (10/hour)
  const ip = extractClientIp(request.headers);
  const rl = await checkRateLimit({
    ip,
    endpoint: "leads",
    maxRequests: 10,
    windowSeconds: 3600,
    failClosed: false,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many submissions from this IP. Please try again later." },
      { status: 429 },
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      {
        error: "Lead storage (Supabase) is not configured yet. Your request was not saved.",
        code: "db_not_configured",
      },
      { status: 503 },
    );
  }

  const { data: report, error: reportError } = await supabase
    .from("reports")
    .select("id, public_slug, result_data")
    .eq("public_slug", parsed.data.reportSlug)
    .single();

  if (reportError || !report) {
    return NextResponse.json(
      { error: "Could not find the associated report." },
      { status: 404 },
    );
  }

  const emailNormalized = parsed.data.email.toLowerCase();
  const reportResult = report.result_data as AuditReportResult;
  const reportUrl = `${getAppBaseUrl()}/report/${report.public_slug}`;

  // Upsert gracefully handles duplicate submissions for the same report/email/type
  const { data: leadRow, error: leadError } = await supabase
    .from("leads")
    .upsert(
      {
        report_id: report.id,
        email: emailNormalized,
        company_name: parsed.data.companyName?.trim() || null,
        role: parsed.data.role?.trim() || null,
        spend_band: parsed.data.spendBand ?? null,
        lead_type: parsed.data.leadType,
        email_delivery_status: "pending",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "report_id,email,lead_type" },
    )
    .select("id")
    .single();

  if (leadError || !leadRow) {
    console.error("[leads] upsert failed:", leadError?.message);
    return NextResponse.json(
      { error: "Could not save your request. Please try again." },
      { status: 500 },
    );
  }

  // Send actual transactional email via Resend and report truthful delivery status
  const emailResult = await sendReportEmail({
    to: emailNormalized,
    reportUrl,
    baselineMonthly: reportResult.baselineMonthlyCost ?? 0,
    optimizedMonthly: reportResult.optimizedMonthlyCost ?? 0,
    monthlySavings: reportResult.monthlySavings ?? 0,
    leadType: parsed.data.leadType,
  });

  await supabase
    .from("leads")
    .update({
      email_delivery_status: emailResult.status,
      updated_at: new Date().toISOString(),
    })
    .eq("id", leadRow.id);

  return NextResponse.json({
    saved: true,
    emailStatus: emailResult.status,
    emailError: emailResult.error,
    message:
      emailResult.status === "sent"
        ? "Saved and sent to your inbox."
        : emailResult.status === "not_configured"
          ? "Saved, but transactional email is not configured on this server so no email was sent."
          : "Saved, but the email provider could not deliver the message. Copy your shareable link directly.",
  });
}
