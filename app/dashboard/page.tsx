"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, ChevronRight, HeartPulse } from "lucide-react";
import { BalanceHero } from "@/components/dashboard/BalanceHero";
import { BudgetOverviewWidget } from "@/components/dashboard/BudgetOverviewWidget";
import { CategoryPieChart } from "@/components/dashboard/CategoryPieChart";
import { DueBillsCard } from "@/components/dashboard/DueBillsCard";
import { DueRecurringCard } from "@/components/dashboard/DueRecurringCard";
import { RecentTransactions } from "@/components/dashboard/RecentTransactions";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { SummaryCard } from "@/components/dashboard/SummaryCard";
import { OnboardingChecklist } from "@/components/onboarding/OnboardingChecklist";
import { QuickEntryCard } from "@/components/quick-entry/QuickEntryCard";
import { Chip, ChipRow } from "@/components/shared/ListControls";
import { WhatsappConnectBanner } from "@/components/whatsapp/WhatsappConnectBanner";
import { useAnalytics } from "@/hooks/useAnalytics";
import { useCurrency } from "@/hooks/useCurrency";
import { useLedgerCurrency } from "@/hooks/useLedgerCurrency";
import { useTransactions } from "@/hooks/useTransactions";
import { financialHealthApi, type ApiFinancialHealth } from "@/lib/api";
import { v2Flags } from "@/lib/featureFlags";
import { periodRange } from "@/lib/listing";
import type { TransactionType } from "@/lib/types";
import { useAccountStore } from "@/store/accountStore";
import { useAuthStore } from "@/store/authStore";
import { useTransactionStore } from "@/store/transactionStore";

type SpendingPeriod = "month" | "lastMonth" | "all";

const SPENDING_PERIODS: ReadonlyArray<{ key: SpendingPeriod; label: string }> = [
  { key: "month", label: "Bulan ini" },
  { key: "lastMonth", label: "Bulan lalu" },
  { key: "all", label: "Semua" },
];

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const { fmt } = useCurrency();
  const ledgerCurrency = useLedgerCurrency();
  const activeAccount = useAccountStore((state) =>
    state.accounts.find((account) => account.id === state.activeAccountId),
  );
  const replaceFilters = useTransactionStore((state) => state.replaceFilters);
  const { transactions } = useTransactions();
  const loading = useTransactionStore((state) => !state.hasLoaded);

  const inPeriod = useMemo(() => {
    const within = (key: "month" | "lastMonth") => {
      const { dateFrom, dateTo } = periodRange(key);
      return transactions.filter((tx) => tx.date >= dateFrom && tx.date <= dateTo);
    };
    return { month: within("month"), lastMonth: within("lastMonth"), all: transactions };
  }, [transactions]);

  const { summary: allTime } = useAnalytics();
  const { summary: thisMonth } = useAnalytics({ transactions: inPeriod.month });

  // Early in a month there is little to draw yet: start on last month then.
  const [chosenPeriod, setChosenPeriod] = useState<SpendingPeriod | null>(null);
  const period =
    chosenPeriod ??
    (thisMonth.totalExpense > 0
      ? "month"
      : inPeriod.lastMonth.length > 0
        ? "lastMonth"
        : "all");
  const { expenseByCategory } = useAnalytics({ transactions: inPeriod[period] });

  const ledgerBalance = useMemo(
    () =>
      (activeAccount?.openingBalance ?? 0) +
      transactions.reduce(
        (total, tx) => total + (tx.type === "income" ? tx.amount : -tx.amount),
        0,
      ),
    [activeAccount?.openingBalance, transactions],
  );

  const [health, setHealth] = useState<ApiFinancialHealth | null>(null);
  useEffect(() => {
    financialHealthApi
      .get()
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);

  const showMonth = (type: TransactionType) => () =>
    replaceFilters({ type, ...periodRange("month") });

  return (
    <div className="space-y-4 sm:space-y-5">
      <h1 className="truncate text-2xl font-bold tracking-[-0.025em] sm:text-3xl">
        Halo, {user?.name?.split(" ")[0] ?? "teman"}!
      </h1>

      <QuickEntryCard />
      <DueRecurringCard />
      <DueBillsCard />

      <div className="grid gap-5 sm:gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <BalanceHero
            balance={fmt(
              activeAccount
                ? activeAccount.type === "credit_card"
                  ? -Math.abs(ledgerBalance)
                  : ledgerBalance
                : allTime.totalBalance,
              { from: ledgerCurrency },
            )}
            pocketName={activeAccount?.name ?? "Memuat…"}
            transactionCount={allTime.transactionCount}
            loading={loading}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-2 lg:grid-cols-1">
          <SummaryCard
            label="Keluar bulan ini"
            amount={thisMonth.totalExpense}
            from={ledgerCurrency}
            tone="expense"
            loading={loading}
            icon={<ArrowUpRight className="h-4 w-4" />}
            hint={`Total ${fmt(allTime.totalExpense, { from: ledgerCurrency, compact: true })}`}
            href="/transactions"
            onClick={showMonth("expense")}
          />
          <SummaryCard
            label="Masuk bulan ini"
            amount={thisMonth.totalIncome}
            from={ledgerCurrency}
            tone="income"
            loading={loading}
            icon={<ArrowDownLeft className="h-4 w-4" />}
            hint={`Total ${fmt(allTime.totalIncome, { from: ledgerCurrency, compact: true })}`}
            href="/transactions"
            onClick={showMonth("income")}
          />
        </div>
      </div>

      {v2Flags.help ? <OnboardingChecklist /> : null}
      <WhatsappConnectBanner />

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <SectionCard title="Transaksi terbaru" href="/transactions">
            <RecentTransactions />
          </SectionCard>
          <BudgetOverviewWidget />
        </div>
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <SectionCard title="Uang keluar ke mana" href="/analytics" linkLabel="Detail">
            <ChipRow label="Periode pengeluaran" className="mb-4">
              {SPENDING_PERIODS.map(({ key, label }) => (
                <Chip
                  key={key}
                  active={period === key}
                  onClick={() => setChosenPeriod(key)}
                >
                  {label}
                </Chip>
              ))}
            </ChipRow>
            <CategoryPieChart data={expenseByCategory} />
          </SectionCard>
          {health?.enabled ? (
            <Link
              href="/financial-health"
              className="focus-ring mf-card flex items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-muted/40 sm:px-5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-lime text-brand-navy">
                <HeartPulse className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">Kesehatan finansial</span>
                <span className="block text-sm text-muted-foreground">
                  {health.score == null
                    ? "Belum cukup data untuk skor"
                    : health.comparison?.change == null
                      ? "Skor dari 100"
                      : `${health.comparison.change > 0 ? "+" : ""}${health.comparison.change} dari periode lalu`}
                </span>
              </span>
              {health.score == null ? null : (
                <span className="display-number text-2xl font-black">{health.score}</span>
              )}
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
