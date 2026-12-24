"use client";

import { useState } from "react";
import { ArrowRight, Bell, CheckCircle2, Mail, AlertCircle, ExternalLink } from "lucide-react";
import {
  SPEND_BANDS,
  SPEND_BAND_LABELS,
  type SpendBand,
} from "@/lib/schemas/workload";
import { formatCurrency } from "@/lib/utils";

interface LeadCaptureCardProps {
  conversionTier: "high_savings" | "moderate_savings" | "low_savings";
  monthlySavings: number;
  reportSlug: string | null;
  onEnsureSaved: () => Promise<string | null>;
  consultationUrl?: string | null;
}

export function LeadCaptureCard({
  conversionTier,
  monthlySavings,
  reportSlug,
  onEnsureSaved,
  consultationUrl,
}: LeadCaptureCardProps) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<SpendBand | "">("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<{
    message: string;
    emailStatus: "sent" | "failed" | "not_configured";
  } | null>(null);

  const leadType =
    conversionTier === "high_savings"
      ? "consultation_interest"
      : conversionTier === "low_savings"
        ? "price_drop_alert"
        : "report_email";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOutcome(null);

    if (!email.trim() || !email.includes("@")) {
      setError("Please enter a valid work or personal email address.");
      return;
    }

    setSubmitting(true);
    try {
      let slug = reportSlug;
      if (!slug) {
        slug = await onEnsureSaved();
      }
      if (!slug) {
        setError(
          "Could not save your report link because database storage is not configured on this server yet.",
        );
        return;
      }

      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reportSlug: slug,
          email: email.trim(),
          companyName: companyName.trim(),
          role: role.trim(),
          spendBand: spendBand || undefined,
          leadType,
        }),
      });

      const payload = (await res.json()) as {
        error?: string;
        message?: string;
        emailStatus?: "sent" | "failed" | "not_configured";
      };

      if (!res.ok) {
        setError(payload.error || "Could not submit your request. Please try again.");
        return;
      }

      setOutcome({
        message: payload.message || "Saved.",
        emailStatus: payload.emailStatus || "not_configured",
      });
    } catch {
      setError("Network error while saving your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      aria-labelledby="lead-capture-heading"
      className={`rounded-lg border p-5 sm:p-6 ${
        conversionTier === "high_savings"
          ? "border-[#19251C] bg-[#19251C] text-[#F7F8F3]"
          : "border-[#DCE2D5] bg-[#FFFFFF] text-[#19251C]"
      }`}
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-lg space-y-2">
          {conversionTier === "high_savings" ? (
            <>
              <span className="inline-flex items-center rounded bg-[#C9F875] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#19251C]">
                High-savings workload · {formatCurrency(monthlySavings)}/mo
              </span>
              <h2
                id="lead-capture-heading"
                className="text-xl font-bold tracking-tight text-white sm:text-2xl"
              >
                Capture even more with Meterline committed capacity
              </h2>
              <p className="text-sm leading-relaxed text-[#D5DFD6]">
                At your scale, a flat committed-capacity agreement and automated routing gateway can lock in predictable savings beyond manual prompt tweaks. Leave your email to receive your shareable report and register consultation interest — no fake calendar bookings.
              </p>
              {consultationUrl && (
                <a
                  href={consultationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#C9F875] underline underline-offset-4 hover:opacity-90"
                >
                  Open external booking page
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </>
          ) : conversionTier === "low_savings" ? (
            <>
              <div className="flex items-center gap-2 text-[#547663]">
                <Bell className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Already running lean
                </span>
              </div>
              <h2
                id="lead-capture-heading"
                className="text-xl font-bold tracking-tight text-[#19251C]"
              >
                Your stack is already close to optimal
              </h2>
              <p className="text-sm leading-relaxed text-[#4F6155]">
                Estimated savings are under $50/month, so we won&apos;t invent fake recommendations. Leave your email to save this report and join our price-drop notification list (automated price monitoring is planned, not yet active).
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-[#547663]">
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider">
                  Save &amp; share
                </span>
              </div>
              <h2
                id="lead-capture-heading"
                className="text-xl font-bold tracking-tight text-[#19251C]"
              >
                Email yourself this report and roadmap
              </h2>
              <p className="text-sm leading-relaxed text-[#4F6155]">
                Your public link works without an account. Enter your email to get a copy of the report and prioritized action plan. We strip your email and company name from every public URL.
              </p>
            </>
          )}
        </div>

        <form onSubmit={handleSubmit} className="w-full max-w-md space-y-3" noValidate>
          <div>
            <label
              htmlFor="lead-email"
              className={`block text-xs font-semibold ${
                conversionTier === "high_savings" ? "text-[#D5DFD6]" : "text-[#3D5245]"
              }`}
            >
              Email address *
            </label>
            <input
              id="lead-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className={`mt-1 w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                conversionTier === "high_savings"
                  ? "border-[#394D3E] bg-[#243328] text-white placeholder:text-[#8DA092] focus:ring-[#C9F875]"
                  : "border-[#C2CCBA] bg-[#FFFFFF] text-[#19251C] placeholder:text-[#7E8F84] focus:ring-[#19251C]"
              }`}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-company"
                className={`block text-xs font-medium ${
                  conversionTier === "high_savings" ? "text-[#B6C5B9]" : "text-[#547663]"
                }`}
              >
                Company (optional, never public)
              </label>
              <input
                id="lead-company"
                type="text"
                maxLength={120}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Acme Labs"
                className={`mt-1 w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                  conversionTier === "high_savings"
                    ? "border-[#394D3E] bg-[#243328] text-white placeholder:text-[#8DA092] focus:ring-[#C9F875]"
                    : "border-[#C2CCBA] bg-[#FFFFFF] text-[#19251C] placeholder:text-[#7E8F84] focus:ring-[#19251C]"
                }`}
              />
            </div>

            <div>
              <label
                htmlFor="lead-role"
                className={`block text-xs font-medium ${
                  conversionTier === "high_savings" ? "text-[#B6C5B9]" : "text-[#547663]"
                }`}
              >
                Role (optional)
              </label>
              <input
                id="lead-role"
                type="text"
                maxLength={100}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="CTO / Eng Lead"
                className={`mt-1 w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                  conversionTier === "high_savings"
                    ? "border-[#394D3E] bg-[#243328] text-white placeholder:text-[#8DA092] focus:ring-[#C9F875]"
                    : "border-[#C2CCBA] bg-[#FFFFFF] text-[#19251C] placeholder:text-[#7E8F84] focus:ring-[#19251C]"
                }`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="lead-spend-band"
              className={`block text-xs font-medium ${
                conversionTier === "high_savings" ? "text-[#B6C5B9]" : "text-[#547663]"
              }`}
            >
              Monthly LLM spend band (optional)
            </label>
            <select
              id="lead-spend-band"
              value={spendBand}
              onChange={(e) => setSpendBand(e.target.value as SpendBand | "")}
              className={`mt-1 w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                conversionTier === "high_savings"
                  ? "border-[#394D3E] bg-[#243328] text-white focus:ring-[#C9F875]"
                  : "border-[#C2CCBA] bg-[#FFFFFF] text-[#19251C] focus:ring-[#19251C]"
              }`}
            >
              <option value="">Select a range...</option>
              {SPEND_BANDS.map((band) => (
                <option key={band} value={band}>
                  {SPEND_BAND_LABELS[band]}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-[#9B1C1C]/30 bg-[#FEF2F2] px-3 py-2 text-xs text-[#9B1C1C]"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {outcome && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
                outcome.emailStatus === "sent"
                  ? "border-[#1E5622]/30 bg-[#F0F7E2] text-[#1E5622]"
                  : "border-[#C2CCBA] bg-[#F7F8F3] text-[#19251C]"
              }`}
            >
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{outcome.message}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60 ${
              conversionTier === "high_savings"
                ? "bg-[#C9F875] text-[#19251C] hover:bg-[#b9eb60]"
                : "bg-[#19251C] text-[#C9F875] hover:bg-[#27382B]"
            }`}
          >
            {submitting
              ? "Saving..."
              : conversionTier === "high_savings"
                ? "Request Meterline consultation & email report"
                : conversionTier === "low_savings"
                  ? "Tell me when prices drop for my stack"
                  : "Email report & roadmap"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </section>
  );
}
