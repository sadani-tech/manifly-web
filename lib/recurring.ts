import type { ApiRecurring, RecurringFrequency } from "@/lib/api";

export const FREQUENCY_LABELS: Record<RecurringFrequency, string> = {
  daily: "Tiap hari",
  weekly: "Tiap minggu",
  monthly: "Tiap bulan",
  yearly: "Tiap tahun",
};

const TIMES_PER_YEAR: Record<RecurringFrequency, number> = {
  daily: 365,
  weekly: 52,
  monthly: 12,
  yearly: 1,
};

/** Average cost or income per month, whatever the schedule. */
export const monthlyEquivalent = (item: ApiRecurring) =>
  (Number(item.amount) * TIMES_PER_YEAR[item.frequency]) / 12;

const pad = (value: number) => String(value).padStart(2, "0");

/**
 * The run after `date`. Monthly and yearly runs keep the day of the start date,
 * or use the last day of a shorter month (31 Jan, 28 Feb, 31 Mar).
 */
export function nextRun(date: string, item: Pick<ApiRecurring, "frequency" | "startDate">): string {
  const [year, month, day] = date.slice(0, 10).split("-").map(Number);
  if (item.frequency === "daily" || item.frequency === "weekly") {
    const step = item.frequency === "daily" ? 1 : 7;
    return new Date(Date.UTC(year, month - 1, day + step)).toISOString().slice(0, 10);
  }
  const months = year * 12 + (month - 1) + (item.frequency === "monthly" ? 1 : 12);
  const nextYear = Math.floor(months / 12);
  const nextMonth = (months % 12) + 1;
  const lastDay = new Date(Date.UTC(nextYear, nextMonth, 0)).getUTCDate();
  const startDay = Number(item.startDate.slice(8, 10));
  return `${nextYear}-${pad(nextMonth)}-${pad(Math.min(startDay, lastDay))}`;
}

/** Runs up to today that are not recorded yet. */
export function missedRuns(
  item: Pick<ApiRecurring, "isActive" | "nextRunDate" | "endDate" | "frequency" | "startDate">,
  today: string,
): string[] {
  const runs: string[] = [];
  if (!item.isActive) return runs;
  let run = item.nextRunDate.slice(0, 10);
  while (run <= today && (!item.endDate || run <= item.endDate.slice(0, 10))) {
    runs.push(run);
    run = nextRun(run, item);
  }
  return runs;
}

/** Same id for the same run, so the server never records it twice. */
export async function runId(itemId: string, run: string): Promise<string> {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${itemId}:${run}`)),
  ).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [8, 12, 16, 20, 32]
    .map((end, index, ends) => hex.slice(ends[index - 1] ?? 0, end))
    .join("-");
}
