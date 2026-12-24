import { NextResponse } from "next/server";
import { createReportRequestSchema, DEFAULT_OPTIMIZATION_OPTIONS } from "@/lib/schemas/workload";
import { getModelById, PRICING_VERSION, SCHEMA_VERSION } from "@/lib/models/registry";
import { runCostAudit } from "@/lib/engine/optimizer";
import { generatePublicSlug, getSupabaseAdmin } from "@/lib/database/supabase";
import { sanitizePublicLabel } from "@/lib/utils";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 50_000) {
      return NextResponse.json(
        { error: "Payload too large." },
        { status: 413 },
      );
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body." },
      { status: 400 },
    );
  }

  const parsed = createReportRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid workload submission." },
      { status: 400 },
    );
  }

  // Validate all model IDs exist in the verified registry
  for (const w of parsed.data.workloads) {
    const model = getModelById(w.modelId);
    if (!model) {
      return NextResponse.json(
        { error: `Unsupported model: ${w.modelId}` },
        { status: 400 },
      );
    }
  }

  // Rate limit report creation (30/hour per IP)
  const ip = extractClientIp(request.headers);
  const rl = await checkRateLimit({
    ip,
    endpoint: "reports",
    maxRequests: 30,
    windowSeconds: 3600,
    failClosed: false,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many reports created recently. Please wait a bit before saving another link." },
      { status: 429 },
    );
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      {
        error: "Database persistence (Supabase) is not configured yet. Your calculation works locally, but shareable links require database setup.",
        code: "db_not_configured",
      },
      { status: 503 },
    );
  }

  // Sanitize public-facing labels so accidental emails/URLs/phones never leak
  const sanitizedWorkloads = parsed.data.workloads.map((w) => ({
    ...w,
    name: sanitizePublicLabel(w.name),
    provider: getModelById(w.modelId)!.provider,
  }));

  const options = parsed.data.options ?? DEFAULT_OPTIMIZATION_OPTIONS;
  // Always recalculate server-side — never trust client-supplied totals
  const result = runCostAudit(sanitizedWorkloads, options);

  const slug = generatePublicSlug();
  const { error } = await supabase.from("reports").insert({
    public_slug: slug,
    workload_data: { workloads: sanitizedWorkloads, options },
    result_data: result,
    assumptions: result.assumptions,
    pricing_version: PRICING_VERSION,
    schema_version: SCHEMA_VERSION,
  });

  if (error) {
    console.error("[reports] insert failed:", error.message);
    return NextResponse.json(
      { error: "Failed to save report. Please try again." },
      { status: 500 },
    );
  }

  return NextResponse.json(
    {
      slug,
      url: `/report/${slug}`,
      result,
    },
    { status: 201 },
  );
}
