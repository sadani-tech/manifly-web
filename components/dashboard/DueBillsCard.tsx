"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, ReceiptText } from "lucide-react";
import { shiftMonth } from "@/components/shared/MonthSwitcher";
import { useMoney } from "@/hooks/useMoney";
import { billsApi, type ApiBill } from "@/lib/api";
import { daysFromToday } from "@/lib/listing";
import { monthKey, todayISO } from "@/lib/utils";

const DAYS_AHEAD = 7;

/** Bills that are late or due within a week; hidden when there are none. */
export function DueBillsCard() {
  const { money } = useMoney();
  const [bills, setBills] = useState<ApiBill[]>([]);

  useEffect(() => {
    const month = monthKey(todayISO());
    const week = new Date(Date.parse(todayISO()) + DAYS_AHEAD * 86_400_000)
      .toISOString()
      .slice(0, 7);
    Promise.all([billsApi.month(month), week > month ? billsApi.month(shiftMonth(month, 1)) : null])
      .then((months) =>
        setBills(
          months
            .flatMap((data) => data?.items ?? [])
            .filter((bill) => {
              const days = daysFromToday(bill.dueDate);
              if (bill.status !== "unpaid" || days > DAYS_AHEAD) return false;
              // Recurring entries whose day has come have their own card above.
              return bill.source === "subscription" || days > 0;
            })
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
        ),
      )
      .catch(() => setBills([]));
  }, []);

  if (bills.length === 0) return null;
  const late = bills.filter((bill) => daysFromToday(bill.dueDate) < 0).length;
  const totals = new Map<string, number>();
  for (const bill of bills)
    totals.set(bill.currency, (totals.get(bill.currency) ?? 0) + bill.amount);

  return (
    <Link
      href="/bills"
      className="focus-ring mf-card flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 transition-colors hover:bg-muted/40 sm:px-5"
    >
      <span
        aria-hidden
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-sky text-brand-navy"
      >
        <ReceiptText className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold">
          {bills.length} tagihan {late === bills.length ? "lewat jatuh tempo" : "dalam 7 hari"}
          {late > 0 && late < bills.length ? (
            <span className="text-destructive">, {late} sudah lewat</span>
          ) : null}
        </span>
        <span className="block truncate text-muted-foreground">
          {[...new Set(bills.map((bill) => bill.name))].join(", ")}
        </span>
      </span>
      <span className="shrink-0 text-right text-sm font-bold tabular-nums">
        {[...totals].map(([currency, total]) => (
          <span key={currency} className="block">
            {money(total, currency)}
          </span>
        ))}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
