"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AuditReportResult } from "@/lib/engine/optimizer";
import { formatExactCurrency } from "@/lib/utils";

interface WaterfallDatum {
  name: string;
  offset: number;
  amount: number;
  actualDelta: number;
  kind: "baseline" | "saving" | "commit" | "final";
  runningTotal: number;
}

export function SavingsWaterfall({ report }: { report: AuditReportResult }) {
  const data: WaterfallDatum[] = [];
  let running = report.baselineMonthlyCost;

  data.push({
    name: "Current",
    offset: 0,
    amount: report.baselineMonthlyCost,
    actualDelta: report.baselineMonthlyCost,
    kind: "baseline",
    runningTotal: running,
  });

  const stages: Array<{ label: string; value: number; kind: "saving" | "commit" }> = [
    { label: "Model swap", value: report.levers.modelReplacement, kind: "saving" },
    { label: "Routing", value: report.levers.intelligentRouting, kind: "saving" },
    { label: "Caching", value: report.levers.promptCaching, kind: "saving" },
    { label: "Batch API", value: report.levers.batchProcessing, kind: "saving" },
    { label: "Committed*", value: report.levers.committedCapacity, kind: "commit" },
  ];

  for (const s of stages) {
    if (s.value < 0.01) continue;
    const next = Math.max(0, running - s.value);
    data.push({
      name: s.label,
      offset: next,
      amount: s.value,
      actualDelta: -s.value,
      kind: s.kind,
      runningTotal: next,
    });
    running = next;
  }

  data.push({
    name: "Optimized",
    offset: 0,
    amount: report.optimizedMonthlyCost,
    actualDelta: report.optimizedMonthlyCost,
    kind: "final",
    runningTotal: report.optimizedMonthlyCost,
  });

  const getColor = (kind: WaterfallDatum["kind"]) => {
    switch (kind) {
      case "baseline":
        return "#6F7F74";
      case "saving":
        return "#2A6B30";
      case "commit":
        return "#547663";
      case "final":
        return "#19251C";
    }
  };

  return (
    <div className="h-[290px] w-full" role="img" aria-label="Monthly spend waterfall chart reconciling baseline spend, each optimization lever, and optimized monthly spend.">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 12, right: 12, left: 4, bottom: 8 }}
          barCategoryGap="24%"
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E4E9DD" />
          <XAxis
            dataKey="name"
            axisLine={{ stroke: "#DCE2D5" }}
            tickLine={false}
            tick={{ fill: "#3D5245", fontSize: 12, fontWeight: 500 }}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={64}
            tick={{ fill: "#547663", fontSize: 11 }}
            tickFormatter={(v: number) =>
              v >= 1000 ? `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `$${Math.round(v)}`
            }
          />
          <Tooltip
            cursor={{ fill: "#EFF2E9", opacity: 0.6 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const datum = payload[payload.length - 1]?.payload as WaterfallDatum | undefined;
              if (!datum) return null;
              return (
                <div className="rounded-md border border-[#DCE2D5] bg-[#FFFFFF] px-3 py-2 text-xs shadow-md">
                  <p className="font-semibold text-[#19251C]">{datum.name}</p>
                  {datum.kind === "baseline" || datum.kind === "final" ? (
                    <p className="mt-0.5 text-[#3D5245] tabular-nums">
                      Monthly total: <strong className="text-[#19251C]">{formatExactCurrency(datum.amount)}</strong>
                    </p>
                  ) : (
                    <>
                      <p className="mt-0.5 font-semibold text-[#1E5622] tabular-nums">
                        −{formatExactCurrency(datum.amount)} / mo
                      </p>
                      <p className="text-[#547663] tabular-nums">
                        Remaining: {formatExactCurrency(datum.runningTotal)} / mo
                      </p>
                    </>
                  )}
                </div>
              );
            }}
          />
          <Bar dataKey="offset" stackId="a" fill="transparent" isAnimationActive={false} />
          <Bar dataKey="amount" stackId="a" radius={[4, 4, 0, 0]} isAnimationActive={false}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={getColor(entry.kind)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
