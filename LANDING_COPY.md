# LANDING_COPY.md — TokenTrim

## Hero

- **Headline (7 words — limit ≤10):** Your AI bill is probably too high.
- **Subheadline (15 words — limit ≤25):** Discover cheaper models, uncover hidden savings, and optimize your LLM spending without blindly sacrificing quality.
- **Primary CTA:** Audit my AI spend
- **Secondary CTA:** Try sample workload

## Social proof block *(explicitly labeled as mocked)*

> **Label: Mocked social proof / sample notice**
> TokenTrim is a new launch built for the Meterline assignment. Rather than fabricating customer logos, inflated dollar savings counters, or fake testimonials, the landing page displays a **live computed sample preview** clearly badged `Sample data · Illustrative`, alongside a direct trust callout linking to `/methodology` where every verified provider price can be inspected.

## Five FAQs

### 1. Is my data stored?
Unsaved workload drafts stay in your browser's `localStorage` until you choose to generate a shareable link. When you create a link, we store your sanitized workload lines and calculated snapshot (no emails, no company names, and no raw natural-language prompts) so the URL remains reproducible.

### 2. How accurate is this?
All prices are pulled from official provider pricing pages verified on `2026-12-24`. Baseline math is 100% deterministic — an LLM never touches prices or savings. Real-world savings depend on your actual token distribution, cache hit rate, and whether recommended models pass your own quality evals.

### 3. Why don't you just use an AI agent to recommend the cheapest model?
LLMs hallucinate prices, confuse input vs. output rates, and double-count overlapping discounts. We use a small LLM strictly for converting plain-English descriptions into editable form fields, then run pure tested TypeScript math for every number you see.

### 4. Do you guarantee a cheaper model matches my current output quality?
No. Quality tiers are task-specific starting points backed by public benchmarks (SWE-bench, LiveBench, Artificial Analysis) and provider docs. Always evaluate candidates against 100–200 real production prompts before migrating traffic.

### 5. How does TokenTrim prevent double-counting savings?
We compare three mutually exclusive base scenarios per workload (keep current, full model swap, or hybrid routing). Caching and Batch API discounts are evaluated strictly on the actual models and traffic slices inside each scenario — and Meterline's assumed 20% committed-capacity discount is applied last.
