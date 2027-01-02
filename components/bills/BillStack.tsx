"use client";

import type { ApiBill } from "@/lib/api";
import { billKey, billStatus, isOverdue } from "@/lib/bills";
import { cardSurface, type CardColor } from "@/lib/cardColors";
import { formatDay } from "@/lib/listing";
import { cn } from "@/lib/utils";
import { useMoney } from "@/hooks/useMoney";

interface BillStackProps {
  bills: ApiBill[];
  label: string;
  colorOf: (bill: ApiBill) => CardColor;
  onOpen: (bill: ApiBill) => void;
}

/** Bills as a stack of cards: each card covers the foot of the one before it. */
export function BillStack({ bills, label, colorOf, onOpen }: BillStackProps) {
  const { money } = useMoney();
  return (
    <ul aria-label={label}>
      {bills.map((bill) => {
        const color = colorOf(bill);
        const settled = bill.status !== "unpaid";
        return (
          <li key={billKey(bill)} className="group/bill -mb-5 last:mb-0">
            <button
              type="button"
              onClick={() => onOpen(bill)}
              style={cardSurface(color)}
              className={cn(
                "focus-ring relative flex w-full items-center gap-3 rounded-[1.35rem] border border-black/15 px-4 pb-8 pt-3.5 text-left transition-transform duration-200 group-last/bill:pb-3.5 dark:border-white/15",
                "shadow-[0_-6px_16px_rgba(0,0,0,.12)] hover:-translate-y-1 focus-visible:z-[1] motion-reduce:transition-none motion-reduce:hover:translate-y-0",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-black uppercase",
                  settled ? "bg-white/15 text-white/80" : "bg-white text-brand-navy",
                )}
              >
                {[...bill.name.trim()][0] ?? "?"}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={cn(
                    "block truncate text-[15px] font-bold leading-snug",
                    settled && "text-white/85",
                  )}
                >
                  {bill.name}
                </span>
                <span className="mt-0.5 block truncate text-xs opacity-85">
                  {[
                    bill.category?.name,
                    formatDay(bill.dueDate, { day: "numeric", month: "short" }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span
                  className={cn(
                    "text-[15px] font-bold leading-snug tabular-nums",
                    settled && "text-white/85",
                    bill.status === "skipped" && "line-through",
                  )}
                >
                  {money(bill.amount, bill.currency)}
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-semibold",
                    bill.status === "paid"
                      ? "bg-brand-lime text-brand-navy"
                      : isOverdue(bill)
                        ? "bg-white text-[#b3214b]"
                        : "bg-brand-navy text-white",
                  )}
                >
                  {billStatus(bill)}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
