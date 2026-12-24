# TokenTrim

**Less spend. Same ambition.**

TokenTrim is a free, deterministic LLM cost auditing and optimization platform built for CTOs, engineering leads, and founders managing monthly API bills across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Groq. Visitors describe their workload in plain English (or enter exact token counts), see immediately how much they can save without double-counting interacting discounts, and get a zero-PII shareable report URL before ever being asked for an email.

## Live URL & Demo

- **Live deployment:** https://credex-blush.vercel.app
- **Demo video:** https://drive.google.com/drive/folders/13LEt2exV3tCKGiiPy_Cy_ZWFd9Igwijn?usp=sharing

## Screenshots

| Landing Page | Workload Builder (Sample Loaded) |
|---|---|
| ![TokenTrim Landing Page](public/screenshots/landing.png) | ![TokenTrim Workload Builder](public/screenshots/workload-builder.png) |

| Verified Pricing Registry (`/methodology`) | Green GitHub Actions CI |
|---|---|
| ![TokenTrim Methodology and Pricing Table](public/screenshots/methodology.png) | ![TokenTrim Green GitHub Actions CI](public/screenshots/ci-green.png) |

## Features

- **21 verified models across 6 providers** (OpenAI, Anthropic, Google Gemini, Mistral AI, DeepSeek, and Groq open-weight hosting) with official pricing URLs and verification dates (`2026-12-24`).
- **Plain-English AI intake** (`POST /api/intake`) using Gemini strictly for structured field extraction — every extracted value is tagged `explicit`, `inferred`, or `unknown` and editable before calculation. Fails closed to manual mode if disabled, rate-limited, or hitting the shared **$5/day hard budget cap**.
- **Pure deterministic cost engine** (`lib/engine/`) covering all five optimization levers (model replacement, intelligent routing, prompt caching, Batch API, and Meterline's assumed 20% committed capacity) with strict zero double-counting reconciliation.
- **Interactive optimization simulator & waterfall chart** reconciling `Sum of levers === Baseline − Optimized` to `$0.00` rounding difference.
- **Honest 3-tier lead conversion** shown *only* after results (high savings ≥$1,000/mo, moderate savings, low savings <$50/mo) backed by Supabase PostgreSQL and Resend transactional email.
- **Zero-PII shareable report URLs** (`/report/[slug]`) with dynamic `ImageResponse` Open Graph cards showing annual savings.

## Quick start (local)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in values for the integrations you want to test:

```bash
cp .env.example .env.local
```

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical base URL for report links, OG metadata, and emailed URLs |
| `NEXT_PUBLIC_SUPABASE_URL` | For persistence | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Optional | Reserved for public config (server uses service role) |
| `SUPABASE_SERVICE_ROLE_KEY` | For persistence | Server-only key for `reports`, `leads`, `rate_limits`, and `llm_usage` |
| `GEMINI_API_KEY` | For AI intake | Server-only Gemini API key used solely by `POST /api/intake` |
| `LLM_INTAKE_MODEL` | Optional | Defaults to `gemini-3.5-flash-lite` |
| `LLM_DAILY_BUDGET_USD` | Optional | Hard shared daily cap (clamped max `5` USD) |
| `RESEND_API_KEY` | For emails | Server-only Resend API key |
| `EMAIL_FROM` | For emails | Verified sender address (e.g., `TokenTrim <reports@yourdomain.com>`) |
| `CONSULTATION_URL` | Optional | External booking URL; when omitted, captures consultation interest honestly |

*Manual-mode note:* The landing page, workload builder, sample preview, local calculation engine, interactive simulator, and `/methodology` page work completely without external API keys.

### 3. Apply database migration (Supabase)

Run [`supabase/migrations/20261224000001_init.sql`](./supabase/migrations/20261224000001_init.sql) in the Supabase SQL Editor (or via `supabase db push`). This creates `reports`, `leads`, `rate_limits`, `llm_usage`, Row Level Security rules, and the atomic RPC functions.

### 4. Run development & verification commands

```bash
npm run dev        # Start local dev server
npm run lint       # ESLint checks
npm run typecheck  # TypeScript strict check
npm run test       # Run all 23 Vitest automated tests
npm run build      # Production build
```

## Deployment (Vercel)

1. Push this repository to GitHub (`.github/workflows/ci.yml` automatically runs lint, typecheck, and tests on every push to `main`).
2. Import the repository in Vercel.
3. Add the environment variables listed above (never prefix secrets with `NEXT_PUBLIC_`).
4. Set `NEXT_PUBLIC_APP_URL` to your deployed `https://...vercel.app` domain.
5. Verify `/`, `/optimize`, `/methodology`, `/privacy`, shareable `/report/[slug]`, `/report/[slug]/opengraph-image`, and test `POST /api/intake` and `POST /api/leads` end to end.

## Decisions

Five genuine technical and product trade-offs made while building TokenTrim:

1. **Pure TypeScript engine over LLM-calculated pricing.** Early prototypes of cost tools often ask an LLM to suggest cheaper models and estimate bills directly. We rejected that completely: LLMs hallucinate pricing tables, miss long-context thresholds, and double-count discounts. Keeping Gemini strictly at the plain-English intake boundary makes every dollar verifiable and unit-testable.
2. **Fail-closed atomic Postgres budget reservation over in-memory counters.** Serverless functions scale across isolated instances where an in-memory counter cannot enforce a hard `$5/day` spend cap. We used a `SELECT ... FOR UPDATE` Postgres RPC (`reserve_llm_budget`) to reserve worst-case cost *before* calling Gemini and reconcile on success. The trade-off: if Supabase is offline, AI intake is disabled rather than risking an uncapped key.
3. **Conservative non-stacking defaults for batch + caching.** Anthropic documents that Message Batches can stack with prompt caching on best-effort hits, whereas OpenAI/Gemini/Mistral/Groq do not guarantee cache locality inside asynchronous 24-hour batches. Instead of optimistically multiplying 50% × 90% everywhere, our engine picks the cheaper *compatible* option per traffic slice on non-stacking providers.
4. **Peak UTC pricing as DeepSeek's baseline.** DeepSeek bills Peak hours at 2× Off-Peak rates. Rather than flattering savings or assuming every team runs cron jobs outside UTC business hours, we modeled Peak rates conservatively and documented the 50% off-peak discount explicitly.
5. **Single full-stack Next.js monolith with direct REST `fetch` to Gemini.** Skipping separate Express backends, Docker, auth, vector DBs, and heavy LLM SDKs cut build complexity, cold starts, and bundle size under a compressed deadline — while still delivering App Router SSR, dynamic `ImageResponse` OG cards, strict CSP headers, and clean separation between `lib/engine/`, `lib/ai/`, and `app/api/`.
