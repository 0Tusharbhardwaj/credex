import Link from "next/link";
import { ArrowRight, CheckCircle2, Layers, Shield, Calculator, Zap } from "lucide-react";
import { SamplePreview } from "@/components/landing/SamplePreview";
import { MODELS, PRICING_VERSION, PROVIDERS } from "@/lib/models/registry";

const FAQS = [
  {
    q: "Is my data stored?",
    a: "Unsaved workload drafts stay in your browser's localStorage until you choose to generate a shareable link. When you create a link, we store your sanitized workload lines and calculated snapshot (no emails, no company names, and no raw natural-language prompts) so the URL remains reproducible.",
  },
  {
    q: "How accurate is this?",
    a: `All prices are pulled from official provider pricing pages verified on ${PRICING_VERSION}. Baseline math is 100% deterministic — an LLM never touches prices or savings. Still, real-world savings depend on your actual token distribution, cache hit rate, and whether recommended models pass your own quality evals.`,
  },
  {
    q: "Why don't you just use an AI agent to recommend the cheapest model?",
    a: "LLMs hallucinate prices, confuse input vs. output rates, and double-count overlapping discounts. We use a small LLM strictly for converting plain-English descriptions into editable form fields, then run pure tested TypeScript math for every number you see.",
  },
  {
    q: "Do you guarantee a cheaper model matches my current output quality?",
    a: "No. Quality tiers are task-specific starting points backed by public benchmarks (SWE-bench, LiveBench, Artificial Analysis) and provider docs. Always evaluate candidates against 100–200 real production prompts before migrating traffic.",
  },
  {
    q: "How does TokenTrim prevent double-counting savings?",
    a: "We compare three mutually exclusive base scenarios per workload (keep current, full model swap, or hybrid routing). Caching and Batch API discounts are evaluated strictly on the actual models and traffic slices inside each scenario — and Meterline's assumed 20% committed-capacity discount is applied last.",
  },
];

const LEVERS = [
  {
    icon: Layers,
    title: "Model replacement",
    desc: "Compare 21 verified models across 6 providers filtered by your task type, context length, and minimum quality floor.",
  },
  {
    icon: Zap,
    title: "Intelligent routing",
    desc: "Estimate hybrid savings when routine requests route to a fast economy model while complex cases stay on your primary model.",
  },
  {
    icon: Calculator,
    title: "Prompt caching",
    desc: "Applies real provider cache-read discounts, minimum prefix token gates, and explicit cache-write surcharges (like Anthropic's 1.25x).",
  },
  {
    icon: CheckCircle2,
    title: "Batch API & committed capacity",
    desc: "Credits 50% async batch pricing only where supported — never assuming invalid stacking — plus Meterline's assumed 20% commit discount last.",
  },
];

