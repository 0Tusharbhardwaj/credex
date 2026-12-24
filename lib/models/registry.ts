import type { ProviderId, QualityTier, TaskType } from "@/lib/schemas/workload";

export const PRICING_VERSION = "2026-12-24";
export const SCHEMA_VERSION = "1.0.0";

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  shortName: string;
  pricingUrl: string;
  notes: string;
}

export interface CachingSpec {
  supported: boolean;
  /** Cost per 1M tokens when reading a cached prefix */
  readPricePer1M: number | null;
  /** Cost per 1M tokens when writing a cache entry (null if implicit/no write premium) */
  writePricePer1M: number | null;
  /** Minimum prefix length in tokens before caching activates */
  minPrefixTokens: number;
  /** Whether cache writes charge a premium over base input price (e.g. Anthropic 1.25x) */
  mode: "implicit" | "explicit_write" | "unsupported";
  /** Conservative assumed cache hit rate for eligible repeated prefixes (0–1) */
  assumedHitRate: number;
  /** Source note / limitation */
  note: string;
}

export interface BatchSpec {
  supported: boolean;
  /** Fraction discount off standard input/output prices (e.g. 0.5 = 50% off) */
  discountRate: number;
  /** Whether batch discount stacks cleanly with prompt caching */
  stacksWithCaching: boolean;
  note: string;
}

export interface LongContextThreshold {
  aboveInputTokens: number;
  inputPer1M: number;
  outputPer1M: number;
  cacheReadPer1M: number | null;
  cacheWritePer1M: number | null;
}

export interface ModelSpec {
  id: string;
  displayName: string;
  developer: string;
  provider: ProviderId;
  tierLabel: "flagship" | "mid" | "small";
  inputPer1M: number;
  outputPer1M: number;
  longContextThreshold?: LongContextThreshold;
  contextWindow: number;
  caching: CachingSpec;
  batch: BatchSpec;
  taskTiers: Record<TaskType, QualityTier>;
  benchmarkEvidence: string;
  benchmarkUrl: string;
  pricingUrl: string;
  verifiedDate: string;
  notes?: string;
}

export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  openai: {
    id: "openai",
    name: "OpenAI",
    shortName: "OpenAI",
    pricingUrl: "https://openai.com/api/pricing/",
    notes: "Automatic prompt caching (min 1,024 tokens) and 50% Batch API discount.",
  },
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    shortName: "Anthropic",
    pricingUrl: "https://www.anthropic.com/pricing",
    notes: "Explicit 5-min TTL cache writes at 1.25x input; cache reads at 0.05x–0.10x input; 50% Batch API discount stacks with caching on best-effort hits.",
  },
  google: {
    id: "google",
    name: "Google Gemini",
    shortName: "Google",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    notes: "Implicit context caching with 90% read discount and no storage fee; 50% Batch API discount.",
  },
  mistral: {
    id: "mistral",
    name: "Mistral AI",
    shortName: "Mistral",
    pricingUrl: "https://mistral.ai/pricing#api-pricing",
    notes: "Standard list prices (regional EU/US residency adds +10%); prompt caching on Large tier (64-token blocks); Batch API saves 50%.",
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    shortName: "DeepSeek",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    notes: "Conservatively modeled at Peak UTC rates (Off-Peak is 50% lower). First-party API exposes two distinct model tiers (V4 Pro and Flash).",
  },
  groq: {
    id: "groq",
    name: "Groq (Open-Weight)",
    shortName: "Groq",
    pricingUrl: "https://console.groq.com/docs/models",
    notes: "High-speed LPU hosting for open-weight models. Prompt caching (50% off input) available on GPT-OSS models; Batch API saves 50%.",
  },
};

const VERIFIED = "2026-12-24";

