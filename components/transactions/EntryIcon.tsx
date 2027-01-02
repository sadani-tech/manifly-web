import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight } from "lucide-react";
import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { isManagedEntry } from "@/hooks/useTransactions";
import type { Category, Transaction } from "@/lib/types";

/** The category's icon, or the direction when an entry has no category. */
export function EntryIcon({ tx, category }: { tx: Transaction; category?: Category }) {
  if (category && !isManagedEntry(tx)) return <CategoryIcon category={category} />;
  const Icon = isManagedEntry(tx)
    ? ArrowRightLeft
    : tx.type === "income"
      ? ArrowDownLeft
      : ArrowUpRight;
  return (
    <span
      aria-hidden
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}
