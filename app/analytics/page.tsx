"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { differenceInCalendarDays, format, parseISO, startOfMonth, subDays, subMonths } from "date-fns";
import { CashflowChart } from "@/components/analytics/CashflowChart";
import { RankedBars } from "@/components/analytics/RankedBars";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { ListRow } from "@/components/shared/ListRow";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatTile } from "@/components/shared/StatTile";
import { EntryIcon } from "@/components/transactions/EntryIcon";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useCategories } from "@/hooks/useCategories";
import { useCurrency } from "@/hooks/useCurrency";
import { useLedgerCurrency } from "@/hooks/useLedgerCurrency";
import { entryTitle, isManagedEntry, useTransactions } from "@/hooks/useTransactions";
import { analyticsApi, type ApiAnalyticsPeriod } from "@/lib/api";
import { formatDay, tagLabel } from "@/lib/listing";
import type { TransactionFilters } from "@/lib/types";
import { monthLabel, todayISO } from "@/lib/utils";
import { useAccountStore } from "@/store/accountStore";
import { useTransactionStore } from "@/store/transactionStore";

type Period = ApiAnalyticsPeriod["period"];

const PERIODS = [
  { value: "1m", label: "30 hari", months: 1 },
  { value: "3m", label: "3 bulan", months: 3 },
  { value: "6m", label: "6 bulan", months: 6 },
  { value: "12m", label: "12 bulan", months: 12 },
] as const;

const SHOWN = 6;

/** "Naik 12% dari sebelumnya", or nothing when there is no base to compare. */
function changeText(now: number, before: number | undefined): string | undefined {
  if (!before) return undefined;
  const percent = Math.round(((now - before) / Math.abs(before)) * 100);
  if (percent === 0) return "Sama seperti sebelumnya";
  return `${percent > 0 ? "Naik" : "Turun"} ${Math.abs(percent)}% dari sebelumnya`;
}

