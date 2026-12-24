import crypto from "crypto";
import { getSupabaseAdmin } from "@/lib/database/supabase";

export function hashIdentifier(raw: string): string {
  return crypto.createHash("sha256").update(`tokentrim:${raw}`).digest("hex").slice(0, 32);
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt?: string;
  unavailable?: boolean;
}

/**
 * Checks and increments an atomic database-backed fixed-window rate limit counter.
 * Fails closed on the AI intake endpoint if configured as strict (`failClosed: true`).
 */
export async function checkRateLimit(params: {
  ip: string;
  endpoint: string;
  maxRequests: number;
  windowSeconds: number;
  failClosed?: boolean;
}): Promise<RateLimitResult> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    if (params.failClosed) {
      return { allowed: false, remaining: 0, unavailable: true };
    }
    return { allowed: true, remaining: params.maxRequests };
  }

  const identifierHash = hashIdentifier(params.ip);
  const { data, error } = await supabase.rpc("check_and_increment_rate_limit", {
    p_identifier_hash: identifierHash,
    p_endpoint: params.endpoint,
    p_max_requests: params.maxRequests,
    p_window_seconds: params.windowSeconds,
  });

  if (error || !data || !Array.isArray(data) || data.length === 0) {
    if (params.failClosed) {
      return { allowed: false, remaining: 0, unavailable: true };
    }
    return { allowed: true, remaining: params.maxRequests };
  }

  const row = data[0] as { allowed: boolean; current_count: number; reset_at: string };
  return {
    allowed: Boolean(row.allowed),
    remaining: Math.max(0, params.maxRequests - Number(row.current_count)),
    resetAt: row.reset_at,
  };
}
