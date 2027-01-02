"use client";

import { useMemo, useState } from "react";
import { eachDayOfInterval, endOfMonth, endOfWeek, format, parseISO, startOfWeek } from "date-fns";
import { BillStack } from "@/components/bills/BillStack";
import type { ApiBill } from "@/lib/api";
import { billKey } from "@/lib/bills";
import type { CardColor } from "@/lib/cardColors";
import { formatDay } from "@/lib/listing";
import { cn, todayISO } from "@/lib/utils";

const WEEKDAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const DOTS = 3;

interface BillCalendarProps {
  month: string;
  bills: ApiBill[];
  colorOf: (bill: ApiBill) => CardColor;
  onOpen: (bill: ApiBill) => void;
}

/** The month as a calendar; tapping a day lists its bills underneath. */
export function BillCalendar({ month, bills, colorOf, onOpen }: BillCalendarProps) {
  const today = todayISO();
  const byDay = useMemo(() => {
    const days = new Map<string, ApiBill[]>();
    for (const bill of bills) days.set(bill.dueDate, [...(days.get(bill.dueDate) ?? []), bill]);
    return days;
  }, [bills]);
  const days = useMemo(() => {
    const first = parseISO(`${month}-01`);
    return eachDayOfInterval({
      start: startOfWeek(first, { weekStartsOn: 1 }),
      end: endOfWeek(endOfMonth(first), { weekStartsOn: 1 }),
    }).map((day) => format(day, "yyyy-MM-dd"));
  }, [month]);

  // Start on the day that matters most: the next open bill, else the first one.
  const [chosen, setChosen] = useState<string | null>(null);
  const suggested =
    bills.filter((bill) => bill.status === "unpaid").map((bill) => bill.dueDate).sort()[0] ??
    [...byDay.keys()].sort()[0];
  const selected = chosen?.startsWith(month) ? chosen : suggested;
  const listed = selected ? (byDay.get(selected) ?? []) : [];

  return (
    <div className="space-y-4">
      <div className="mf-card rounded-2xl border border-border bg-card p-2.5 sm:p-4">
        <div aria-hidden className="grid grid-cols-7 gap-1 pb-1">
          {WEEKDAYS.map((day) => (
            <span
              key={day}
              className="text-center text-[11px] font-bold uppercase tracking-wide text-muted-foreground"
            >
              {day}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {days.map((day) => {
            const items = byDay.get(day) ?? [];
            const open = items.filter((bill) => bill.status === "unpaid").length;
            const active = day === selected;
            if (!day.startsWith(month)) return <span key={day} aria-hidden />;
            return (
              <button
                key={day}
                type="button"
                aria-pressed={active}
                aria-label={`${formatDay(day, { day: "numeric", month: "long" })}, ${
                  items.length
                    ? `${items.length} tagihan, ${open} belum lunas`
                    : "tidak ada tagihan"
                }`}
                onClick={() => setChosen(day)}
                className={cn(
                  "focus-ring flex min-h-12 flex-col items-center gap-1 rounded-xl border pt-1.5 text-sm tabular-nums transition-colors sm:min-h-16",
                  active
                    ? "border-foreground bg-accent font-bold text-accent-foreground"
                    : "border-transparent hover:bg-muted/60",
                  !active && items.length > 0 && "bg-muted/60 font-bold",
                  !active && items.length === 0 && "text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "flex h-6 min-w-6 items-center justify-center rounded-full px-1",
                    day === today && "bg-brand-navy text-white dark:bg-brand-lime dark:text-brand-navy",
                  )}
                >
                  {Number(day.slice(8))}
                </span>
                <span aria-hidden className="flex h-2.5 items-center gap-0.5">
                  {items.slice(0, DOTS).map((bill) => (
                    <span
                      key={billKey(bill)}
                      className={cn(
                        "h-2 w-2 rounded-full ring-1 ring-black/25 dark:ring-white/40",
                        bill.status !== "unpaid" && "opacity-45",
                      )}
                      style={{ backgroundColor: colorOf(bill).value }}
                    />
                  ))}
                  {items.length > DOTS ? (
                    <span className="text-[10px] font-bold leading-none">
                      +{items.length - DOTS}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      {selected ? (
        <section aria-live="polite" aria-label="Tagihan di tanggal terpilih">
          <h3 className="mb-2 text-sm font-bold">
            {formatDay(selected, { weekday: "long", day: "numeric", month: "long" })}
          </h3>
          {listed.length > 0 ? (
            <BillStack
              bills={listed}
              label="Tagihan di tanggal terpilih"
              colorOf={colorOf}
              onOpen={onOpen}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Tidak ada tagihan di tanggal ini.</p>
          )}
        </section>
      ) : null}
    </div>
  );
}
