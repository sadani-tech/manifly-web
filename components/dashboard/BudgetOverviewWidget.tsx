"use client";

import { useEffect } from "react";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { useBudgetProgress } from "@/hooks/useBudgetProgress";
import { useCurrency } from "@/hooks/useCurrency";
import { useLedgerCurrency } from "@/hooks/useLedgerCurrency";
import { cn, monthKey, todayISO } from "@/lib/utils";
import { useBudgetStore } from "@/store/budgetStore";
import { SectionCard } from "@/components/dashboard/SectionCard";

const VISIBLE_ROWS = 3;

/** The budgets closest to (or past) their limit this month. */
export const BudgetOverviewWidget: React.FC = () => {
  const month = monthKey(todayISO());
  const fetchBudgets = useBudgetStore((state) => state.fetchBudgets);
  const { rows } = useBudgetProgress(month);
  const { fmt } = useCurrency();
  const ledgerCurrency = useLedgerCurrency();

  useEffect(() => {
    void fetchBudgets(month);
  }, [fetchBudgets, month]);

  if (rows.length === 0) return null;

  const critical = [...rows].sort((a, b) => b.ratio - a.ratio).slice(0, VISIBLE_ROWS);

  return (
    <SectionCard title="Budget bulan ini" href="/budget" linkLabel="Semua budget">
      <ul className="space-y-4">
        {critical.map((row) => (
          <li key={row.budget.id}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-semibold">{row.name}</span>
              <span
                className={cn(
                  "shrink-0 text-xs tabular-nums text-muted-foreground",
                  row.status === "over" && "font-bold text-destructive",
                )}
              >
                {row.status === "over"
                  ? `Lewat ${fmt(row.spent - row.limit, { from: ledgerCurrency })}`
                  : `Sisa ${fmt(row.limit - row.spent, { from: ledgerCurrency })}`}
              </span>
            </div>
            <ProgressBar
              ratio={row.ratio}
              status={row.status}
              label={`Budget ${row.name}`}
            />
          </li>
        ))}
      </ul>
    </SectionCard>
  );
};
