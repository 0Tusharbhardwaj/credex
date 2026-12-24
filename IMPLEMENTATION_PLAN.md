# IMPLEMENTATION_PLAN.md — TokenTrim

Tracks every requirement from the 8-page Meterline Web Development Intern Assignment PDF against the actual repository implementation.

## Status legend
- ✅ Implemented & verified locally
- ⚠️ Implemented in code, pending external credentials / live service test
- 🧑 Requires human developer action (real interviews, deployment accounts, video, screenshots)

## MVP Features Checklist

| # | Assignment Requirement | Status | Implementation |
|---|---|---|---|
| 1 | Support ≥6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, hosted open-weight) | ✅ | `lib/models/registry.ts` — 21 distinct models across OpenAI (5), Anthropic (3), Google (3), Mistral (4), DeepSeek (2, documented limitation), Groq (4) |
| 1b | Multi-line workload input with requests, tokens, task type, quality req, prefix %, batch % | ✅ | `components/workload/WorkloadBuilder.tsx` |
| 1c | Form state persists across page reloads | ✅ | `localStorage` persistence (`tokentrim_draft_v1`) |
| 2 | Plain-English AI intake → structured JSON validated against schema | ✅ | `app/api/intake/route.ts`, `lib/ai/intake.ts`, `lib/schemas/workload.ts` |
| 2b | Editable extracted fields marked explicit / inferred / unknown before calculation | ✅ | `SourceBadge` inside `WorkloadBuilder.tsx` |
| 2c | Graceful fallback to manual form on failure/timeout/disabled AI | ✅ | `app/api/intake/route.ts` + inline alert fallback |
| 2d | Full prompt(s) in `PROMPTS.md` | ✅ | `PROMPTS.md` |
| 3 | Deterministic cost engine (baseline, downgrade, caching, batch, routing, 20% commit) | ✅ | `lib/engine/*.ts` |
| 3b | No double-counting across interacting levers | ✅ | Scenario evaluator in `lib/engine/optimizer.ts`, verified by `tests/cost-engine.test.ts` |
| 3c | Sources in `PRICING_SOURCES.md` and `MODEL_TIERS.md` | ✅ | Root docs + live `/methodology` page |
| 4 | Results page: headline numbers, per-line breakdown, top 3 options, chart | ✅ | `components/report/ReportView.tsx`, `SavingsWaterfall.tsx` |
| 4b | High savings (>$1k/mo) surfaces Meterline; low savings (<$50/mo) is honest | ✅ | `components/report/LeadCaptureCard.tsx` |
| 5 | Lead capture stored in real backend (Supabase PostgreSQL) | ⚠️ | `app/api/leads/route.ts` + `supabase/migrations/20261224000001_init.sql` (needs live Supabase env vars) |
| 5b | Transactional email (Resend) with report link | ⚠️ | `lib/email/resend.ts` (needs `RESEND_API_KEY` + `EMAIL_FROM`) |
| 5c | Abuse protection: per-IP rate limiting, max input length, hard $5/day LLM spend cap | ⚠️ | `lib/security/rate-limit.ts`, `lib/security/budget.ts`, atomic Postgres RPCs (fail-closed) |
| 6 | Unique public shareable URL stripping email/company name | ⚠️ | `app/report/[slug]/page.tsx`, `app/api/reports/route.ts`, `sanitizePublicLabel()` |
| 6b | Dynamic Open Graph image + Twitter/X card tags | ✅ | `app/report/[slug]/opengraph-image.tsx` + `generateMetadata` |

## Required Deliverables Checklist

- [x] `README.md` (needs live URL, screenshots, demo video once deployed)
- [x] `ARCHITECTURE.md`
- [x] `BUILD_LOG.md` (honestly records compressed timeline)
- [x] `RETRO.md`
- [x] `TESTS.md` (23 automated tests)
- [x] `.github/workflows/ci.yml`
- [x] `PRICING_SOURCES.md`
- [x] `MODEL_TIERS.md`
- [x] `PROMPTS.md`
- [x] `GTM.md`
- [x] `UNIT_ECONOMICS.md`
- [x] `CUSTOMER_CONVERSATIONS.md` (🧑 template ready — real human interviews required)
- [x] `LANDING_COPY.md`
- [x] `METRICS.md`
- [ ] Public GitHub repo push & green CI badge (🧑 needs remote repo)
- [ ] Live Vercel deployment & env vars (🧑 needs Vercel + Supabase + Gemini + Resend keys)
- [ ] Mobile Lighthouse measurement (≥85 Perf / ≥90 A11y / ≥90 Best Practices)
- [ ] 3 real screenshots + demo video link
