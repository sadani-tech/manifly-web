import type { ApiBill } from "@/lib/api";
import { assignColors, BRIGHT_COLORS, NAVY_CARD, type CardColor } from "@/lib/cardColors";
import { formatDay, relativeDay } from "@/lib/listing";
import { monthKey, todayISO } from "@/lib/utils";

export const billKey = (bill: ApiBill) => `${bill.sourceId}:${bill.dueDate}`;

export const isOverdue = (bill: ApiBill, today = todayISO()) =>
  bill.status === "unpaid" && bill.dueDate < today;

/** What a person needs to know at a glance: done, or how long there is left. */
export function billStatus(bill: ApiBill): string {
  if (bill.status === "paid") return "Lunas";
  if (bill.status === "skipped") return "Dilewati";
  // "44 hari lagi" says little; further away the date itself is clearer.
  return monthKey(bill.dueDate) > monthKey(todayISO())
    ? formatDay(bill.dueDate, { day: "numeric", month: "short" })
    : relativeDay(bill.dueDate);
}

/** One color per bill, whatever the order on screen; settled bills turn black. */
export function billColors(bills: ApiBill[]): (bill: ApiBill) => CardColor {
  const byDate = [...bills].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name, "id"),
  );
  const colors = assignColors(
    byDate.map((bill) => ({ id: bill.sourceId, color: bill.color })),
    BRIGHT_COLORS,
  );
  return (bill) =>
    bill.status === "unpaid" ? (colors.get(bill.sourceId) ?? NAVY_CARD) : NAVY_CARD;
}
