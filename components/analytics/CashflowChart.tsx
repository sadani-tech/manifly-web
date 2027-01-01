"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AccessibleChartSummary } from "@/components/charts/AccessibleChartSummary";
import { ChartTooltip } from "@/components/charts/ChartTooltip";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { compactNumber } from "@/lib/pockets";

export interface CashflowPoint {
  label: string;
  /** Longer form for the tooltip and the table. */
  name: string;
  income: number;
  expense: number;
}

const SERIES = [
  { key: "expense", name: "Keluar", color: "var(--chart-expense)" },
  { key: "income", name: "Masuk", color: "var(--income)" },
] as const;

/** Money out and in, side by side for each month or day. */
export function CashflowChart({
  data,
  money,
}: {
  data: CashflowPoint[];
  money: (value: number) => string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const reducedMotion = useReducedMotion();

  return (
    <div className="w-full">
      <ul className="mb-2 flex gap-4 text-xs text-muted-foreground">
        {SERIES.map((series) => (
          <li key={series.key} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="h-2.5 w-2.5 rounded-[3px]"
              style={{ backgroundColor: series.color }}
            />
            {series.name}
          </li>
        ))}
      </ul>
      <div className="h-64 sm:h-72" aria-hidden="true">
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              barGap={2}
              barCategoryGap="24%"
              margin={{ top: 8, right: 0, left: 0, bottom: 0 }}
            >
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="label"
                stroke="var(--muted-foreground)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                minTickGap={12}
              />
              <YAxis
                stroke="var(--muted-foreground)"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                width={48}
                tickFormatter={(value: number) => compactNumber(value)}
              />
              <Tooltip
                cursor={{ fill: "var(--muted)", opacity: 0.5 }}
                content={({ active, payload }) => {
                  const point = payload?.[0]?.payload as CashflowPoint | undefined;
                  if (!active || !point) return null;
                  return (
                    <ChartTooltip
                      title={point.name}
                      rows={SERIES.map((series) => ({
                        label: series.name.toLowerCase(),
                        value: money(point[series.key]),
                        color: series.color,
                      }))}
                    />
                  );
                }}
              />
              {SERIES.map((series) => (
                <Bar
                  key={series.key}
                  dataKey={series.key}
                  name={series.name}
                  fill={series.color}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                  isAnimationActive={!reducedMotion}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        ) : null}
      </div>
      <AccessibleChartSummary
        title="Uang keluar dan masuk"
        data={data.map((point) => ({
          label: point.name,
          values: SERIES.map((series) => ({
            name: series.name,
            value: money(point[series.key]),
          })),
        }))}
      />
    </div>
  );
}
