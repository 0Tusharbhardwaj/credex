"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Copy,
  Plus,
  Sparkles,
  Trash2,
  RotateCcw,
} from "lucide-react";
import {
  MODELS,
  PROVIDERS,
  getModelById,
  getModelsByProvider,
} from "@/lib/models/registry";
import {
  DEFAULT_OPTIMIZATION_OPTIONS,
  PROVIDER_IDS,
  QUALITY_REQUIREMENTS,
  QUALITY_REQUIREMENT_LABELS,
  TASK_TYPES,
  TASK_TYPE_LABELS,
  workloadSubmissionSchema,
  type FieldSource,
  type IntakeWorkloadDraft,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type WorkloadLine,
} from "@/lib/schemas/workload";
import { SAMPLE_WORKLOADS, createEmptyWorkload } from "@/lib/engine/sample";
import { calculateBaselineMonthlyCost } from "@/lib/engine/baseline";
import { formatExactCurrency } from "@/lib/utils";
import { Tooltip } from "@/components/ui/Tooltip";
import { ReportView } from "@/components/report/ReportView";

const STORAGE_KEY = "tokentrim_draft_v1";

type SourceMap = Partial<Record<string, Partial<Record<string, FieldSource>>>>;

function SourceBadge({ source }: { source?: FieldSource }) {
  if (!source || source === "explicit") return null;
  if (source === "inferred") {
    return (
      <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
        Inferred
      </span>
    );
  }
  return (
    <span className="ml-1.5 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-800">
      Needs input
    </span>
  );
}

