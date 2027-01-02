"use client";

import { addMonths, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/listing";

/** Move a YYYY-MM month forward or back. */
export const shiftMonth = (month: string, by: number) =>
  format(addMonths(parseISO(`${month}-01`), by), "yyyy-MM");

export const monthName = (month: string) =>
  formatDay(`${month}-01`, { month: "long", year: "numeric" });

/** Previous month, the month in view, next month. */
export function MonthSwitcher({
  month,
  onChange,
}: {
  month: string;
  onChange: (month: string) => void;
}) {
  return (
    <div className="flex items-center">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Bulan sebelumnya"
        onClick={() => onChange(shiftMonth(month, -1))}
      >
        <ChevronLeft className="h-5 w-5" />
      </Button>
      <h2 className="min-w-32 text-center text-base font-bold capitalize" aria-live="polite">
        {monthName(month)}
      </h2>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Bulan berikutnya"
        onClick={() => onChange(shiftMonth(month, 1))}
      >
        <ChevronRight className="h-5 w-5" />
      </Button>
    </div>
  );
}
