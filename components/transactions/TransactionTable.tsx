"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { EntryIcon } from "@/components/transactions/EntryIcon";
import { CategoryBadge } from "@/components/categories/CategoryBadge";
import { useCategories } from "@/hooks/useCategories";
import { useCurrency } from "@/hooks/useCurrency";
import { entryLabel, entryTitle, isManagedEntry } from "@/hooks/useTransactions";
import { dayHeading, formatDay, tagLabel } from "@/lib/listing";
import type { CurrencyCode, Transaction, TransactionSort } from "@/lib/types";
import { cn } from "@/lib/utils";

interface TransactionTableProps {
  /** Already filtered and sorted. */
  transactions: Transaction[];
  loading?: boolean;
  sort: TransactionSort;
  onSortChange: (sort: TransactionSort) => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  /** Tapping a transfer or correction, which cannot be edited here. */
  onManagedEntry: () => void;
  selecting: boolean;
  selected: Set<string>;
  onSelectionChange: (next: Set<string>) => void;
  // SHARE-04: id→name of people who may have recorded a transaction (shared wallet).
  recorders?: Record<string, string>;
  readOnly?: boolean;
  ledgerCurrency: CurrencyCode;
}

const PAGE_SIZES = ["25", "50", "100"];

export const TransactionTable: React.FC<TransactionTableProps> = ({
  transactions,
  loading = false,
  sort,
  onSortChange,
  onEdit,
  onDelete,
  onManagedEntry,
  selecting,
  selected,
  onSelectionChange,
  recorders,
  readOnly = false,
  ledgerCurrency,
}) => {
  const { getCategory } = useCategories();
  const { fmt, fmtSigned } = useCurrency();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const topRef = useRef<HTMLDivElement>(null);

  // A different result set starts from its first page.
  const resultKey = `${sort}:${transactions.length}:${transactions[0]?.id ?? ""}`;
  useEffect(() => setPage(0), [resultKey]);

  const pageCount = Math.max(1, Math.ceil(transactions.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = transactions.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const grouped = sort.startsWith("date");
  const days = useMemo(() => {
    if (!grouped) return [{ date: "", rows: pageRows }];
    const groups: Array<{ date: string; rows: Transaction[] }> = [];
    for (const tx of pageRows) {
      const last = groups[groups.length - 1];
      if (last?.date === tx.date) last.rows.push(tx);
      else groups.push({ date: tx.date, rows: [tx] });
    }
    return groups;
  }, [grouped, pageRows]);

  // Totals come from every match of the day, not only the rows on this page.
  const spentByDay = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of transactions)
      if (tx.type === "expense" && !isManagedEntry(tx))
        totals.set(tx.date, (totals.get(tx.date) ?? 0) + tx.amount);
    return totals;
  }, [transactions]);

  const selectable = pageRows.filter((tx) => !isManagedEntry(tx));
  const allOnPageSelected =
    selectable.length > 0 && selectable.every((tx) => selected.has(tx.id));

  const togglePageSelection = () => {
    const next = new Set(selected);
    for (const tx of selectable) {
      if (allOnPageSelected) next.delete(tx.id);
      else next.add(tx.id);
    }
    onSelectionChange(next);
  };

  const toggleRow = (id: string) => {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    onSelectionChange(next);
  };

  const goTo = (next: number) => {
    setPage(next);
    topRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  const recorderOf = (tx: Transaction) =>
    tx.source === "shared"
      ? (tx.recordedByUser?.name ?? recorders?.[tx.recordedBy ?? ""])
      : undefined;

  const amountClass = (tx: Transaction) =>
    isManagedEntry(tx)
      ? "text-muted-foreground"
      : tx.type === "income"
        ? "text-income"
        : "text-expense";

  if (loading && transactions.length === 0) {
    return (
      <div
        role="status"
        aria-label="Memuat transaksi"
        className="mf-card space-y-4 rounded-2xl border border-border bg-card/95 p-4"
      >
        {Array.from({ length: 6 }, (_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/5" />
              <Skeleton className="h-3 w-1/4" />
            </div>
            <Skeleton className="h-4 w-20" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={topRef}
      className="mf-card scroll-mt-24 overflow-hidden rounded-2xl border border-border bg-card/95"
    >
      {/* Phones: compact rows grouped by day; tap a row to edit it. */}
      <div className="sm:hidden">
        {days.map((day) => (
          <section key={day.date || "all"} aria-label={day.date ? dayHeading(day.date) : undefined}>
            {day.date ? (
              <div className="flex items-baseline justify-between gap-3 border-y border-border/70 bg-muted/45 px-4 py-2 text-xs first:border-t-0">
                <h3 className="font-bold">{dayHeading(day.date)}</h3>
                {spentByDay.get(day.date) ? (
                  <span className="tabular-nums text-muted-foreground">
                    Keluar {fmt(spentByDay.get(day.date)!, { from: ledgerCurrency })}
                  </span>
                ) : null}
              </div>
            ) : null}
            <ul className="divide-y divide-border/70">
              {day.rows.map((tx) => {
                const category = getCategory(tx.categoryId);
                const managed = isManagedEntry(tx);
                const label = entryLabel(tx, category?.name);
                const recorder = recorderOf(tx);
                const checked = selected.has(tx.id);
                const details = [
                  tx.notes ? label : null,
                  grouped ? null : formatDay(tx.date),
                  ...(tx.tags ?? []).map(tagLabel),
                  recorder ? `oleh ${recorder}` : null,
                ].filter(Boolean);
                return (
                  <li key={tx.id}>
                    <button
                      type="button"
                      disabled={readOnly || (selecting && managed)}
                      aria-pressed={selecting ? checked : undefined}
                      onClick={() =>
                        selecting
                          ? toggleRow(tx.id)
                          : managed
                            ? onManagedEntry()
                            : onEdit(tx)
                      }
                      className={cn(
                        "flex min-h-16 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors enabled:active:bg-muted/60",
                        checked && "bg-accent",
                        selecting && managed && "opacity-45",
                      )}
                    >
                      {selecting ? (
                        <span
                          aria-hidden
                          className={cn(
                            "flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-xs font-black",
                            checked
                              ? "border-brand-navy bg-brand-lime text-brand-navy"
                              : "border-input",
                          )}
                        >
                          {checked ? "✓" : ""}
                        </span>
                      ) : (
                        <EntryIcon tx={tx} category={category} />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[15px] font-semibold leading-snug">
                          {entryTitle(tx, category?.name)}
                        </span>
                        {details.length > 0 ? (
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                            {details.join(" · ")}
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={cn(
                          "shrink-0 whitespace-nowrap text-sm font-bold tabular-nums",
                          amountClass(tx),
                        )}
                      >
                        {fmtSigned(tx.amount, tx.type, tx.currency ?? undefined)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {/* Larger screens: full table with sortable headings. */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-sm">
          <thead className="bg-muted/55 text-left text-xs text-muted-foreground">
            <tr>
              {!readOnly && (
                <th className="w-12 py-3 pl-5 pr-2">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua di halaman ini"
                    checked={allOnPageSelected}
                    onChange={togglePageSelection}
                    className="block h-4 w-4 accent-[var(--primary)]"
                  />
                </th>
              )}
              <SortableHeader label="Tanggal" field="date" sort={sort} onSort={onSortChange} />
              <th className="px-3 py-3 font-semibold">Catatan</th>
              <SortableHeader label="Kategori" field="category" sort={sort} onSort={onSortChange} />
              <SortableHeader
                label="Nominal"
                field="amount"
                sort={sort}
                onSort={onSortChange}
                align="right"
              />
              {!readOnly && <th className="w-24 py-3 pr-4" aria-label="Aksi" />}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((tx) => {
              const category = getCategory(tx.categoryId);
              const managed = isManagedEntry(tx);
              const recorder = recorderOf(tx);
              const name = entryTitle(tx, category?.name);
              return (
                <tr
                  key={tx.id}
                  className={cn(
                    "group border-t border-border/70 transition-colors hover:bg-primary/[0.035]",
                    selected.has(tx.id) && "bg-accent/70",
                  )}
                >
                  {!readOnly && (
                    <td className="py-2.5 pl-5 pr-2">
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${name}`}
                        checked={selected.has(tx.id)}
                        disabled={managed}
                        onChange={() => toggleRow(tx.id)}
                        className="block h-4 w-4 accent-[var(--primary)] disabled:opacity-30"
                      />
                    </td>
                  )}
                  <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">
                    {formatDay(tx.date)}
                  </td>
                  <td className="w-full max-w-0 px-3 py-2.5">
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        title={tx.notes ?? undefined}
                        className={cn(
                          "truncate font-medium",
                          !tx.notes && "text-muted-foreground",
                        )}
                      >
                        {tx.adjustmentReason || tx.notes || "Tanpa catatan"}
                      </span>
                      {(tx.tags ?? []).map((tag) => (
                        <span
                          key={tag}
                          className="hidden shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground lg:inline"
                        >
                          {tagLabel(tag)}
                        </span>
                      ))}
                    </span>
                    {recorder ? (
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        Dicatat oleh {recorder}
                      </span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {category && !managed ? (
                      <CategoryBadge category={category} />
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {entryLabel(tx, category?.name)}
                      </span>
                    )}
                  </td>
                  <td
                    className={cn(
                      "whitespace-nowrap px-3 py-2.5 text-right font-semibold tabular-nums",
                      amountClass(tx),
                    )}
                  >
                    {fmtSigned(tx.amount, tx.type, tx.currency ?? undefined)}
                  </td>
                  {!readOnly && (
                    <td className="py-1.5 pr-4">
                      {managed ? null : (
                        <div className="flex justify-end text-muted-foreground">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Ubah ${name}`}
                            title="Ubah"
                            onClick={() => onEdit(tx)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Hapus ${name}`}
                            title="Hapus"
                            className="hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => onDelete(tx)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {transactions.length > Number(PAGE_SIZES[0]) ? (
        <nav
          aria-label="Halaman transaksi"
          className="flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:px-5"
        >
          <span className="tabular-nums">
            {safePage * pageSize + 1}–{safePage * pageSize + pageRows.length} dari{" "}
            {transactions.length}
          </span>
          <div className="flex items-center gap-2">
            <Select
              aria-label="Jumlah baris per halaman"
              className="hidden sm:block"
              buttonClassName="text-xs sm:h-9 sm:text-xs"
              value={String(pageSize)}
              onValueChange={(size) => {
                setPageSize(Number(size));
                setPage(0);
              }}
              options={PAGE_SIZES.map((size) => ({ value: size, label: `${size} baris` }))}
            />
            <Button
              variant="outline"
              size="icon"
              aria-label="Halaman sebelumnya"
              disabled={safePage === 0}
              onClick={() => goTo(safePage - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              aria-label="Halaman berikutnya"
              disabled={safePage >= pageCount - 1}
              onClick={() => goTo(safePage + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </nav>
      ) : null}
    </div>
  );
};

interface SortableHeaderProps {
  label: string;
  field: "date" | "category" | "amount";
  sort: TransactionSort;
  onSort: (sort: TransactionSort) => void;
  align?: "left" | "right";
}

function SortableHeader({ label, field, sort, onSort, align = "left" }: SortableHeaderProps) {
  const [key, direction] = sort.split("_");
  const active = key === field;
  // First click gives the order people expect: newest, biggest, or A–Z.
  const first = field === "category" ? "asc" : "desc";
  const next = active ? (direction === "asc" ? "desc" : "asc") : first;
  const Icon = !active ? ArrowUpDown : direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      aria-sort={active ? (direction === "asc" ? "ascending" : "descending") : "none"}
      className={cn("whitespace-nowrap px-3 py-1.5", align === "right" && "text-right")}
    >
      <button
        type="button"
        onClick={() => onSort(`${field}_${next}` as TransactionSort)}
        className={cn(
          "focus-ring -mx-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 font-semibold transition-colors hover:text-foreground",
          active && "text-foreground",
        )}
      >
        {label}
        <Icon className={cn("h-3.5 w-3.5", !active && "opacity-40")} aria-hidden />
      </button>
    </th>
  );
}
