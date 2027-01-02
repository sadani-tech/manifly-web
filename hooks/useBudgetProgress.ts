"use client";

import { useMemo } from "react";
import { useCategories } from "@/hooks/useCategories";
import { useTransactions } from "@/hooks/useTransactions";
import type { ApiBudget } from "@/lib/api";
import { useBudgetStore } from "@/store/budgetStore";
import { useTransactionStore } from "@/store/transactionStore";

export type BudgetStatus = "over" | "warning" | "safe";

export interface BudgetRow {
  budget: ApiBudget;
  name: string;
  color: string;
  spent: number;
  limit: number;
  /** Share of the limit used; above 1 means over budget. */
  ratio: number;
  status: BudgetStatus;
}

const WARNING_RATIO = 0.75;

const statusOf = (ratio: number): BudgetStatus =>
  ratio > 1 ? "over" : ratio >= WARNING_RATIO ? "warning" : "safe";

/** Budgets of one month with what the active pocket has spent against them. */
export function useBudgetProgress(month: string) {
  const budgets = useBudgetStore((state) => state.budgets);
  const { transactions } = useTransactions();
  const ready = useTransactionStore((state) => state.hasLoaded);
  const { categories, getCategory } = useCategories();

  return useMemo(() => {
    const spentByCategory = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== "expense" || !tx.categoryId || !tx.date.startsWith(month)) continue;
      spentByCategory.set(
        tx.categoryId,
        (spentByCategory.get(tx.categoryId) ?? 0) + tx.amount,
      );
    }
    // Without the transactions every budget would look untouched.
    const rows: BudgetRow[] = (ready ? budgets : [])
      .filter((budget) => budget.month === month)
      .map((budget) => {
        const category = getCategory(budget.categoryId) ?? budget.category;
        const limit = Number(budget.amount);
        const spent = spentByCategory.get(budget.categoryId) ?? 0;
        const ratio = limit > 0 ? spent / limit : 0;
        return {
          budget,
          name: category?.name ?? "Kategori dihapus",
          color: category?.color ?? "#94a3b8",
          spent,
          limit,
          ratio,
          status: statusOf(ratio),
        };
      });
    const limit = rows.reduce((sum, row) => sum + row.limit, 0);
    const spent = rows.reduce((sum, row) => sum + row.spent, 0);
    const ratio = limit > 0 ? spent / limit : 0;
    const budgeted = new Set(rows.map((row) => row.budget.categoryId));
    // Where money went this month without any limit, biggest first.
    const unbudgeted = categories
      .filter((category) => !category.archivedAt && !category.readOnly)
      .filter((category) => spentByCategory.has(category.id) && !budgeted.has(category.id))
      .map((category) => ({ category, spent: spentByCategory.get(category.id)! }))
      .sort((a, b) => b.spent - a.spent);
    return {
      ready,
      rows,
      unbudgeted,
      total: { limit, spent, ratio, status: statusOf(ratio) },
    };
  }, [budgets, transactions, ready, categories, getCategory, month]);
}
