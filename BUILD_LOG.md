# BUILD_LOG.md — TokenTrim

> **Honesty note:** The assignment requests 6 daily entries matching Git history across a 6-day window. Discovery conversations and product planning started a couple of days earlier (`2026-12-22` to `2026-12-23`), while all application code and Git commits were produced during a single focused sprint on **2026-12-24** using Antigravity. No commits were backdated and no inactive days are padded with invented code.

## Day 1 — 2026-12-19
**Hours worked:** 0
**Shipped today:** Nothing — project not yet started in this workspace.
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** Assignment sprint began on 2026-12-24.

## Day 2 — 2026-12-20
**Hours worked:** 0
**Shipped today:** Nothing — project not yet started in this workspace.
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** Assignment sprint began on 2026-12-24.

## Day 3 — 2026-12-21
**Hours worked:** 0
**Shipped today:** Nothing — project not yet started in this workspace.
**Learned:** N/A
**Stuck on:** N/A
**Tomorrow:** Assignment sprint began on 2026-12-24.

## Day 4 — 2026-12-22
**Hours worked:** ~1 (non-coding; informal discovery & early scoping)
**Shipped today:** No code committed. Spoke with people who use LLM APIs to understand how they think about model choice, token costs, and switching risks; began scoping the TokenTrim idea using ChatGPT.
**Learned:** Early conversations helped frame the core product requirement: engineers care about whether a cheaper model holds up on their real task before trusting dollar savings.
**Stuck on:** Final structured interview notes and exact direct quotes still need to be written up cleanly in `CUSTOMER_CONVERSATIONS.md`.
**Tomorrow:** Finalize the product specification, architecture plan, and master development checklist before coding.

## Day 5 — 2026-12-23
**Hours worked:** ~1–2 (non-coding; planning & spec drafting)
**Shipped today:** No code committed. Planned the TokenTrim architecture, stack, MVP scope, and master development plan using ChatGPT (Next.js App Router, Supabase PostgreSQL, deterministic cost engine, AI intake strictly for extraction, `$5/day` cap, and Resend email).
**Learned:** Keeping the LLM out of cost math and clearly separating public report data from private lead records resolves the biggest trust and security risks up front.
**Stuck on:** Waiting to set aside an uninterrupted coding block and gather external credentials (Supabase, Gemini, Resend, Vercel).
**Tomorrow:** Execute the full end-to-end build, verification, and documentation sprint.

## Day 6 — 2026-12-24
**Hours worked:** ~4 (compressed build sprint, starting 18:42 IST)
**Shipped today:**
- Researched official pricing pages across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, Groq open-weight) and built `lib/models/registry.ts` with 21 verified models.
- Implemented deterministic cost engine (`lib/engine/`) covering baseline cost (with Haiku 5.5 >100K threshold), model replacement, conservative hybrid routing, prompt caching (with Anthropic explicit 1.25× write surcharge and min-prefix gates), Batch API stacking/non-stacking logic, and Meterline's assumed 20% committed capacity applied last.
- Implemented Supabase SQL migration (`supabase/migrations/20261224000001_init.sql`) with RLS, atomic IP rate limiting, and fail-closed atomic `$5/day` LLM budget reservation RPCs.
- Built API routes (`/api/intake`, `/api/reports`, `/api/reports/[slug]`, `/api/leads`) with Resend email integration and server-side recalculation.
- Built full responsive UI: landing page with live computed sample preview, multi-workload builder with plain-English AI intake + `localStorage` persistence, results view with Recharts waterfall bridge & interactive simulator, 3-tier lead capture, `/methodology`, `/privacy`, public `/report/[slug]`, and dynamic `ImageResponse` OG image.
- Added 23 automated Vitest tests (all passing), GitHub Actions CI workflow, and all required engineering and entrepreneurial Markdown documents.
**Learned:**
- DeepSeek's first-party API exposes two distinct tiers (`deepseek-v4-pro`, `deepseek-flash`) with Peak vs. Off-Peak (2×) pricing, rather than three tiers — documenting the limitation honestly beats inventing a tier.
- On non-stacking batch providers, caching can actually *beat* the 50% Batch API discount on heavy repeated-prefix workloads, so evaluating both per slice avoids under- or over-estimating savings.
**Stuck on:**
- External credentials (`SUPABASE_*`, `GEMINI_API_KEY`, `RESEND_API_KEY`), live Vercel deployment URL, real screenshots, demo video, and 3 genuine customer conversations require human setup/input outside the local code workspace.
- Initial `npm install` hit 403 inside the offline sandbox before succeeding outside it; `tsc` walked up to parent `node_modules/@types` until fixed with `"typeRoots": ["./node_modules/@types"]`.
**Tomorrow:** Configure live Supabase, Gemini, Resend, and Vercel env vars; run end-to-end production tests + mobile Lighthouse; record demo video; capture 3 screenshots; finalize structured notes from real LLM-API user conversations in `CUSTOMER_CONVERSATIONS.md`.
