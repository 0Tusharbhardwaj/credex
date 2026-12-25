import { NextResponse } from "next/server";
import { getServerConfig } from "@/lib/env";
import { intakeRequestSchema } from "@/lib/schemas/workload";
import {
  callGeminiIntake,
  estimateWorstCaseIntakeCostUsd,
  IntakeError,
} from "@/lib/ai/intake";
import {
  reconcileDailyLlmBudget,
  reserveDailyLlmBudget,
} from "@/lib/security/budget";
import { checkRateLimit, extractClientIp } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const cfg = getServerConfig();

  // Fail closed with clear manual-mode fallback when AI intake or budget store isn't configured
  if (!cfg.hasGemini) {
    return NextResponse.json(
      {
        error: "AI intake is not configured on this server. Please enter your workload manually below.",
        code: "ai_disabled",
        manualFallback: true,
      },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 8_000) {
      return NextResponse.json(
        { error: "Request body too large.", code: "payload_too_large" },
        { status: 413 },
      );
    }
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body.", code: "invalid_json" },
      { status: 400 },
    );
  }

  const parsed = intakeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid description.",
        code: "validation_error",
      },
      { status: 400 },
    );
  }

  // Per-IP distributed rate limit (10 AI intake requests per hour per IP, fail-closed)
  const ip = extractClientIp(request.headers);
  const rl = await checkRateLimit({
    ip,
    endpoint: "intake",
    maxRequests: 10,
    windowSeconds: 3600,
    failClosed: true,
  });

  if (rl.unavailable) {
    return NextResponse.json(
      {
        error: "AI intake is temporarily unavailable because budget enforcement storage is offline. Please use the manual form.",
        code: "budget_unavailable",
        manualFallback: true,
      },
      { status: 503 },
    );
  }

  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: "You have reached the hourly limit for AI intake. Please use the manual form or try again shortly.",
        code: "rate_limited",
        manualFallback: true,
      },
      { status: 429 },
    );
  }

  // Hard $5/day shared budget enforcement (atomic DB reservation before LLM call)
  const worstCaseCost = estimateWorstCaseIntakeCostUsd(
    parsed.data.description,
    cfg.intakeModel,
  );
  const reservation = await reserveDailyLlmBudget(
    worstCaseCost,
    cfg.dailyBudgetUsd,
  );

  if (!reservation.allowed) {
    if (reservation.reason === "exceeded") {
      return NextResponse.json(
        {
          error: "Today's shared AI intake budget ($5/day cap) has been reached. You can still build and run your full audit manually below.",
          code: "daily_budget_exceeded",
          manualFallback: true,
        },
        { status: 429 },
      );
    }
    return NextResponse.json(
      {
        error: "AI intake is temporarily disabled while budget tracking is unavailable. Please use the manual form.",
        code: "budget_unavailable",
        manualFallback: true,
      },
      { status: 503 },
    );
  }

  try {
    const result = await callGeminiIntake(
      parsed.data.description,
      cfg.geminiApiKey,
      cfg.intakeModel,
    );

    // Reconcile worst-case reservation down to actual reported usage cost
    await reconcileDailyLlmBudget(
      reservation.usageDate,
      reservation.reservedAmount,
      result.actualCostUsd,
    );

    return NextResponse.json({
      workloads: result.data.workloads,
      warnings: result.data.warnings,
    });
  } catch (err) {
    // Do NOT release the reservation on uncertain/timeout failures so the cap remains strictly safe.
    const reason = err instanceof IntakeError ? err.reason : "unexpected_error";
    console.error("[intake] failed:", reason, err instanceof Error ? err.message : "unknown");
    return NextResponse.json(
      {
        error: "We could not reliably parse that description into workloads. Please enter or edit your workloads manually.",
        code: "intake_failed",
        reason,
        manualFallback: true,
      },
      { status: 502 },
    );
  }
}
