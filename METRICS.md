# METRICS.md — TokenTrim

## North Star metric

**Qualified high-savings reports generated per week** — unique saved audit reports where calculated optimization savings are **≥$1,000/month** (and input volumes appear realistic, not empty/sample clicks).

**Why not DAU?** TokenTrim is an episodic financial audit tool most engineering teams run once a quarter or right after a pricing shock. Daily active users would reward artificial engagement loops rather than real buyer intent. Qualified high-savings reports directly measure *both* sides of the product's job: delivering genuine value to engineers and surfacing Meterline's exact ICP (teams with large, optimizable LLM bills).

## Three input metrics that drive it

1. **Audit completion rate** (`completed_audits / optimize_page_visits`): Measures whether the plain-English intake and manual form get visitors to a real calculation without friction or abandonment.
2. **Shareable report creation rate** (`saved_public_reports / completed_audits`): Measures trust in the results — teams only generate a Slack-ready link when the breakdown is credible enough to show a CTO or co-founder.
3. **High-savings lead conversion rate** (`consultation_interest_leads / high_savings_reports`): Measures whether surfacing Meterline *after* proven value actually converts qualified buyers into commercial conversations.

## What we'd instrument first

Start lightweight with zero extra bloat — emit server-side structured events (or a minimal Postgres `events` table / privacy-friendly PostHog) only on five funnel milestones:

1. `optimize_viewed` (with `?sample=1` flag)
2. `intake_succeeded` vs. `intake_fallback` (tracks AI reliability and budget hits)
3. `audit_calculated` (bucketed spend tier + workload count, zero prompt text)
4. `report_saved` (tracks share intent + conversion tier)
5. `lead_submitted` (tracks `lead_type` + `email_delivery_status`)

## What number would make us change direction

If after **100+ real completed audits** we see **<10% reaching `$1,000/mo` in savings** *or* **<3% of high-savings reports submitting consultation interest**, the acquisition thesis is misaligned: either we are attracting hobbyists rather than Seed–Series B spenders (shift distribution toward CTO-specific bill teardowns and CSV usage import), or teams distrust self-entered token estimates (prioritize one-click OpenAI/Anthropic usage CSV import and live prompt spot-checks ahead of new pricing features).
