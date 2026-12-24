# UNIT_ECONOMICS.md — TokenTrim

> **Transparency note:** Meterline is a fictional company. All revenue, margin, CAC, and conversion figures below are explicit **planning assumptions** clearly separated from measured product telemetry.

## What one converted customer is worth to Meterline

Assume Meterline's core ICP customer spends **$15,000/month ($180,000/year)** on LLM APIs before optimization.

- After right-sizing models, caching, and batching (~45% technical reduction), remaining steady-state spend is **~$8,250/month ($99,000/year)**.
- Meterline sells committed capacity at a flat 20% discount off list price → customer pays **~$6,600/month ($79,200/year ACV)**.
- Assume Meterline purchases wholesale reserved capacity at ~35% off list (~$5,363/month COGS) and retains a **~18.7% gross margin** on resold tokens — roughly **$1,237/month ($14,850/year gross profit)** per customer. *(Note: pure software routing fees could lift gross margin to 40–60%, but we model conservatively here.)*
- Assuming **24-month average retention**, customer LTV gross profit is **~$29,700**.

## Estimated CAC by GTM channel (first 90 days)

All channels start with $0 paid media; CAC reflects founder/content time valued at **$75/hour**:

| Channel | Effort / mo | Est. customers / mo | Blended CAC |
|---|---|---|---|
| Founder-led DM audits | 12 hrs ($900) | 1.5 | **$600** |
| Technical teardowns + `Show HN` | 16 hrs ($1,200) | 2.0 | **$600** |
| Newsletter / Discord organic | 4 hrs ($300) | 0.5 | **$600** |
| Shareable report loop (viral) | ~2 hrs ($150) | 0.5 | **$300** |
| **Tool infra (Vercel + Supabase + Gemini cap)** | ~$100/mo fixed | — | *Marginal* |

Even adding tool infra (`$100/mo`) and worst-case Gemini budget (`$150/mo` max at `$5/day`), total acquisition cost is **~$650/customer** → **LTV:CAC ≈ 45:1** and **payback < 1 month** (since gross profit is ~$1,237/mo).

## Funnel conversion rates required to be profitable

Working backward from a **$650 CAC** (covered by 1 month of gross profit, with sales call time ~$150/call):

- If **10%** of high-savings reports (`≥$1,000/mo`) book/request a call, and
- **20%** of calls convert into a paying annual contract (**2% overall** high-savings report → customer):
  - Every **50 qualified high-savings reports** produce **5 calls** and **1 paying customer** (`$79,200 ACV`, `$14,850/yr gross profit`).
  - Break-even threshold is far lower: even at **5% report→call × 10% call→close (0.5% overall)**, 200 high-savings reports still yield 1 customer paying back acquisition costs inside month 1.

## What must be true to drive $1M ARR in 18 months

- At **$79,200 ACV**, `$1M ARR` requires **~13 active customers** (`13 × $79,200 = $1,029,600 ARR`, or ~15 signed accounting for ~13% logo churn).
- At **2% overall conversion** from qualified high-savings reports (`≥$1,000/mo`), TokenTrim needs **~750 high-savings reports** over 18 months — just **~42 high-savings reports/month** (~10/week).
- Assuming 20% of all completed audits clear `$1,000/mo` in identified savings, that requires **~210 completed audits/month** (~7/day) — completely achievable via compounding organic SEO, periodic pricing-change teardowns, and shareable `/report/[slug]` cards without paid ads.

**Biggest risk to this math:** If real enterprise margins on resold tokens compress below 10% (or sales cycles exceed 4 months for Seed–Series B buyers), Meterline must layer a platform routing fee rather than relying purely on committed-capacity spread.
