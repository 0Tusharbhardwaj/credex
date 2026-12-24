import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy & Public Reports",
  description:
    "How TokenTrim handles workload drafts, public share URLs, optional emails, rate limits, and LLM intake safety.",
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#547663]">
          Privacy &amp; data handling
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-[#19251C]">
          What we store — and what stays private
        </h1>
      </div>

      <div className="space-y-5 rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-6 text-sm leading-relaxed text-[#3D5245]">
        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#19251C]">1. Unsaved drafts</h2>
          <p>
            Workloads you enter on the audit page are saved locally in your browser&apos;s <code className="rounded bg-[#EFF2E9] px-1 text-xs">localStorage</code> so reloads don&apos;t erase your work. Nothing is sent to our database until you save a shareable link or submit an email.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#19251C]">2. Public shareable links</h2>
          <p>
            When you click <strong>Copy report link</strong> or <strong>Share</strong>, we generate a random 12-character slug and persist only the sanitized workload parameters (model IDs, volumes, token estimates, task types) and calculated result snapshot. We strip emails, URLs, and phone-number patterns from workload labels before saving.
          </p>
          <p className="font-semibold text-[#19251C]">
            Public URLs never display email addresses, company names, roles, spend bands, API keys, or raw natural-language intake prompts.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#19251C]">3. Optional lead &amp; email capture</h2>
          <p>
            If you choose to email yourself a report, request a Meterline consultation, or join the price-drop notification list, your email and optional fields (company, role, spend band) are stored in a separate private table protected by Row Level Security and inaccessible from public APIs.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#19251C]">4. Plain-English AI intake safety</h2>
          <p>
            When AI intake is enabled, your description is sent over HTTPS to a low-cost Gemini model solely to extract structured fields. Descriptions are never stored in our database. We enforce a 2,000-character limit, per-IP rate limiting (10/hour), and an atomic shared <strong>$5/day hard spending cap</strong> backed by PostgreSQL so visitors cannot exhaust the API key. If the cap is reached or storage is offline, AI intake fails closed and manual mode remains fully usable.
          </p>
        </section>

        <section className="space-y-1.5">
          <h2 className="text-base font-bold text-[#19251C]">5. Rate-limit identifiers</h2>
          <p>
            To enforce per-IP rate limits without storing raw IP addresses, we store a truncated SHA-256 hash in a rolling window table that automatically prunes records older than 24 hours.
          </p>
        </section>
      </div>

      <p className="text-xs text-[#547663]">
        Ready to run an audit?{" "}
        <Link href="/optimize" className="font-semibold text-[#19251C] underline underline-offset-2">
          Start here →
        </Link>
      </p>
    </div>
  );
}
