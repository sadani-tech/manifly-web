"use client";

import { useEffect, useState } from "react";
import { LinkList } from "@/components/shared/LinkList";
import { PageHeader } from "@/components/shared/PageHeader";
import { useCurrency } from "@/hooks/useCurrency";
import { useLedgerCurrency } from "@/hooks/useLedgerCurrency";
import { useMoney } from "@/hooks/useMoney";
import { experienceApi, netWorthApi, type ApiNetWorth, type FinancialSummary } from "@/lib/api";
import { FINANCIAL_ITEMS } from "@/lib/constants";

const DESCRIPTIONS: Record<(typeof FINANCIAL_ITEMS)[number]["href"], string> = {
  "/analytics": "Ke mana uangmu pergi",
  "/financial-health": "Seberapa sehat keuanganmu",
  "/plan": "Perkiraan saldo, target, dan langganan",
  "/net-worth": "Yang kamu punya dikurangi yang harus dibayar",
  "/smart-rules": "Transaksi masuk kategori sendiri",
};

export default function FinancialPage() {
  const { money } = useMoney();
  const { fmt } = useCurrency();
  const ledgerCurrency = useLedgerCurrency();
  const [summary, setSummary] = useState<FinancialSummary | null>(null);
  // The summary only holds the last saved value; this one matches its page.
  const [netWorth, setNetWorth] = useState<ApiNetWorth | null>(null);
  useEffect(() => {
    experienceApi
      .financialSummary()
      .then(setSummary)
      .catch(() => setSummary(null));
    netWorthApi
      .get()
      .then(setNetWorth)
      .catch(() => setNetWorth(null));
  }, []);

  const status = (href: (typeof FINANCIAL_ITEMS)[number]["href"]) => {
    if (href === "/net-worth")
      return netWorth ? money(netWorth.netWorth, netWorth.currency) : undefined;
    if (!summary) return undefined;
    switch (href) {
      case "/analytics":
        return `${fmt(summary.analytics.expense30Days, { from: ledgerCurrency, compact: true })} / 30 hari`;
      case "/financial-health":
        return summary.health?.score == null ? undefined : `${summary.health.score}/100`;
      case "/plan":
        return summary.plan ? `${Math.round(summary.plan.percentage)}%` : undefined;
      case "/smart-rules":
        return summary.smartRules.activeCount
          ? `${summary.smartRules.activeCount} aktif`
          : undefined;
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Gambaran besar"
        title="Keuangan"
        description="Pahami uangmu, lalu rencanakan langkah berikutnya."
      />
      <LinkList
        label="Fitur keuangan"
        items={FINANCIAL_ITEMS.map((item) => ({
          ...item,
          description: DESCRIPTIONS[item.href],
          status: status(item.href),
        }))}
      />
    </div>
  );
}
