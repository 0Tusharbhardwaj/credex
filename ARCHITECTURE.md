# ARCHITECTURE.md — TokenTrim

## System diagram

```mermaid
flowchart LR
    User["Visitor / CTO / Engineer"]
    Browser["Browser (Next.js Client + localStorage)"]
    App["Next.js App Router (Vercel Serverless)"]
    Engine["Deterministic Cost Engine (lib/engine/*)"]
    Registry["Typed Model Registry (lib/models/registry.ts)"]
    IntakeAPI["POST /api/intake"]
    ReportsAPI["POST /api/reports & GET /api/reports/[slug]"]
    LeadsAPI["POST /api/leads"]
    OG["/report/[slug]/opengraph-image"]
    Gemini["Gemini REST API (gemini-2.5-flash-lite)"]
    Supabase[("Supabase PostgreSQL\n(reports, leads, rate_limits, llm_usage)")]
    Resend["Resend Email API"]

    User --> Browser
    Browser <-->|"Unsaved drafts"| Browser
    Browser -->|"Plain-English text"| IntakeAPI
    IntakeAPI -->|"1. Atomic rate limit & $5/day reserve"| Supabase
    IntakeAPI -->|"2. JSON extraction (timeout 12s)"| Gemini
    IntakeAPI -->|"3. Reconcile actual cost"| Supabase
    IntakeAPI -->|"Validated editable draft (explicit/inferred/unknown)"| Browser

    Browser -->|"Live simulation"| Engine
    Engine --> Registry

    Browser -->|"Save public link"| ReportsAPI
    ReportsAPI -->|"Recompute server-side + sanitize labels"| Engine
    ReportsAPI -->|"Store zero-PII snapshot"| Supabase

    Browser -->|"Submit email after results"| LeadsAPI
    LeadsAPI -->|"Store private lead (RLS locked)"| Supabase
    LeadsAPI -->|"Send report link"| Resend

    App -->|"Public SSR page"| Supabase
    OG -->|"Dynamic PNG card"| Supabase
```

## Data flow: plain-English input to shareable report

1. **Drafting (client-only):** Unsaved workload edits persist immediately in `localStorage` (`tokentrim_draft_v1`). No network call occurs until the user invokes AI intake or saves a shareable link.
2. **Optional plain-English intake (`POST /api/intake`):**
   - Body size capped (`8 KB`), text validated (`10–2,000` chars).
   - Distributed per-IP fixed-window rate limit (`10 req/hr`, SHA-256 hashed IP) checked atomically via Postgres RPC (`check_and_increment_rate_limit`).
   - Conservative worst-case token cost is calculated (`estimateWorstCaseIntakeCostUsd`) and atomically reserved inside `llm_usage` using `SELECT ... FOR UPDATE` (`reserve_llm_budget`).
   - Gemini REST API is called with `responseMimeType: "application/json"`, `temperature: 0`, `maxOutputTokens: 1200`, and a `12s` `AbortSignal.timeout`.
   - Output is parsed, validated against `intakeResponseSchema` (Zod), cross-checked against `MODEL_MAP` (unknown model IDs nulled with warning), and returned with `explicit | inferred | unknown` tags.
   - On success, `reconcile_llm_budget` replaces the conservative reservation with actual reported cost. On timeout/uncertain failure, the reservation is *retained* so spending can never exceed `$5/day`.
3. **Human review & deterministic calculation:**
   - The user reviews/edits extracted fields before clicking **Calculate savings**.
   - `runCostAudit()` runs purely in TypeScript across mutually exclusive base scenarios (`keep_current`, `replace_model`, `hybrid_routing`), evaluates compatible caching/batch discounts per slice, and applies Meterline's assumed 20% committed-capacity discount last.
4. **Public snapshot creation (`POST /api/reports`):**
   - Server validates payload, sanitizes workload labels (strips emails, URLs, phone numbers), **recalculates the entire report server-side** (never trusting client totals), assigns a 72-bit random slug (`generatePublicSlug()`), and writes to `reports`.
