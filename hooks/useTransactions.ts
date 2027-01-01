"use client";

import { useMemo } from "react";
import { useTransactionStore } from "@/store/transactionStore";
import type { TransactionFilters, TransactionSort } from "@/lib/types";
import type { ApiTransaction } from "@/lib/api";
import { activePeriod, matchesQuery, tagLabel } from "@/lib/listing";
import { useAccountStore } from "@/store/accountStore";
import { useCategoryStore } from "@/store/categoryStore";

export type Transaction = ApiTransaction;

type CategoryName = (categoryId: string | null) => string | undefined;

/** Name shown in the category column; transfers and corrections have none. */
export function entryLabel(tx: Transaction, categoryName?: string): string {
  if (tx.transferId) return tx.type === "income" ? "Transfer masuk" : "Transfer keluar";
  if (tx.adjustmentReason) return "Koreksi saldo";
  return categoryName ?? "Tanpa kategori";
}

/** Main line of an entry. The API prefixes corrections with "Adjustment:". */
export function entryTitle(tx: Transaction, categoryName?: string): string {
  return tx.adjustmentReason || tx.notes || entryLabel(tx, categoryName);
}

/** Transfers and corrections are managed from Pocket, not from this list. */
export const isManagedEntry = (tx: Transaction) =>
  !!tx.transferId || !!tx.adjustmentReason;

export function applyFilters(
  transactions: Transaction[],
  filters: TransactionFilters,
  categoryName: CategoryName = () => undefined,
): Transaction[] {
  const { dateFrom, dateTo, categoryIds, type, tag, amountMin, amountMax, accountId } =
    filters;

  return transactions.filter((tx) => {
    if (type && type !== "all" && tx.type !== type) return false;
    if (categoryIds?.length && !categoryIds.includes(tx.categoryId ?? "")) return false;
    if (accountId && tx.accountId !== accountId) return false;
    if (dateFrom && tx.date < dateFrom) return false;
    if (dateTo && tx.date > dateTo) return false;
    if (amountMin && tx.amount < amountMin) return false;
    if (amountMax && tx.amount > amountMax) return false;
    if (tag && !tx.tags?.some((item) => tagLabel(item) === tagLabel(tag))) return false;
    return matchesQuery(
      filters.searchQuery,
      [
        tx.notes,
        entryLabel(tx, categoryName(tx.categoryId)),
        ...(tx.tags ?? []).map(tagLabel),
        tx.recordedByUser?.name,
      ],
      tx.amount,
    );
  });
}

export function sortTransactions(
  transactions: Transaction[],
  sort: TransactionSort,
  categoryName: CategoryName = () => undefined,
): Transaction[] {
  const [key, direction] = sort.split("_") as [
    "date" | "amount" | "category",
    "asc" | "desc",
  ];
  const sign = direction === "asc" ? 1 : -1;
  const newest = (a: Transaction, b: Transaction) =>
    b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
  return [...transactions].sort((a, b) => {
    if (key === "date") return -sign * newest(a, b);
    const compared =
      key === "amount"
        ? a.amount - b.amount
        : entryLabel(a, categoryName(a.categoryId)).localeCompare(
            entryLabel(b, categoryName(b.categoryId)),
            "id",
          );
    return sign * compared || newest(a, b);
  });
}

/** Filters set in the panel; search and quick chips are visible on their own. */
export function countPanelFilters(filters: TransactionFilters): number {
  const customRange =
    (filters.dateFrom || filters.dateTo) &&
    !activePeriod(filters.dateFrom, filters.dateTo);
  return (
    (filters.categoryIds?.length ? 1 : 0) +
    (customRange ? 1 : 0) +
    (filters.tag ? 1 : 0) +
    (filters.amountMin || filters.amountMax ? 1 : 0)
  );
}

export function hasActiveFilters(filters: TransactionFilters): boolean {
  return (
    countPanelFilters(filters) > 0 ||
    !!filters.dateFrom ||
    !!filters.dateTo ||
    !!filters.searchQuery?.trim() ||
    (!!filters.type && filters.type !== "all")
  );
}

export function useTransactions() {
  const transactions = useTransactionStore((s) => s.transactions);
  const filters = useTransactionStore((s) => s.filters);
  const loading = useTransactionStore((s) => s.loading);
  const hasLoaded = useTransactionStore((s) => s.hasLoaded);
  const activeAccountId = useAccountStore((s) => s.activeAccountId);

  const addTransaction = useTransactionStore((s) => s.addTransaction);
  const updateTransaction = useTransactionStore((s) => s.updateTransaction);
  const deleteTransaction = useTransactionStore((s) => s.deleteTransaction);
  const deleteMany = useTransactionStore((s) => s.deleteMany);
  const setFilters = useTransactionStore((s) => s.setFilters);
  const resetFilters = useTransactionStore((s) => s.resetFilters);
  const clearAll = useTransactionStore((s) => s.clearAll);
  const sort = useTransactionStore((s) => s.sort);
  const setSort = useTransactionStore((s) => s.setSort);
  const categories = useCategoryStore((s) => s.categories);

  const sorted = useMemo(
    () => sortTransactions(transactions, "date_desc"),
    [transactions],
  );

  const scoped = useMemo(
    () =>
      activeAccountId
        ? sorted.filter((transaction) => transaction.accountId === activeAccountId)
        : [],
    [sorted, activeAccountId],
  );
  const filtered = useMemo(() => {
    const names = new Map(categories.map((category) => [category.id, category.name]));
    const categoryName: CategoryName = (id) => (id ? names.get(id) : undefined);
    return sortTransactions(
      applyFilters(scoped, filters, categoryName),
      sort,
      categoryName,
    );
  }, [scoped, filters, sort, categories]);

  return {
    transactions: scoped,
    allTransactions: sorted,
    filtered,
    filters,
    loading,
    hasLoaded,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    deleteMany,
    setFilters,
    resetFilters,
    sort,
    setSort,
    clearAll,
  };
}
