import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/database/supabase";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!slug || !/^[a-zA-Z0-9_-]{6,64}$/.test(slug)) {
    return NextResponse.json({ error: "Invalid report link." }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: "Report storage is not configured." },
      { status: 503 },
    );
  }

  // Explicitly select only public snapshot columns — NEVER join leads
  const { data, error } = await supabase
    .from("reports")
    .select("public_slug, created_at, workload_data, result_data, assumptions, pricing_version, schema_version")
    .eq("public_slug", slug)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Report not found." }, { status: 404 });
  }

  return NextResponse.json(data);
}