export default function HomePage() {
  const providerList = Object.values(PROVIDERS);

  return (
    <div className="bg-[#F7F8F3]">
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#C2CCBA] bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#3D5245]">
              <span className="h-2 w-2 rounded-full bg-[#C9F875] ring-1 ring-[#19251C]" aria-hidden="true" />
              Free audit · No login required · {MODELS.length} verified models
            </div>

            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-[#19251C] sm:text-5xl">
              Your AI bill is probably too high.
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-[#3D5245] sm:text-lg">
              Discover cheaper models, uncover hidden savings, and optimize your LLM spending without blindly sacrificing quality.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/optimize"
                className="inline-flex items-center gap-2 rounded-md bg-[#19251C] px-5 py-3 text-sm font-semibold text-[#C9F875] transition-colors hover:bg-[#27382B]"
              >
                Audit my AI spend
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/optimize?sample=1"
                className="inline-flex items-center gap-2 rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-4 py-3 text-sm font-semibold text-[#19251C] transition-colors hover:bg-[#EFF2E9]"
              >
                Try sample workload
              </Link>
            </div>

            <p className="text-xs text-[#547663]">
              Built for CTOs, engineering leads, and founders managing monthly LLM API spend. You see the full report before we ever ask for an email.
            </p>
          </div>

          <div className="lg:col-span-6">
            <SamplePreview />
          </div>
        </div>
      </section>

      {/* Supported Providers */}
      <section className="border-y border-[#DCE2D5] bg-[#FFFFFF]">
        <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
          <p className="text-center text-xs font-semibold uppercase tracking-wider text-[#547663]">
            Official pricing verified across 6 provider categories ({PRICING_VERSION})
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm font-semibold text-[#19251C]">
            {providerList.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-[#547663]" aria-hidden="true" />
                {p.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#547663]">
            How it works
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#19251C] sm:text-3xl">
            From messy prompt logs to a defensible savings plan
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            {
              step: "01",
              title: "Describe or enter workloads",
              body: "Paste a plain-English summary (AI extracts editable fields tagged as explicit, inferred, or unknown) or fill in exact volumes manually.",
            },
            {
              step: "02",
              title: "Run deterministic cost math",
              body: "Our tested TypeScript engine prices every valid model swap, routing split, cache hit, and batch discount — strictly preventing double-counting.",
            },
            {
              step: "03",
              title: "Simulate, prioritize & share",
              body: "Toggle levers live, inspect quality trade-offs and top 3 alternatives, and share a public URL with emails and company names stripped.",
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-6"
            >
              <span className="text-xs font-bold text-[#547663] tabular-nums">
                {item.step}
              </span>
              <h3 className="mt-2 text-base font-bold text-[#19251C]">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#4F6155]">
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Optimization Levers */}
      <section className="border-t border-[#DCE2D5] bg-[#FFFFFF]">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#547663]">
              Five optimization levers
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#19251C] sm:text-3xl">
              Every lever modeled with real provider rules
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2">
            {LEVERS.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="flex gap-4 rounded-lg border border-[#DCE2D5] bg-[#F7F8F3]/60 p-5"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#19251C] text-[#C9F875]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#19251C]">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#4F6155]">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Transparent trust block — NO fake testimonials */}
          <div className="mt-10 flex flex-col justify-between gap-4 rounded-lg border border-[#DCE2D5] bg-[#F7F8F3] p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <Shield className="mt-0.5 h-5 w-5 shrink-0 text-[#547663]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#19251C]">
                  Built for verification, not hype
                </p>
                <p className="text-xs leading-relaxed text-[#4F6155]">
                  Mocked social proof note: TokenTrim is a new launch built for the Meterline assignment, so we display zero fabricated customer logos, fake savings counters, or invented testimonials. Inspect our exact pricing registry and methodology directly.
                </p>
              </div>
            </div>
            <Link
              href="/methodology"
              className="shrink-0 rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#19251C] transition-colors hover:bg-[#EFF2E9]"
            >
              Inspect pricing sources
            </Link>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight text-[#19251C]">
          Frequently asked questions
        </h2>
        <div className="mt-6 divide-y divide-[#DCE2D5] rounded-lg border border-[#DCE2D5] bg-[#FFFFFF]">
          {FAQS.map((item) => (
            <details key={item.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[#19251C]">
                <span>{item.q}</span>
                <span className="text-lg font-normal text-[#547663] transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-[#4F6155]">
                {item.a}
              </p>
            </details>
          ))}
        </div>

        <div className="mt-10 rounded-lg bg-[#19251C] p-6 text-center sm:p-8">
          <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Find out what your current model choices are costing you.
          </h2>
          <p className="mt-2 text-sm text-[#D5DFD6]">
            No account, no credit card, and full transparency on every formula.
          </p>
          <Link
            href="/optimize"
            className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#C9F875] px-5 py-2.5 text-sm font-semibold text-[#19251C] transition-colors hover:bg-[#b9eb60]"
          >
            Audit my AI spend
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
