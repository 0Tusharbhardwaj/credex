import { getSupabaseAdmin } from "@/lib/database/supabase";

export interface BudgetReservation {
  allowed: boolean;
  usageDate: string;
  reservedAmount: number;
  reason?: "exceeded" | "unavailable";
}

export function getUtcUsageDate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Pure helper for unit testing concurrent budget reservation logic with a shared store.
 */
export function evaluateBudgetReservationMath(
  currentReserved: number,
  currentActual: number,
  requestEstimate: number,
  dailyLimitUsd: number,
): { allowed: boolean; nextReserved: number } {
  const effectiveSpend = Math.max(0, currentReserved) + Math.max(0, currentActual);
  if (effectiveSpend + requestEstimate > dailyLimitUsd + 1e-12) {
    return { allowed: false, nextReserved: currentReserved };
  }
  return { allowed: true, nextReserved: currentReserved + requestEstimate };
}

/**
 * Atomically reserves worst-case request cost against the shared UTC daily LLM budget.
 *
 * FAIL-CLOSED GUARANTEE:
 * If Supabase or the atomic Postgres function is unavailable, AI intake is disabled
 * rather than risking uncapped spend on the LLM API key.
 */
export async function reserveDailyLlmBudget(
  estimatedCostUsd: number,
  dailyLimitUsd: number,
): Promise<BudgetReservation> {
  const usageDate = getUtcUsageDate();
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return {
      allowed: false,
      usageDate,
      reservedAmount: 0,
      reason: "unavailable",
    };
  }

  const { data, error } = await supabase.rpc("reserve_llm_budget", {
    p_usage_date: usageDate,
    p_reserve_usd: estimatedCostUsd,
    p_daily_limit_usd: dailyLimitUsd,
  });

  if (error || typeof data !== "boolean") {
    return {
      allowed: false,
      usageDate,
      reservedAmount: 0,
      reason: "unavailable",
    };
  }

  if (!data) {
    return {
      allowed: false,
      usageDate,
      reservedAmount: 0,
      reason: "exceeded",
    };
  }

  return {
    allowed: true,
    usageDate,
    reservedAmount: estimatedCostUsd,
  };
}

/**
 * Reconciles a previously reserved worst-case amount with actual reported LLM usage.
 * On uncertain errors (timeout/network drop), DO NOT call this function so the
 * conservative reservation stays counted against the $5/day cap.
 */
export async function reconcileDailyLlmBudget(
  usageDate: string,
  reservedUsd: number,
  actualUsd: number,
): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return;

  await supabase.rpc("reconcile_llm_budget", {
    p_usage_date: usageDate,
    p_reserved_usd: reservedUsd,
    p_actual_usd: Math.max(0, actualUsd),
  });
}
