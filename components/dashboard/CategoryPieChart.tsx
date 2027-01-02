"use client";

import { useEffect, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { CategoryAggregate } from "@/lib/types";
import { useCurrency } from "@/hooks/useCurrency";
import { useLedgerCurrency } from "@/hooks/useLedgerCurrency";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { AccessibleChartSummary } from "@/components/charts/AccessibleChartSummary";

interface CategoryPieChartProps {
  data: CategoryAggregate[];
}

const MAX_SLICES = 6;

/** Keep the chart readable: the biggest categories, then everything else. */
function withRemainder(data: CategoryAggregate[]): CategoryAggregate[] {
  if (data.length <= MAX_SLICES) return data;
  const rest = data.slice(MAX_SLICES - 1);
  return [
    ...data.slice(0, MAX_SLICES - 1),
    {
      categoryId: "rest",
      categoryName: `${rest.length} kategori lain`,
      color: "#94a3b8",
      total: rest.reduce((sum, item) => sum + item.total, 0),
      percentage: rest.reduce((sum, item) => sum + item.percentage, 0),
    },
  ];
}

export const CategoryPieChart: React.FC<CategoryPieChartProps> = ({ data }) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { fmt: formatMoney } = useCurrency();
  const ledgerCurrency = useLedgerCurrency();
  // Chart selalu di-render dalam konteks pocket aktif, jadi nominalnya
  // bersumber dari currency ledger pocket itu.
  const fmt = (value: number, opts?: { compact?: boolean }) =>
    formatMoney(value, { ...opts, from: ledgerCurrency });
  const reducedMotion = useReducedMotion();

  const slices = withRemainder(data);

  if (data.length === 0) {
    return (
      <p className="rounded-xl bg-muted/50 px-4 py-8 text-center text-sm text-muted-foreground">
        Belum ada pengeluaran di periode ini.
      </p>
    );
  }

  return (
    <div className="grid min-w-0 items-center gap-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="mx-auto h-44 w-44 min-w-0" aria-hidden="true">
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices}
                dataKey="total"
                nameKey="categoryName"
                innerRadius="58%"
                outerRadius="96%"
                paddingAngle={slices.length > 1 ? 2 : 0}
                stroke="var(--card)"
                cornerRadius={5}
                isAnimationActive={!reducedMotion}
                animationDuration={650}
              >
                {slices.map((slice) => (
                  <Cell key={slice.categoryId} fill={slice.color} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => fmt(Number(value) || 0)} />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>
      <ul className="space-y-1 text-sm">
        {slices.map((slice) => (
          <li key={slice.categoryId} className="flex min-h-8 items-center gap-2.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: slice.color }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate font-medium">{slice.categoryName}</span>
            <span className="tabular-nums text-muted-foreground">{fmt(slice.total)}</span>
            <span className="w-9 text-right text-xs font-bold tabular-nums">
              {slice.percentage.toFixed(0)}%
            </span>
          </li>
        ))}
      </ul>
      <div className="sm:col-span-2">
        <AccessibleChartSummary
          title="Distribusi pengeluaran per kategori"
          data={data.map((item) => ({ label: item.categoryName, values: [
            { name: "Total", value: fmt(item.total) },
            { name: "Persentase", value: `${item.percentage.toFixed(0)}%` },
          ] }))}
        />
      </div>
    </div>
  );
};
