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
import type { AggregateOptimizationReport } from "@/lib/engine";
import { formatUsdPrecise } from "@/components/tokentrim/types";

interface LeverSavingsChartProps {
  report: AggregateOptimizationReport;
}

interface ChartDatum {
  name: string;
  amount: number;
  fill: string;
  kind: string;
}

export function LeverSavingsChart({ report }: LeverSavingsChartProps) {
  const data: ChartDatum[] = [
    {
      name: "Downgrade",
      amount: report.levers.modelDowngradeUsd,
      fill: "#0b6b4f",
      kind: "Direct API lever",
    },
    {
      name: "Caching",
      amount: report.levers.promptCachingUsd,
      fill: "#0f766e",
      kind: "Direct API lever (on recommended model)",
    },
    {
      name: "Batch / Off-Peak",
      amount: report.levers.batchProcessingUsd,
      fill: "#c26d18",
      kind: "Direct API lever",
    },
    {
      name: "Routing (Alt)",
      amount: report.routingAlternativeMonthlySavingsUsd,
      fill: "#57534e",
      kind: "Mutually exclusive alternative (not stacked)",
    },
    {
      name: "Meterline 20%",
      amount: report.meterlineAdditionalMonthlySavingsUsd,
      fill: "#15803d",
      kind: "Estimated committed-capacity layer",
    },
  ];

  return (
    <div className="h-72 w-full" role="img" aria-label="Monthly savings breakdown by optimization lever">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 12, right: 16, left: 4, bottom: 8 }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3dfd7" />
          <XAxis
            dataKey="name"
            tick={{ fill: "#3f4441", fontSize: 11 }}
            axisLine={{ stroke: "#d8d3c9" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#525754", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v: number) => `$${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
          />
          <Tooltip
            cursor={{ fill: "#efece6", opacity: 0.6 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const datum = payload[0].payload as ChartDatum;
              return (
                <div className="rounded-md border border-border bg-card px-3 py-2 text-xs shadow-md">
                  <p className="font-semibold text-foreground">{datum.name}</p>
                  <p className="font-mono text-sm font-bold text-primary tabular-nums">
                    {formatUsdPrecise(datum.amount)} / mo
                  </p>
                  <p className="text-[11px] text-muted-foreground">{datum.kind}</p>
                </div>
              );
            }}
          />
          <Bar dataKey="amount" radius={[5, 5, 0, 0]} maxBarSize={54}>
            {data.map((entry) => (
              <Cell key={entry.name} fill={entry.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
