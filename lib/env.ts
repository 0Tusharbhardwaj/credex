/**
 * Explicit server-side environment variable reader.
 * Never throws at import time so manual-mode local builds work without external secrets,
 * while each integration checks availability explicitly and reports clear errors.
 */
export function getServerConfig() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "";
  const rawIntakeModel = (process.env.LLM_INTAKE_MODEL?.trim() || "gemini-3.5-flash-lite").replace(/^["']|["']$/g, "");
  // Gemini 2.5 Flash-Lite returns 404 for new API keys; map transparently to current successor
  const intakeModel =
    rawIntakeModel === "gemini-2.5-flash-lite"
      ? "gemini-3.5-flash-lite"
      : rawIntakeModel;
  const geminiApiKey = (process.env.GEMINI_API_KEY?.trim() || "").replace(/^["']|["']$/g, "");
  const parsedBudget = Number(process.env.LLM_DAILY_BUDGET_USD ?? "5");
  const dailyBudgetUsd =
    Number.isFinite(parsedBudget) && parsedBudget > 0 && parsedBudget <= 5
      ? parsedBudget
      : 5;
  const resendApiKey = process.env.RESEND_API_KEY?.trim() || "";
  const emailFrom = process.env.EMAIL_FROM?.trim() || "";
  const consultationUrl = process.env.CONSULTATION_URL?.trim() || "";

  return {
    hasSupabase: Boolean(supabaseUrl && supabaseServiceKey),
    supabaseUrl,
    supabaseServiceKey,
    hasGemini: Boolean(geminiApiKey),
    geminiApiKey,
    intakeModel,
    dailyBudgetUsd,
    hasEmail: Boolean(resendApiKey && emailFrom),
    resendApiKey,
    emailFrom,
    hasConsultationUrl: Boolean(
      consultationUrl &&
        (consultationUrl.startsWith("https://") ||
          consultationUrl.startsWith("http://")),
    ),
    consultationUrl,
  };
}