export function WorkloadBuilder({
  loadSampleOnMount = false,
  consultationUrl,
}: {
  loadSampleOnMount?: boolean;
  consultationUrl?: string | null;
}) {
  const [hydrated, setHydrated] = useState(false);
  const [mode, setMode] = useState<"builder" | "results">("builder");
  const [workloads, setWorkloads] = useState<WorkloadLine[]>([
    createEmptyWorkload("w-1"),
  ]);
  const [fieldSources, setFieldSources] = useState<SourceMap>({});
  const [description, setDescription] = useState("");
  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeError, setIntakeError] = useState<string | null>(null);
  const [intakeWarnings, setIntakeWarnings] = useState<string[]>([]);
  const [intakeSuccess, setIntakeSuccess] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Restore unsaved form state from localStorage across page reloads
  useEffect(() => {
    try {
      if (loadSampleOnMount) {
        setWorkloads(SAMPLE_WORKLOADS);
        setFieldSources({});
        setHydrated(true);
        return;
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          workloads?: WorkloadLine[];
          description?: string;
          fieldSources?: SourceMap;
        };
        if (Array.isArray(parsed.workloads) && parsed.workloads.length > 0) {
          setWorkloads(parsed.workloads);
        }
        if (typeof parsed.description === "string") {
          setDescription(parsed.description);
        }
        if (parsed.fieldSources) {
          setFieldSources(parsed.fieldSources);
        }
      }
    } catch {
      // Ignore corrupt localStorage entries
    } finally {
      setHydrated(true);
    }
  }, [loadSampleOnMount]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ workloads, description, fieldSources }),
      );
    } catch {
      // Ignore quota errors
    }
  }, [hydrated, workloads, description, fieldSources]);

  function updateLine(id: string, patch: Partial<WorkloadLine>) {
    setValidationError(null);
    setWorkloads((prev) =>
      prev.map((w) => {
        if (w.id !== id) return w;
        const next = { ...w, ...patch };
        if (patch.provider && patch.provider !== w.provider) {
          const modelsForProvider = getModelsByProvider(patch.provider);
          next.modelId = modelsForProvider[0]?.id ?? w.modelId;
        }
        return next;
      }),
    );
    // Once a user edits a field directly, mark it explicit
    const keys = Object.keys(patch);
    if (keys.length > 0) {
      setFieldSources((prev) => {
        const current = { ...(prev[id] ?? {}) };
        for (const k of keys) current[k] = "explicit";
        return { ...prev, [id]: current };
      });
    }
  }

  function addLine() {
    const newId = `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setWorkloads((prev) => [...prev, createEmptyWorkload(newId)]);
  }

  function duplicateLine(line: WorkloadLine) {
    const newId = `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setWorkloads((prev) => [
      ...prev,
      { ...line, id: newId, name: `${line.name} (copy)` },
    ]);
  }

  function removeLine(id: string) {
    if (workloads.length <= 1) return;
    setWorkloads((prev) => prev.filter((w) => w.id !== id));
  }

  function loadSample() {
    setWorkloads(SAMPLE_WORKLOADS);
    setFieldSources({});
    setIntakeWarnings([]);
    setIntakeError(null);
    setIntakeSuccess(false);
    setValidationError(null);
  }

  function resetDraft() {
    setWorkloads([createEmptyWorkload(`w-${Date.now()}`)]);
    setFieldSources({});
    setDescription("");
    setIntakeWarnings([]);
    setIntakeError(null);
    setIntakeSuccess(false);
    setValidationError(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  async function handleAiIntake(e: React.FormEvent) {
    e.preventDefault();
    setIntakeError(null);
    setIntakeWarnings([]);
    setIntakeSuccess(false);

    if (description.trim().length < 10) {
      setIntakeError("Describe your workload in at least a short sentence (10+ characters).");
      return;
    }

    setIntakeLoading(true);
    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: description.trim() }),
      });

      const payload = (await res.json()) as {
        workloads?: IntakeWorkloadDraft[];
        warnings?: string[];
        error?: string;
      };

      if (!res.ok || !payload.workloads) {
        setIntakeError(
          payload.error ||
            "AI intake could not parse that description. Please use the manual form below.",
        );
        return;
      }

      const nextSources: SourceMap = {};
      const nextWorkloads: WorkloadLine[] = payload.workloads.map((draft, idx) => {
        const id = `ai-${Date.now()}-${idx}`;
        const fallbackModel = draft.modelId
          ? getModelById(draft.modelId)
          : undefined;
        const resolvedProvider: ProviderId =
          fallbackModel?.provider ?? draft.provider ?? "openai";
        const resolvedModelId =
          fallbackModel?.id ?? getModelsByProvider(resolvedProvider)[0]?.id ?? "gpt-4o";

        nextSources[id] = {
          ...draft.fieldSources,
          provider: draft.provider ? draft.fieldSources.provider : "unknown",
          modelId: draft.modelId ? draft.fieldSources.modelId : "unknown",
        };

        return {
          id,
          name: draft.name || `Workload ${idx + 1}`,
          provider: resolvedProvider,
          modelId: resolvedModelId,
          monthlyRequests: draft.monthlyRequests ?? 0,
          avgInputTokens: draft.avgInputTokens ?? 1000,
          avgOutputTokens: draft.avgOutputTokens ?? 250,
          taskType: (draft.taskType ?? "chat") as TaskType,
          qualityRequirement: (draft.qualityRequirement ??
            "good_enough_is_fine") as QualityRequirement,
          repeatedPrefixPct: draft.repeatedPrefixPct ?? 0,
          batchEligiblePct: draft.batchEligiblePct ?? 0,
        };
      });

      setWorkloads(nextWorkloads);
      setFieldSources(nextSources);
      setIntakeWarnings(payload.warnings ?? []);
      setIntakeSuccess(true);
    } catch {
      setIntakeError(
        "AI intake is unreachable right now. Enter or edit your workloads manually below.",
      );
    } finally {
      setIntakeLoading(false);
    }
  }

  function handleCalculate() {
    setValidationError(null);
    const parsed = workloadSubmissionSchema.safeParse({
      workloads,
      options: DEFAULT_OPTIMIZATION_OPTIONS,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setValidationError(issue ? `${issue.message}` : "Please check your workload values.");
      return;
    }
    setMode("results");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (mode === "results") {
    return (
      <ReportView
        workloads={workloads}
        initialOptions={DEFAULT_OPTIMIZATION_OPTIONS}
        onEditWorkload={() => {
          setMode("builder");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        consultationUrl={consultationUrl}
      />
    );
  }

  const runningMonthlyBaseline = workloads.reduce((sum, w) => {
    const model = getModelById(w.modelId);
    if (!model) return sum;
    return (
      sum +
      calculateBaselineMonthlyCost(
        model,
        w.monthlyRequests || 0,
        w.avgInputTokens || 0,
        w.avgOutputTokens || 0,
      )
    );
  }, 0);

  return (
    <div className="space-y-8">
      {/* Option 1: Plain-English AI Intake */}
      <section className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[#547663]">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Option 1 · Plain-English intake (AI)
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-[#19251C]">
              Describe your workload in your own words
            </h2>
            <p className="mt-0.5 text-xs text-[#4F6155]">
              AI only extracts structured fields into the form below. Every cost and recommendation is calculated by deterministic code.
            </p>
          </div>
          <span className="rounded border border-[#DCE2D5] bg-[#F7F8F3] px-2 py-0.5 text-[11px] font-medium text-[#547663]">
            Review before calculating
          </span>
        </div>

        <form onSubmit={handleAiIntake} className="mt-4 space-y-3">
          <label htmlFor="ai-intake-text" className="sr-only">
            Describe your LLM workload
          </label>
          <textarea
            id="ai-intake-text"
            rows={3}
            maxLength={2000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder='Example: "We process 40,000 support chats a month using a GPT-4-class model with a long system prompt, and classify 200,000 tickets every night."'
            className="w-full rounded-md border border-[#C2CCBA] bg-[#F7F8F3]/50 px-3.5 py-2.5 text-sm text-[#19251C] placeholder:text-[#7A8C80] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#19251C]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-[#547663] tabular-nums">
              {description.length} / 2,000 chars · Draft auto-saved locally
            </span>
            <button
              type="submit"
              disabled={intakeLoading}
              className="inline-flex items-center gap-2 rounded-md bg-[#19251C] px-4 py-2 text-sm font-semibold text-[#C9F875] transition-colors hover:bg-[#27382B] disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              {intakeLoading ? "Extracting fields..." : "Extract into form"}
            </button>
          </div>
        </form>

        {intakeError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{intakeError}</span>
          </div>
        )}

        {intakeSuccess && (
          <div
            role="status"
            className="mt-3 rounded-md border border-[#C9F875] bg-[#F0F7E2] px-3 py-2 text-xs text-[#1E5622]"
          >
            Extracted {workloads.length} workload line{workloads.length > 1 ? "s" : ""} below. Review any{" "}
            <strong className="text-amber-800">Inferred</strong> or{" "}
            <strong className="text-red-800">Needs input</strong> badges before calculating.
          </div>
        )}

        {intakeWarnings.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-amber-800">
            {intakeWarnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        )}
      </section>

      {/* Option 2: Manual Workload Editor */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#547663]">
              Option 2 · Manual workload editor
            </p>
            <h2 className="text-lg font-bold tracking-tight text-[#19251C]">
              Your LLM workloads ({workloads.length})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadSample}
              className="rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#19251C] transition-colors hover:bg-[#EFF2E9]"
            >
              Load sample workload
            </button>
            <button
              type="button"
              onClick={resetDraft}
              className="inline-flex items-center gap-1 rounded-md border border-[#DCE2D5] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#547663] transition-colors hover:text-[#19251C]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {workloads.map((line, index) => {
            const modelsForProvider = getModelsByProvider(line.provider);
            const selectedModel = getModelById(line.modelId);
            const lineBaseline = selectedModel
              ? calculateBaselineMonthlyCost(
                  selectedModel,
                  line.monthlyRequests || 0,
                  line.avgInputTokens || 0,
                  line.avgOutputTokens || 0,
                )
              : 0;
            const src = fieldSources[line.id] ?? {};

            return (
              <div
                key={line.id}
                className="rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7ECE1] pb-3">
                  <div className="flex flex-1 items-center gap-2 min-w-[220px]">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-[#EFF2E9] text-xs font-bold text-[#3D5245] tabular-nums">
                      {index + 1}
                    </span>
                    <label htmlFor={`name-${line.id}`} className="sr-only">
                      Workload name
                    </label>
                    <input
                      id={`name-${line.id}`}
                      type="text"
                      maxLength={80}
                      value={line.name}
                      onChange={(e) => updateLine(line.id, { name: e.target.value })}
                      placeholder="Workload name (no emails/PII)"
                      className="w-full max-w-sm rounded-md border border-transparent bg-transparent px-2 py-1 text-sm font-bold text-[#19251C] hover:border-[#DCE2D5] focus:border-[#19251C] focus:bg-[#FFFFFF] focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-[#547663] tabular-nums">
                      Est. {formatExactCurrency(lineBaseline)}/mo
                    </span>
                    <button
                      type="button"
                      onClick={() => duplicateLine(line)}
                      title="Duplicate workload"
                      aria-label={`Duplicate ${line.name}`}
                      className="rounded p-1.5 text-[#547663] transition-colors hover:bg-[#EFF2E9] hover:text-[#19251C]"
                    >
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLine(line.id)}
                      disabled={workloads.length <= 1}
                      title="Delete workload"
                      aria-label={`Delete ${line.name}`}
                      className="rounded p-1.5 text-[#547663] transition-colors hover:bg-[#FEF2F2] hover:text-[#9B1C1C] disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label
                      htmlFor={`provider-${line.id}`}
                      className="flex items-center text-xs font-semibold text-[#3D5245]"
                    >
                      Provider
                      <SourceBadge source={src.provider} />
                    </label>
                    <select
                      id={`provider-${line.id}`}
                      value={line.provider}
                      onChange={(e) =>
                        updateLine(line.id, { provider: e.target.value as ProviderId })
                      }
                      className="mt-1 w-full rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-2.5 py-2 text-sm text-[#19251C] focus:ring-2 focus:ring-[#19251C]"
                    >
                      {PROVIDER_IDS.map((pid) => (
                        <option key={pid} value={pid}>
                          {PROVIDERS[pid].name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`model-${line.id}`}
                      className="flex items-center text-xs font-semibold text-[#3D5245]"
                    >
                      Current model
                      <SourceBadge source={src.modelId} />
                    </label>
                    <select
                      id={`model-${line.id}`}
                      value={line.modelId}
                      onChange={(e) => updateLine(line.id, { modelId: e.target.value })}
                      className="mt-1 w-full rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-2.5 py-2 text-sm text-[#19251C] focus:ring-2 focus:ring-[#19251C]"
                    >
                      {modelsForProvider.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.displayName} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`task-${line.id}`}
                      className="flex items-center text-xs font-semibold text-[#3D5245]"
                    >
                      Task type
                      <SourceBadge source={src.taskType} />
                    </label>
                    <select
                      id={`task-${line.id}`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateLine(line.id, { taskType: e.target.value as TaskType })
                      }
                      className="mt-1 w-full rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-2.5 py-2 text-sm text-[#19251C] focus:ring-2 focus:ring-[#19251C]"
                    >
                      {TASK_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {TASK_TYPE_LABELS[t]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`quality-${line.id}`}
                      className="flex items-center text-xs font-semibold text-[#3D5245]"
                    >
                      Quality requirement
                      <Tooltip text="Sets the minimum task-specific quality tier allowed when recommending replacement models." />
                      <SourceBadge source={src.qualityRequirement} />
                    </label>
                    <select
                      id={`quality-${line.id}`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLine(line.id, {
                          qualityRequirement: e.target.value as QualityRequirement,
                        })
                      }
                      className="mt-1 w-full rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-2.5 py-2 text-sm text-[#19251C] focus:ring-2 focus:ring-[#19251C]"
                    >
                      {QUALITY_REQUIREMENTS.map((q) => (
                        <option key={q} value={q}>
                          {QUALITY_REQUIREMENT_LABELS[q]}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`requests-${line.id}`}
                      className="flex items-center text-xs font-semibold text-[#3D5245]"
                    >
                      Requests / month
                      <SourceBadge source={src.monthlyRequests} />
                    </label>
                    <input
                      id={`requests-${line.id}`}
                      type="number"
                      min={0}
                      max={1_000_000_000}
                      step={1000}
                      value={line.monthlyRequests}
                      onChange={(e) =>
                        updateLine(line.id, {
                          monthlyRequests: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-2.5 py-2 text-sm text-[#19251C] tabular-nums focus:ring-2 focus:ring-[#19251C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`input-${line.id}`}
                      className="flex items-center text-xs font-semibold text-[#3D5245]"
                    >
                      Avg input tokens
                      <Tooltip text="Roughly 1 token ≈ ¾ of an English word. Include system prompt + retrieved context + user message." />
                      <SourceBadge source={src.avgInputTokens} />
                    </label>
                    <input
                      id={`input-${line.id}`}
                      type="number"
                      min={0}
                      max={2_000_000}
                      step={50}
                      value={line.avgInputTokens}
                      onChange={(e) =>
                        updateLine(line.id, {
                          avgInputTokens: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-2.5 py-2 text-sm text-[#19251C] tabular-nums focus:ring-2 focus:ring-[#19251C]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`output-${line.id}`}
                      className="flex items-center text-xs font-semibold text-[#3D5245]"
                    >
                      Avg output tokens
                      <Tooltip text="Average completion length returned by the model (including reasoning tokens if applicable)." />
                      <SourceBadge source={src.avgOutputTokens} />
                    </label>
                    <input
                      id={`output-${line.id}`}
                      type="number"
                      min={0}
                      max={200_000}
                      step={25}
                      value={line.avgOutputTokens}
                      onChange={(e) =>
                        updateLine(line.id, {
                          avgOutputTokens: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                        })
                      }
                      className="mt-1 w-full rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-2.5 py-2 text-sm text-[#19251C] tabular-nums focus:ring-2 focus:ring-[#19251C]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor={`prefix-${line.id}`}
                        className="flex items-center text-xs font-semibold text-[#3D5245]"
                      >
                        Prefix %
                        <Tooltip text="Share of input tokens repeated across calls (system prompt, few-shot examples, tool defs) eligible for prompt caching." />
                        <SourceBadge source={src.repeatedPrefixPct} />
                      </label>
                      <input
                        id={`prefix-${line.id}`}
                        type="number"
                        min={0}
                        max={95}
                        value={line.repeatedPrefixPct}
                        onChange={(e) =>
                          updateLine(line.id, {
                            repeatedPrefixPct: Math.min(95, Math.max(0, Number(e.target.value) || 0)),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-2 py-2 text-sm text-[#19251C] tabular-nums focus:ring-2 focus:ring-[#19251C]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`batch-${line.id}`}
                        className="flex items-center text-xs font-semibold text-[#3D5245]"
                      >
                        Batch %
                        <Tooltip text="Share of requests that can wait up to 24 hours (nightly jobs, backfills, tagging) for async Batch API pricing." />
                        <SourceBadge source={src.batchEligiblePct} />
                      </label>
                      <input
                        id={`batch-${line.id}`}
                        type="number"
                        min={0}
                        max={100}
                        value={line.batchEligiblePct}
                        onChange={(e) =>
                          updateLine(line.id, {
                            batchEligiblePct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          })
                        }
                        className="mt-1 w-full rounded-md border border-[#C2CCBA] bg-[#FFFFFF] px-2 py-2 text-sm text-[#19251C] tabular-nums focus:ring-2 focus:ring-[#19251C]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#DCE2D5] bg-[#FFFFFF] p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#C2CCBA] bg-[#F7F8F3] px-3.5 py-2 text-sm font-semibold text-[#19251C] transition-colors hover:bg-[#EFF2E9]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add workload line
            </button>
            <div className="text-xs text-[#547663] tabular-nums">
              Current baseline across {MODELS.length} supported models:{" "}
              <strong className="text-sm text-[#19251C]">
                {formatExactCurrency(runningMonthlyBaseline)}/mo
              </strong>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCalculate}
            className="inline-flex items-center gap-2 rounded-md bg-[#19251C] px-5 py-2.5 text-sm font-semibold text-[#C9F875] transition-colors hover:bg-[#27382B]"
          >
            Calculate savings
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {validationError && (
          <div
            role="alert"
            className="rounded-md border border-[#9B1C1C]/30 bg-[#FEF2F2] px-4 py-2.5 text-xs text-[#9B1C1C]"
          >
            {validationError}
          </div>
        )}
      </section>
    </div>
  );
}
