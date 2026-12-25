import { z } from "zod";

export const PROVIDER_IDS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "groq",
] as const;

export type ProviderId = (typeof PROVIDER_IDS)[number];

export const TASK_TYPES = [
  "chat",
  "classification_extraction",
  "summarization",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
] as const;

export type TaskType = (typeof TASK_TYPES)[number];

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  chat: "Chat / support",
  classification_extraction: "Classification / extraction",
  summarization: "Summarization",
  code_generation: "Code generation",
  rag_qa: "RAG / Q&A",
  agentic_multistep: "Agentic / multi-step",
};

export const QUALITY_REQUIREMENTS = [
  "must_stay_frontier",
  "good_enough_is_fine",
  "cheapest_that_works",
] as const;

export type QualityRequirement = (typeof QUALITY_REQUIREMENTS)[number];

export const QUALITY_REQUIREMENT_LABELS: Record<QualityRequirement, string> = {
  must_stay_frontier: "Must stay frontier",
  good_enough_is_fine: "Good enough is fine",
  cheapest_that_works: "Cheapest that works",
};

export const QUALITY_TIERS = ["economy", "strong", "frontier"] as const;
export type QualityTier = (typeof QUALITY_TIERS)[number];

export const QUALITY_TIER_RANK: Record<QualityTier, number> = {
  economy: 1,
  strong: 2,
  frontier: 3,
};

export const REQUIRED_MIN_TIER: Record<QualityRequirement, QualityTier> = {
  must_stay_frontier: "frontier",
  good_enough_is_fine: "strong",
  cheapest_that_works: "economy",
};

export const SPEND_BANDS = [
  "under_1k",
  "1k_to_5k",
  "5k_to_25k",
  "25k_to_100k",
  "over_100k",
] as const;

export type SpendBand = (typeof SPEND_BANDS)[number];

export const SPEND_BAND_LABELS: Record<SpendBand, string> = {
  under_1k: "Under $1,000 / mo",
  "1k_to_5k": "$1,000 – $5,000 / mo",
  "5k_to_25k": "$5,000 – $25,000 / mo",
  "25k_to_100k": "$25,000 – $100,000 / mo",
  over_100k: "Over $100,000 / mo",
};

export const FIELD_SOURCES = ["explicit", "inferred", "unknown"] as const;
export type FieldSource = (typeof FIELD_SOURCES)[number];

export const workloadLineSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1, "Workload name is required").max(80),
  provider: z.enum(PROVIDER_IDS),
  modelId: z.string().min(1, "Model is required").max(80),
  monthlyRequests: z
    .number()
    .finite()
    .int("Requests must be a whole number")
    .min(0, "Cannot be negative")
    .max(1_000_000_000, "Maximum 1B requests/month"),
  avgInputTokens: z
    .number()
    .finite()
    .int("Input tokens must be a whole number")
    .min(0, "Cannot be negative")
    .max(2_000_000, "Maximum 2M input tokens"),
  avgOutputTokens: z
    .number()
    .finite()
    .int("Output tokens must be a whole number")
    .min(0, "Cannot be negative")
    .max(200_000, "Maximum 200K output tokens"),
  taskType: z.enum(TASK_TYPES),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS),
  repeatedPrefixPct: z
    .number()
    .finite()
    .min(0, "Must be 0–95%")
    .max(95, "Must be 0–95%"),
  batchEligiblePct: z
    .number()
    .finite()
    .min(0, "Must be 0–100%")
    .max(100, "Must be 0–100%"),
});

export type WorkloadLine = z.infer<typeof workloadLineSchema>;

export const optimizationOptionsSchema = z.object({
  modelReplacement: z.boolean().default(true),
  intelligentRouting: z.boolean().default(true),
  promptCaching: z.boolean().default(true),
  batchProcessing: z.boolean().default(true),
  committedCapacity: z.boolean().default(true),
});

export type OptimizationOptions = z.infer<typeof optimizationOptionsSchema>;

export const DEFAULT_OPTIMIZATION_OPTIONS: OptimizationOptions = {
  modelReplacement: true,
  intelligentRouting: true,
  promptCaching: true,
  batchProcessing: true,
  committedCapacity: true,
};

export const workloadSubmissionSchema = z.object({
  workloads: z.array(workloadLineSchema).min(1).max(20),
  options: optimizationOptionsSchema.default(DEFAULT_OPTIMIZATION_OPTIONS),
});

export type WorkloadSubmission = z.infer<typeof workloadSubmissionSchema>;

// AI Intake structured output schema — strictly distinguishes explicit/inferred/unknown
export const intakeFieldSourcesSchema = z.object({
  provider: z.enum(FIELD_SOURCES),
  modelId: z.enum(FIELD_SOURCES),
  monthlyRequests: z.enum(FIELD_SOURCES),
  avgInputTokens: z.enum(FIELD_SOURCES),
  avgOutputTokens: z.enum(FIELD_SOURCES),
  taskType: z.enum(FIELD_SOURCES),
  qualityRequirement: z.enum(FIELD_SOURCES),
  repeatedPrefixPct: z.enum(FIELD_SOURCES),
  batchEligiblePct: z.enum(FIELD_SOURCES),
});

export const intakeWorkloadDraftSchema = z.object({
  name: z.string().trim().min(1).max(80),
  provider: z.enum(PROVIDER_IDS).nullable(),
  modelId: z.string().max(80).nullable(),
  monthlyRequests: z.number().finite().int().min(0).max(1_000_000_000).nullable(),
  avgInputTokens: z.number().finite().int().min(0).max(2_000_000).nullable(),
  avgOutputTokens: z.number().finite().int().min(0).max(200_000).nullable(),
  taskType: z.enum(TASK_TYPES).nullable(),
  qualityRequirement: z.enum(QUALITY_REQUIREMENTS).nullable(),
  repeatedPrefixPct: z.number().finite().min(0).max(95).nullable(),
  batchEligiblePct: z.number().finite().min(0).max(100).nullable(),
  fieldSources: intakeFieldSourcesSchema,
  notes: z.string().max(300).nullable().optional(),
});

export type IntakeWorkloadDraft = z.infer<typeof intakeWorkloadDraftSchema>;

export const intakeResponseSchema = z.object({
  workloads: z.array(intakeWorkloadDraftSchema).min(1).max(10),
  warnings: z
    .array(z.string().max(240))
    .max(10)
    .nullable()
    .optional()
    .transform((v) => v ?? []),
});

export type IntakeResponse = z.infer<typeof intakeResponseSchema>;

export const intakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "Please describe your workload in at least 10 characters.")
    .max(2000, "Description must be 2,000 characters or fewer."),
});

export const leadRequestSchema = z.object({
  reportSlug: z
    .string()
    .trim()
    .min(6)
    .max(64)
    .regex(/^[a-zA-Z0-9_-]+$/),
  email: z.string().trim().email("Please enter a valid email address.").max(160),
  companyName: z.string().trim().max(120).optional().or(z.literal("")),
  role: z.string().trim().max(100).optional().or(z.literal("")),
  spendBand: z.enum(SPEND_BANDS).optional(),
  leadType: z.enum(["consultation_interest", "report_email", "price_drop_alert"]),
});

export type LeadRequest = z.infer<typeof leadRequestSchema>;

export const createReportRequestSchema = z.object({
  workloads: z.array(workloadLineSchema).min(1).max(20),
  options: optimizationOptionsSchema.optional(),
});