5. **Lead capture & email (`POST /api/leads`):**
   - Shown only *after* results. Stored in the separate `leads` table protected by RLS (zero public policies). Sends email via Resend and records exact delivery status (`sent | failed | not_configured`).
6. **Public sharing (`/report/[slug]` & `opengraph-image`):**
   - Server component explicitly selects only non-PII columns from `reports`. Dynamic `ImageResponse` renders a 1200×630 PNG preview displaying annual savings and reduction %.

## Stack justification

- **Next.js App Router + TypeScript strict mode:** Single repository for marketing SSR, client calculator, API routes, and native `ImageResponse` OG generation — zero CORS setup and minimal cold-start overhead.
- **Tailwind CSS v4 + Lucide + Recharts:** Crisp financial aesthetic without heavy component frameworks or prebuilt dashboard templates. Recharts is dynamically imported (`ssr: false`) on the results view so the landing page ships minimal JS.
- **Zod:** Shared validation contracts across client forms, AI intake parsing, and server API endpoints.
- **Supabase PostgreSQL:** Managed Postgres supporting atomic row-level locks (`FOR UPDATE`) required for strict distributed `$5/day` budget enforcement, plus RLS isolating private lead records.
- **Gemini 2.5 Flash-Lite via REST `fetch`:** Ultra-low cost (`$0.10/$0.40` per 1M tokens) for extraction, zero heavy SDK dependency, exact `AbortSignal` timeouts, and transparent token usage accounting.
- **Resend:** Clean transactional email API with explicit error reporting so delivery failures are never masked.

## Bounding LLM cost & latency

- **Cost:** Worst-case token reservation before every call (`$5/day` hard shared cap, `fail-closed` when DB unavailable), `2,000`-char input limit, `1,200` max output tokens, `temperature: 0`, and `10 req/hr/IP` rate limiting.
- **Latency:** Compact system prompt, lightweight extraction model (`gemini-2.5-flash-lite`), `12s` hard timeout, and immediate manual-form fallback if slow or failing.
- **Prompt injection defense:** User input is wrapped in `<user_workload>` tags with closing-tag escaping, strictly separated via `systemInstruction`, and stripped of access to secrets/DB/tools.

## Security architecture

- Strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` headers in `next.config.ts`.
- All secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `RESEND_API_KEY`) stay strictly server-side — never prefixed with `NEXT_PUBLIC_`.
- Row Level Security enabled on every table (`reports`, `leads`, `rate_limits`, `llm_usage`), with RPC execution granted solely to `service_role`.
- Public report URLs strip lead PII and sanitize user labels (`sanitizePublicLabel`).
- Server-side recalculation prevents forged savings screenshots on shared URLs.

## Scaling to 10,000 reports per day

10,000 reports/day averages ~0.12 writes/sec (~2–5 req/sec peak), which Postgres easily handles — the main changes would be operational:

1. **CDN & ISR caching for public reports:** Since saved report snapshots are immutable per slug, set `Cache-Control: public, s-maxage=86400, stale-while-revalidate=604800` on `/report/[slug]` and `/report/[slug]/opengraph-image` to serve viral HN/Product Hunt spikes from the edge.
2. **Edge rate limiting (Upstash Redis / Vercel WAF):** Move fixed-window IP rate limiting off Postgres hot rows to reduce write amplification and prevent abuse before hitting serverless compute.
3. **Async email queue:** Enqueue Resend sends through a lightweight background worker (e.g., QStash or Inngest) with retries instead of awaiting SMTP/HTTP delivery inline inside `POST /api/leads`.
4. **Database maintenance & partitioning:** Schedule nightly cleanup for expired `rate_limits` rows rather than running `DELETE` inside the RPC hot path, and add read replicas only when analytics queries grow.
5. **Observability & budget alerting:** Add structured logging, Sentry error capture, and webhook alerts when `llm_usage` crosses 70% and 95% of the daily cap.
6. **Price registry automation:** Store versioned pricing snapshots in Postgres with a weekly scheduled verification diff job to alert teams when provider prices shift.