export const MODELS: ModelSpec[] = [
  // ── OpenAI ────────────────────────────────────────────────────────────────
  {
    id: "gpt-5",
    displayName: "GPT-5",
    developer: "OpenAI",
    provider: "openai",
    tierLabel: "flagship",
    inputPer1M: 1.25,
    outputPer1M: 10.0,
    contextWindow: 400_000,
    caching: {
      supported: true,
      readPricePer1M: 0.125,
      writePricePer1M: null,
      minPrefixTokens: 1024,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "Automatic prefix caching (90% off cached input; min 1,024 tokens).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount; async execution treated without assuming cache locality.",
    },
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarization: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multistep: "frontier",
    },
    benchmarkEvidence: "Top-tier across SWE-bench Verified, LiveBench, and Artificial Analysis reasoning indices.",
    benchmarkUrl: "https://livebench.ai/",
    pricingUrl: "https://openai.com/api/pricing/",
    verifiedDate: VERIFIED,
  },
  {
    id: "gpt-5-mini",
    displayName: "GPT-5 mini",
    developer: "OpenAI",
    provider: "openai",
    tierLabel: "mid",
    inputPer1M: 0.25,
    outputPer1M: 2.0,
    contextWindow: 400_000,
    caching: {
      supported: true,
      readPricePer1M: 0.025,
      writePricePer1M: null,
      minPrefixTokens: 1024,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "Automatic prefix caching (90% off cached input; min 1,024 tokens).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount; modeled conservatively without batch+cache stacking.",
    },
    taskTiers: {
      chat: "strong",
      classification_extraction: "strong",
      summarization: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multistep: "strong",
    },
    benchmarkEvidence: "Balanced intelligence-to-cost mid-tier positioned below GPT-5 on Artificial Analysis and LiveBench.",
    benchmarkUrl: "https://artificialanalysis.ai/",
    pricingUrl: "https://openai.com/api/pricing/",
    verifiedDate: VERIFIED,
  },
  {
    id: "gpt-5-nano",
    displayName: "GPT-5 nano",
    developer: "OpenAI",
    provider: "openai",
    tierLabel: "small",
    inputPer1M: 0.05,
    outputPer1M: 0.4,
    contextWindow: 400_000,
    caching: {
      supported: true,
      readPricePer1M: 0.005,
      writePricePer1M: null,
      minPrefixTokens: 1024,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "Automatic prefix caching (90% off cached input; min 1,024 tokens).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount; modeled conservatively without batch+cache stacking.",
    },
    taskTiers: {
      chat: "economy",
      classification_extraction: "strong",
      summarization: "economy",
      code_generation: "economy",
      rag_qa: "economy",
      agentic_multistep: "economy",
    },
    benchmarkEvidence: "Ultra-low-cost model designed for high-volume extraction, tagging, and lightweight routing.",
    benchmarkUrl: "https://platform.openai.com/docs/models",
    pricingUrl: "https://openai.com/api/pricing/",
    verifiedDate: VERIFIED,
  },
  {
    id: "gpt-4.1",
    displayName: "GPT-4.1",
    developer: "OpenAI",
    provider: "openai",
    tierLabel: "flagship",
    inputPer1M: 2.0,
    outputPer1M: 8.0,
    contextWindow: 1_047_576,
    caching: {
      supported: true,
      readPricePer1M: 0.5,
      writePricePer1M: null,
      minPrefixTokens: 1024,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "75% off cached input tokens ($0.50/1M vs $2.00/1M).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount; modeled conservatively without batch+cache stacking.",
    },
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarization: "frontier",
      code_generation: "strong",
      rag_qa: "frontier",
      agentic_multistep: "strong",
    },
    benchmarkEvidence: "Long-context (1M) flagship predecessor still widely deployed in production RAG and chat.",
    benchmarkUrl: "https://openai.com/index/gpt-4-1/",
    pricingUrl: "https://openai.com/api/pricing/",
    verifiedDate: VERIFIED,
    notes: "Included as a common legacy production baseline.",
  },
  {
    id: "gpt-4o",
    displayName: "GPT-4o",
    developer: "OpenAI",
    provider: "openai",
    tierLabel: "flagship",
    inputPer1M: 2.5,
    outputPer1M: 10.0,
    contextWindow: 128_000,
    caching: {
      supported: true,
      readPricePer1M: 1.25,
      writePricePer1M: null,
      minPrefixTokens: 1024,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "50% off cached input tokens ($1.25/1M vs $2.50/1M).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount; modeled conservatively without batch+cache stacking.",
    },
    taskTiers: {
      chat: "strong",
      classification_extraction: "strong",
      summarization: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multistep: "strong",
    },
    benchmarkEvidence: "Legacy generalist model outclassed on price/performance by GPT-5 and GPT-4.1 families.",
    benchmarkUrl: "https://artificialanalysis.ai/",
    pricingUrl: "https://openai.com/api/pricing/",
    verifiedDate: VERIFIED,
    notes: "Included because many teams launched on GPT-4o and never migrated.",
  },

  // ── Anthropic ─────────────────────────────────────────────────────────────
  {
    id: "claude-opus-5.5",
    displayName: "Claude Opus 5.5",
    developer: "Anthropic",
    provider: "anthropic",
    tierLabel: "flagship",
    inputPer1M: 4.0,
    outputPer1M: 20.0,
    contextWindow: 1_000_000,
    caching: {
      supported: true,
      readPricePer1M: 0.2,
      writePricePer1M: 5.0,
      minPrefixTokens: 1024,
      mode: "explicit_write",
      assumedHitRate: 0.85,
      note: "Explicit prompt caching: 5-min TTL write at $5.00/1M (1.25x), read at $0.20/1M (0.05x).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: true,
      note: "Message Batches API cuts input/output 50%; stacks with caching (best-effort hit rate modeled conservatively).",
    },
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarization: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multistep: "frontier",
    },
    benchmarkEvidence: "Leading frontier model on SWE-bench Verified and LiveBench long-horizon agentic tasks.",
    benchmarkUrl: "https://www.swebench.com/",
    pricingUrl: "https://www.anthropic.com/pricing",
    verifiedDate: VERIFIED,
  },
  {
    id: "claude-sonnet-5.5",
    displayName: "Claude Sonnet 5.5",
    developer: "Anthropic",
    provider: "anthropic",
    tierLabel: "mid",
    inputPer1M: 2.0,
    outputPer1M: 10.0,
    contextWindow: 1_000_000,
    caching: {
      supported: true,
      readPricePer1M: 0.1,
      writePricePer1M: 2.5,
      minPrefixTokens: 1024,
      mode: "explicit_write",
      assumedHitRate: 0.85,
      note: "Explicit prompt caching: 5-min TTL write at $2.50/1M (1.25x), read at $0.10/1M (0.05x).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: true,
      note: "Message Batches API cuts input/output 50%; stacks with caching on best-effort hits.",
    },
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarization: "frontier",
      code_generation: "frontier",
      rag_qa: "strong",
      agentic_multistep: "strong",
    },
    benchmarkEvidence: "Balances frontier-grade coding/knowledge accuracy with half the price of Opus.",
    benchmarkUrl: "https://www.anthropic.com/pricing",
    pricingUrl: "https://www.anthropic.com/pricing",
    verifiedDate: VERIFIED,
  },
  {
    id: "claude-haiku-5.5",
    displayName: "Claude Haiku 5.5",
    developer: "Anthropic",
    provider: "anthropic",
    tierLabel: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.5,
    longContextThreshold: {
      aboveInputTokens: 100_000,
      inputPer1M: 0.5,
      outputPer1M: 2.5,
      cacheReadPer1M: 0.05,
      cacheWritePer1M: 0.625,
    },
    contextWindow: 1_000_000,
    caching: {
      supported: true,
      readPricePer1M: 0.01,
      writePricePer1M: 0.125,
      minPrefixTokens: 1024,
      mode: "explicit_write",
      assumedHitRate: 0.85,
      note: "≤100K: write $0.125/1M, read $0.01/1M. >100K: write $0.625/1M, read $0.05/1M.",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: true,
      note: "Message Batches API cuts input/output 50%; stacks with caching.",
    },
    taskTiers: {
      chat: "strong",
      classification_extraction: "strong",
      summarization: "strong",
      code_generation: "economy",
      rag_qa: "economy",
      agentic_multistep: "economy",
    },
    benchmarkEvidence: "High-speed Anthropic small tier tailored for high-volume extraction, chat triage, and summaries.",
    benchmarkUrl: "https://www.anthropic.com/pricing",
    pricingUrl: "https://www.anthropic.com/pricing",
    verifiedDate: VERIFIED,
    notes: "Higher tier pricing applies automatically when avgInputTokens > 100,000.",
  },

  // ── Google Gemini ─────────────────────────────────────────────────────────
  {
    id: "gemini-3.1-pro-preview",
    displayName: "Gemini 3.1 Pro",
    developer: "Google",
    provider: "google",
    tierLabel: "flagship",
    inputPer1M: 2.0,
    outputPer1M: 12.0,
    contextWindow: 1_000_000,
    caching: {
      supported: true,
      readPricePer1M: 0.2,
      writePricePer1M: null,
      minPrefixTokens: 2048,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "Implicit caching (90% read discount, no storage fee; min 2,048 tokens).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount; modeled without assuming batch+cache stacking.",
    },
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarization: "frontier",
      code_generation: "frontier",
      rag_qa: "frontier",
      agentic_multistep: "frontier",
    },
    benchmarkEvidence: "Google's flagship reasoning and coding tier on LiveBench and Artificial Analysis.",
    benchmarkUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    verifiedDate: VERIFIED,
  },
  {
    id: "gemini-2.5-flash",
    displayName: "Gemini 2.5 Flash",
    developer: "Google",
    provider: "google",
    tierLabel: "mid",
    inputPer1M: 0.3,
    outputPer1M: 2.5,
    contextWindow: 1_000_000,
    caching: {
      supported: true,
      readPricePer1M: 0.03,
      writePricePer1M: null,
      minPrefixTokens: 1024,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "Implicit caching (90% read discount, no storage fee; min 1,024 tokens).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount; modeled conservatively without batch+cache stacking.",
    },
    taskTiers: {
      chat: "strong",
      classification_extraction: "strong",
      summarization: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multistep: "strong",
    },
    benchmarkEvidence: "Strong price-performance hybrid model across summarization, RAG, and general tasks.",
    benchmarkUrl: "https://artificialanalysis.ai/",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    verifiedDate: VERIFIED,
  },
  {
    id: "gemini-2.5-flash-lite",
    displayName: "Gemini 2.5 Flash-Lite",
    developer: "Google",
    provider: "google",
    tierLabel: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.4,
    contextWindow: 1_000_000,
    caching: {
      supported: true,
      readPricePer1M: 0.01,
      writePricePer1M: null,
      minPrefixTokens: 1024,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "Implicit caching (90% read discount, no storage fee; min 1,024 tokens).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount; modeled conservatively without batch+cache stacking.",
    },
    taskTiers: {
      chat: "economy",
      classification_extraction: "strong",
      summarization: "economy",
      code_generation: "economy",
      rag_qa: "economy",
      agentic_multistep: "economy",
    },
    benchmarkEvidence: "Optimized for low-latency classification, extraction, and structured JSON parsing (also powers TokenTrim intake).",
    benchmarkUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    verifiedDate: VERIFIED,
  },

  // ── Mistral AI ────────────────────────────────────────────────────────────
  {
    id: "mistral-large-4",
    displayName: "Mistral Large 4",
    developer: "Mistral AI",
    provider: "mistral",
    tierLabel: "flagship",
    inputPer1M: 0.7,
    outputPer1M: 2.1,
    contextWindow: 256_000,
    caching: {
      supported: true,
      readPricePer1M: 0.07,
      writePricePer1M: null,
      minPrefixTokens: 64,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "10% of input price on 64-token cache blocks; no write fee listed.",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount on La Plateforme.",
    },
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarization: "frontier",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multistep: "strong",
    },
    benchmarkEvidence: "Mistral flagship generalist competitively priced below US frontier APIs.",
    benchmarkUrl: "https://mistral.ai/pricing#api-pricing",
    pricingUrl: "https://mistral.ai/pricing#api-pricing",
    verifiedDate: VERIFIED,
  },
  {
    id: "mistral-small-4",
    displayName: "Mistral Small 4",
    developer: "Mistral AI",
    provider: "mistral",
    tierLabel: "mid",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    contextWindow: 128_000,
    caching: {
      supported: false,
      readPricePer1M: null,
      writePricePer1M: null,
      minPrefixTokens: 0,
      mode: "unsupported",
      assumedHitRate: 0,
      note: "Cached input rate not listed for this tier on official pricing page.",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount on La Plateforme.",
    },
    taskTiers: {
      chat: "strong",
      classification_extraction: "strong",
      summarization: "strong",
      code_generation: "economy",
      rag_qa: "economy",
      agentic_multistep: "economy",
    },
    benchmarkEvidence: "Fast mid-tier European model strong on chat, extraction, and multilingual summaries.",
    benchmarkUrl: "https://docs.mistral.ai/getting-started/models/models_overview/",
    pricingUrl: "https://mistral.ai/pricing#api-pricing",
    verifiedDate: VERIFIED,
  },
  {
    id: "ministral-3-8b",
    displayName: "Ministral 3 8B",
    developer: "Mistral AI",
    provider: "mistral",
    tierLabel: "mid",
    inputPer1M: 0.15,
    outputPer1M: 0.15,
    contextWindow: 128_000,
    caching: {
      supported: false,
      readPricePer1M: null,
      writePricePer1M: null,
      minPrefixTokens: 0,
      mode: "unsupported",
      assumedHitRate: 0,
      note: "Cached input rate not published for Ministral edge models.",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount on La Plateforme.",
    },
    taskTiers: {
      chat: "economy",
      classification_extraction: "economy",
      summarization: "economy",
      code_generation: "economy",
      rag_qa: "economy",
      agentic_multistep: "economy",
    },
    benchmarkEvidence: "Low-cost edge model with symmetric input/output pricing for output-heavy summaries.",
    benchmarkUrl: "https://mistral.ai/pricing#api-pricing",
    pricingUrl: "https://mistral.ai/pricing#api-pricing",
    verifiedDate: VERIFIED,
  },
  {
    id: "ministral-3-3b",
    displayName: "Ministral 3 3B",
    developer: "Mistral AI",
    provider: "mistral",
    tierLabel: "small",
    inputPer1M: 0.1,
    outputPer1M: 0.1,
    contextWindow: 128_000,
    caching: {
      supported: false,
      readPricePer1M: null,
      writePricePer1M: null,
      minPrefixTokens: 0,
      mode: "unsupported",
      assumedHitRate: 0,
      note: "Cached input rate not published for Ministral edge models.",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Batch API discount on La Plateforme.",
    },
    taskTiers: {
      chat: "economy",
      classification_extraction: "economy",
      summarization: "economy",
      code_generation: "economy",
      rag_qa: "economy",
      agentic_multistep: "economy",
    },
    benchmarkEvidence: "Smallest Mistral tier suited for simple routing, tagging, and high-output bulk transforms.",
    benchmarkUrl: "https://mistral.ai/pricing#api-pricing",
    pricingUrl: "https://mistral.ai/pricing#api-pricing",
    verifiedDate: VERIFIED,
  },

  // ── DeepSeek (First-party exposes 2 distinct tiers; Peak UTC rates used) ──
  {
    id: "deepseek-v4-pro",
    displayName: "DeepSeek V4 Pro",
    developer: "DeepSeek",
    provider: "deepseek",
    tierLabel: "flagship",
    inputPer1M: 1.32,
    outputPer1M: 3.96,
    contextWindow: 128_000,
    caching: {
      supported: true,
      readPricePer1M: 0.044,
      writePricePer1M: null,
      minPrefixTokens: 64,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "Disk context caching automatic: peak cache hit $0.044/1M vs miss $1.32/1M (off-peak is 50% lower).",
    },
    batch: {
      supported: false,
      discountRate: 0,
      stacksWithCaching: false,
      note: "No separate Batch API tier documented; off-peak UTC scheduling cuts rates 50%.",
    },
    taskTiers: {
      chat: "frontier",
      classification_extraction: "frontier",
      summarization: "frontier",
      code_generation: "frontier",
      rag_qa: "strong",
      agentic_multistep: "strong",
    },
    benchmarkEvidence: "Open-weight reasoning flagship competitive on SWE-bench Verified at a fraction of US closed pricing.",
    benchmarkUrl: "https://www.swebench.com/",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    verifiedDate: VERIFIED,
    notes: "Modeled conservatively at Peak UTC rates ($1.32/$3.96). Off-peak rates are $0.66/$1.98.",
  },
  {
    id: "deepseek-flash",
    displayName: "DeepSeek V4.1 Flash",
    developer: "DeepSeek",
    provider: "deepseek",
    tierLabel: "small",
    inputPer1M: 0.3,
    outputPer1M: 1.2,
    contextWindow: 128_000,
    caching: {
      supported: true,
      readPricePer1M: 0.006,
      writePricePer1M: null,
      minPrefixTokens: 64,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "Disk context caching automatic: peak cache hit $0.006/1M vs miss $0.30/1M (off-peak is 50% lower).",
    },
    batch: {
      supported: false,
      discountRate: 0,
      stacksWithCaching: false,
      note: "No separate Batch API tier documented; off-peak UTC scheduling cuts rates 50%.",
    },
    taskTiers: {
      chat: "strong",
      classification_extraction: "strong",
      summarization: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multistep: "economy",
    },
    benchmarkEvidence: "High-efficiency model replacing legacy deepseek-chat; strong coding and extraction value.",
    benchmarkUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    verifiedDate: VERIFIED,
    notes: "Modeled conservatively at Peak UTC rates ($0.30/$1.20). Off-peak rates are $0.15/$0.60.",
  },

  // ── Groq (Hosted Open-Weight) ─────────────────────────────────────────────
  {
    id: "llama-3.3-70b-versatile",
    displayName: "Llama 3.3 70B (Groq)",
    developer: "Meta (hosted on Groq)",
    provider: "groq",
    tierLabel: "flagship",
    inputPer1M: 0.59,
    outputPer1M: 0.79,
    contextWindow: 131_072,
    caching: {
      supported: false,
      readPricePer1M: null,
      writePricePer1M: null,
      minPrefixTokens: 0,
      mode: "unsupported",
      assumedHitRate: 0,
      note: "Groq prompt caching is currently documented on GPT-OSS models, not Llama.",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Groq Batch API discount (24h–7d async window).",
    },
    taskTiers: {
      chat: "strong",
      classification_extraction: "strong",
      summarization: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multistep: "economy",
    },
    benchmarkEvidence: "Open-weight 70B production workhorse running ~280 tps on Groq LPUs.",
    benchmarkUrl: "https://console.groq.com/docs/models",
    pricingUrl: "https://groq.com/pricing",
    verifiedDate: VERIFIED,
  },
  {
    id: "openai/gpt-oss-120b",
    displayName: "GPT-OSS 120B (Groq)",
    developer: "OpenAI Open-Weight (Groq)",
    provider: "groq",
    tierLabel: "flagship",
    inputPer1M: 0.15,
    outputPer1M: 0.6,
    contextWindow: 131_072,
    caching: {
      supported: true,
      readPricePer1M: 0.075,
      writePricePer1M: null,
      minPrefixTokens: 1024,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "Automatic volatile-memory prompt caching on Groq (50% off cached input).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Groq Batch API discount.",
    },
    taskTiers: {
      chat: "strong",
      classification_extraction: "strong",
      summarization: "strong",
      code_generation: "strong",
      rag_qa: "strong",
      agentic_multistep: "strong",
    },
    benchmarkEvidence: "Flagship open-weight reasoning model on Groq (~500 tps) supporting prompt caching.",
    benchmarkUrl: "https://console.groq.com/docs/models",
    pricingUrl: "https://console.groq.com/docs/models",
    verifiedDate: VERIFIED,
  },
  {
    id: "openai/gpt-oss-20b",
    displayName: "GPT-OSS 20B (Groq)",
    developer: "OpenAI Open-Weight (Groq)",
    provider: "groq",
    tierLabel: "mid",
    inputPer1M: 0.075,
    outputPer1M: 0.3,
    contextWindow: 131_072,
    caching: {
      supported: true,
      readPricePer1M: 0.0375,
      writePricePer1M: null,
      minPrefixTokens: 1024,
      mode: "implicit",
      assumedHitRate: 0.85,
      note: "Automatic volatile-memory prompt caching on Groq (50% off cached input).",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Groq Batch API discount.",
    },
    taskTiers: {
      chat: "economy",
      classification_extraction: "strong",
      summarization: "economy",
      code_generation: "economy",
      rag_qa: "economy",
      agentic_multistep: "economy",
    },
    benchmarkEvidence: "Ultra-fast (~1,000 tps) open-weight 20B model ideal for routing, extraction, and classification.",
    benchmarkUrl: "https://console.groq.com/docs/models",
    pricingUrl: "https://console.groq.com/docs/models",
    verifiedDate: VERIFIED,
  },
  {
    id: "llama-3.1-8b-instant",
    displayName: "Llama 3.1 8B (Groq)",
    developer: "Meta (hosted on Groq)",
    provider: "groq",
    tierLabel: "small",
    inputPer1M: 0.05,
    outputPer1M: 0.08,
    contextWindow: 131_072,
    caching: {
      supported: false,
      readPricePer1M: null,
      writePricePer1M: null,
      minPrefixTokens: 0,
      mode: "unsupported",
      assumedHitRate: 0,
      note: "Groq prompt caching is currently documented on GPT-OSS models, not Llama.",
    },
    batch: {
      supported: true,
      discountRate: 0.5,
      stacksWithCaching: false,
      note: "50% Groq Batch API discount.",
    },
    taskTiers: {
      chat: "economy",
      classification_extraction: "economy",
      summarization: "economy",
      code_generation: "economy",
      rag_qa: "economy",
      agentic_multistep: "economy",
    },
    benchmarkEvidence: "Lowest-cost general open-weight tier (~560 tps) for simple triage, labeling, and formatting.",
    benchmarkUrl: "https://console.groq.com/docs/models",
    pricingUrl: "https://groq.com/pricing",
    verifiedDate: VERIFIED,
  },
];

export const MODEL_MAP: ReadonlyMap<string, ModelSpec> = new Map(
  MODELS.map((m) => [m.id, m]),
);

export function getModelById(id: string): ModelSpec | undefined {
  return MODEL_MAP.get(id);
}

export function getModelsByProvider(provider: ProviderId): ModelSpec[] {
  return MODELS.filter((m) => m.provider === provider);
}

/** Resolves effective per-1M rates considering long-context thresholds (e.g., Haiku 5.5 >100K). */
export function getEffectiveRates(model: ModelSpec, avgInputTokens: number) {
  const threshold = model.longContextThreshold;
  if (threshold && avgInputTokens > threshold.aboveInputTokens) {
    return {
      inputPer1M: threshold.inputPer1M,
      outputPer1M: threshold.outputPer1M,
      cacheReadPer1M: threshold.cacheReadPer1M,
      cacheWritePer1M: threshold.cacheWritePer1M,
      longContextApplied: true,
    };
  }
  return {
    inputPer1M: model.inputPer1M,
    outputPer1M: model.outputPer1M,
    cacheReadPer1M: model.caching.readPricePer1M,
    cacheWritePer1M: model.caching.writePricePer1M,
    longContextApplied: false,
  };
}
