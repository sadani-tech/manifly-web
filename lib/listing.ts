import { todayISO } from "@/lib/utils";

/** Lowercase and strip accents so "Café" matches "cafe". */
export function normalizeText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Read a search word as money the way people type it: "15000", "15.000",
 * "15rb", "1,5jt". Returns null for anything that is not a plain amount.
 */
export function amountFromQuery(word: string): number | null {
  const match = word
    .toLowerCase()
    .match(/^(?:rp\.?)?(\d[\d.,]*)(rb|ribu|k|jt|juta)?$/);
  if (!match) return null;
  const [, digits, unit] = match;
  if (!unit) return Number(digits.replace(/[.,]/g, "")) || null;
  const base = Number(digits.replace(",", "."));
  if (!Number.isFinite(base)) return null;
  return Math.round(base * (/^(jt|juta)$/.test(unit) ? 1_000_000 : 1_000));
}

/**
 * Every word must appear in at least one text field, or equal the amount.
 * Word order never matters, so "indomaret kantor" finds a note plus a tag.
 */
export function matchesQuery(
  query: string | undefined,
  fields: Array<string | null | undefined>,
  amount?: number,
): boolean {
  const words = normalizeText(query ?? "").split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = normalizeText(fields.filter(Boolean).join(" "));
  return words.every(
    (word) =>
      haystack.includes(word) ||
      (amount !== undefined && amountFromQuery(word) === Number(amount)),
  );
}

const DAY_MS = 86_400_000;

/** Whole days from today to a YYYY-MM-DD date (negative when it has passed). */
export function daysFromToday(iso: string, today = todayISO()): number {
  return Math.round(
    (Date.parse(iso.slice(0, 10)) - Date.parse(today)) / DAY_MS,
  );
}

/** "Hari ini", "Kemarin", "Besok", "3 hari lagi", "Lewat 5 hari". */
export function relativeDay(iso: string): string {
  const days = daysFromToday(iso);
  if (days === 0) return "Hari ini";
  if (days === 1) return "Besok";
  if (days === -1) return "Kemarin";
  return days > 0 ? `${days} hari lagi` : `Lewat ${-days} hari`;
}

/**
 * Show a date. A plain YYYY-MM-DD is a calendar day and must not shift with the
 * timezone; a full timestamp is shown in the reader's own timezone.
 */
export function formatDay(
  iso: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    year: "numeric",
  },
): string {
  const date = new Date(iso.length > 10 ? iso : `${iso}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString("id-ID", options);
}

/** Heading for a day in a grouped list: "Hari ini", "Kemarin", "Sen, 28 Des". */
export function dayHeading(iso: string): string {
  const days = daysFromToday(iso);
  if (days === 0) return "Hari ini";
  if (days === -1) return "Kemarin";
  const sameYear = iso.slice(0, 4) === todayISO().slice(0, 4);
  return formatDay(iso, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export type PeriodKey = "today" | "week" | "month" | "lastMonth";

export const PERIODS: ReadonlyArray<{ key: PeriodKey; label: string }> = [
  { key: "month", label: "Bulan ini" },
  { key: "lastMonth", label: "Bulan lalu" },
  { key: "week", label: "7 hari" },
  { key: "today", label: "Hari ini" },
];

function localISO(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${String(date.getDate()).padStart(2, "0")}`;
}

export function periodRange(key: PeriodKey, now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const range: Record<PeriodKey, [Date, Date]> = {
    today: [now, now],
    week: [new Date(year, month, day - 6), now],
    month: [new Date(year, month, 1), new Date(year, month + 1, 0)],
    lastMonth: [new Date(year, month - 1, 1), new Date(year, month, 0)],
  };
  const [from, to] = range[key];
  return { dateFrom: localISO(from), dateTo: localISO(to) };
}

/** Which preset a date range corresponds to, if any. */
export function activePeriod(
  dateFrom?: string,
  dateTo?: string,
): PeriodKey | null {
  if (!dateFrom || !dateTo) return null;
  return (
    PERIODS.find(({ key }) => {
      const range = periodRange(key);
      return range.dateFrom === dateFrom && range.dateTo === dateTo;
    })?.key ?? null
  );
}

/** Tags are stored with and without "#"; always show one. */
export function tagLabel(tag: string): string {
  return `#${tag.replace(/^#+/, "")}`;
}