export default function AnalyticsPage() {
  const router = useRouter();
  const { transactions } = useTransactions();
  const { getCategory } = useCategories();
  const replaceFilters = useTransactionStore((state) => state.replaceFilters);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);
  const { fmt } = useCurrency();
  const ledgerCurrency = useLedgerCurrency();
  // Analitik di-scope ke pocket aktif, jadi semua nominal memakai currency
  // ledger pocket tersebut sebagai sumber konversi.
  const money = (value: number) => fmt(value, { from: ledgerCurrency });

  const [period, setPeriod] = useState<Period>("6m");
  const [server, setServer] = useState<ApiAnalyticsPeriod | null>(null);
  const [showAllCategories, setShowAllCategories] = useState(false);
  const months = PERIODS.find((option) => option.value === period)!.months;

  useEffect(() => {
    let current = true;
    analyticsApi
      .get(period, activeAccountId ?? undefined)
      .then((next) => {
        if (current) setServer(next);
      })
      .catch(() => {
        if (current) setServer(null);
      });
    return () => {
      current = false;
    };
  }, [period, activeAccountId]);
  // Until the new period arrives, show this device's own numbers for it.
  const remote = server?.period === period ? server : null;

  const from = useMemo(() => {
    const today = parseISO(todayISO());
    return format(
      period === "1m" ? subDays(today, 29) : startOfMonth(subMonths(today, months - 1)),
      "yyyy-MM-dd",
    );
  }, [period, months]);

  const inRange = useMemo(
    () =>
      transactions.filter(
        (tx) =>
          tx.date >= from &&
          tx.date <= todayISO() &&
          !isManagedEntry(tx) &&
          (!activeAccountId || tx.accountId === activeAccountId),
      ),
    [transactions, from, activeAccountId],
  );
  const local = useAnalytics({ transactions: inRange, months });

  const income = remote?.summary.totalIncome ?? local.summary.totalIncome;
  const expense = remote?.summary.totalExpense ?? local.summary.totalExpense;
  const days = differenceInCalendarDays(parseISO(todayISO()), parseISO(from)) + 1;

  const points = remote
    ? remote.buckets.map((bucket) => {
        const daily = remote.granularity === "day";
        return {
          label: daily
            ? formatDay(bucket.key, { day: "numeric", month: "short" })
            : monthLabel(bucket.key),
          name: daily
            ? formatDay(bucket.key)
            : formatDay(`${bucket.key}-01`, { month: "long", year: "numeric" }),
          income: bucket.income,
          expense: bucket.expense,
        };
      })
    : local.monthly.map((bucket) => ({
        label: bucket.month,
        name: bucket.month,
        income: bucket.income,
        expense: bucket.expense,
      }));

  const expenses = useMemo(
    () => inRange.filter((tx) => tx.type === "expense"),
    [inRange],
  );
  const largest = useMemo(
    () => [...expenses].sort((a, b) => b.amount - a.amount).slice(0, 5),
    [expenses],
  );
  const byTag = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of expenses)
      for (const tag of new Set((tx.tags ?? []).map(tagLabel)))
        totals.set(tag, (totals.get(tag) ?? 0) + tx.amount);
    return [...totals.entries()].sort((a, b) => b[1] - a[1]).slice(0, SHOWN);
  }, [expenses]);

  const open = (filters: TransactionFilters) => {
    replaceFilters({ dateFrom: from, dateTo: todayISO(), ...filters });
    router.push("/transactions");
  };

  const categories = local.expenseByCategory;
  const expenseTotal = local.summary.totalExpense;

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Cerita di balik angka"
        title="Analitik"
        description="Ke mana uangmu pergi, dan apakah polanya berubah."
      />
      <div className="sm:max-w-md">
        <Segmented label="Periode" value={period} onChange={setPeriod} options={PERIODS} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Keluar"
          value={money(expense)}
          hint={changeText(expense, remote?.comparison.totalExpense)}
        />
        <StatTile
          label="Masuk"
          tone="income"
          value={money(income)}
          hint={changeText(income, remote?.comparison.totalIncome)}
        />
        <StatTile
          label={income >= expense ? "Tersisa" : "Lebih banyak keluar"}
          tone={income >= expense ? undefined : "danger"}
          value={money(Math.abs(income - expense))}
          hint={
            income > 0 && income >= expense
              ? `${Math.round(((income - expense) / income) * 100)}% dari pemasukan`
              : undefined
          }
        />
        <StatTile label="Rata-rata keluar per hari" value={money(Math.round(expense / days))} />
      </div>

      {inRange.length === 0 ? (
        <EmptyState
          title="Belum ada transaksi di periode ini"
          description="Catat beberapa transaksi atau pilih periode yang lebih panjang."
        />
      ) : (
        <>
          <SectionCard title="Keluar dan masuk">
            <CashflowChart data={points} money={money} />
          </SectionCard>

          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
            <SectionCard title="Kategori terbesar">
              {categories.length === 0 ? (
                <p className="text-sm text-muted-foreground">Belum ada pengeluaran.</p>
              ) : (
                <>
                  <RankedBars
                    money={money}
                    total={expenseTotal}
                    items={categories
                      .slice(0, showAllCategories ? undefined : SHOWN)
                      .map((row) => ({
                        id: row.categoryId,
                        name: row.categoryName,
                        value: row.total,
                        color: row.color,
                        onOpen: () =>
                          open({
                            type: "expense",
                            // Entries without a category are stored with none.
                            categoryIds: [getCategory(row.categoryId) ? row.categoryId : ""],
                          }),
                      }))}
                  />
                  {categories.length > SHOWN ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-2 w-full"
                      onClick={() => setShowAllCategories((current) => !current)}
                    >
                      {showAllCategories
                        ? "Tampilkan lebih sedikit"
                        : `Lihat semua ${categories.length} kategori`}
                    </Button>
                  ) : null}
                </>
              )}
            </SectionCard>

            <div className="space-y-4">
              {largest.length > 0 ? (
                <SectionCard title="Pengeluaran terbesar">
                  <ul className="-mx-2 sm:-mx-3">
                    {largest.map((tx) => {
                      const category = getCategory(tx.categoryId ?? "");
                      return (
                        <ListRow
                          key={tx.id}
                          className="py-0"
                          icon={<EntryIcon tx={tx} category={category} />}
                          title={entryTitle(tx, category?.name)}
                          details={formatDay(tx.date)}
                          value={money(tx.amount)}
                          onOpen={() => router.push(`/transactions?edit=${tx.id}`)}
                          openLabel={`Buka ${entryTitle(tx, category?.name)}`}
                        />
                      );
                    })}
                  </ul>
                </SectionCard>
              ) : null}
              {byTag.length > 0 ? (
                <SectionCard title="Menurut tag">
                  <RankedBars
                    money={money}
                    total={expenseTotal}
                    items={byTag.map(([tag, total]) => ({
                      id: tag,
                      name: tag,
                      value: total,
                      onOpen: () => open({ type: "expense", tag }),
                    }))}
                  />
                </SectionCard>
              ) : null}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
