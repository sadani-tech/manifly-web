"use client";

import Link from "next/link";
import { EntryIcon } from "@/components/transactions/EntryIcon";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories } from "@/hooks/useCategories";
import { useCurrency } from "@/hooks/useCurrency";
import {
  entryLabel,
  entryTitle,
  isManagedEntry,
  useTransactions,
} from "@/hooks/useTransactions";
import { dayHeading } from "@/lib/listing";
import { cn } from "@/lib/utils";
import { useTransactionStore } from "@/store/transactionStore";

const VISIBLE_ROWS = 5;

/** Latest entries; each opens its edit form on the transactions page. */
export const RecentTransactions: React.FC = () => {
  const { transactions } = useTransactions();
  const { getCategory } = useCategories();
  const { fmtSigned } = useCurrency();
  const hasLoaded = useTransactionStore((state) => state.hasLoaded);

  if (!hasLoaded)
    return (
      <div role="status" aria-label="Memuat transaksi" className="space-y-2">
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-12" />
        ))}
      </div>
    );

  if (transactions.length === 0)
    return (
      <p className="rounded-xl bg-muted/50 px-4 py-8 text-center text-sm text-muted-foreground">
        Belum ada transaksi. Ketik yang pertama di kolom Catat cepat.
      </p>
    );

  return (
    <ul className="-mx-2">
      {transactions.slice(0, VISIBLE_ROWS).map((tx) => {
        const category = getCategory(tx.categoryId);
        const label = entryLabel(tx, category?.name);
        const managed = isManagedEntry(tx);
        return (
          <li key={tx.id}>
            <Link
              href={managed ? "/transactions" : `/transactions?edit=${tx.id}`}
              className="focus-ring flex min-h-14 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/60"
            >
              <EntryIcon tx={tx} category={category} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {entryTitle(tx, category?.name)}
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {tx.notes ? `${label} · ` : ""}
                  {dayHeading(tx.date)}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 text-sm font-bold tabular-nums",
                  managed
                    ? "text-muted-foreground"
                    : tx.type === "income"
                      ? "text-income"
                      : "text-expense",
                )}
              >
                {fmtSigned(tx.amount, tx.type, tx.currency ?? undefined)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
};
