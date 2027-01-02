"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/hooks/useCurrency";
import { NumericTransition } from "@/components/motion/NumericTransition";
import type { CurrencyCode } from "@/lib/types";

type Tone = "income" | "expense";

interface SummaryCardProps {
  label: string;
  amount: number;
  tone: Tone;
  icon: React.ReactNode;
  hint?: React.ReactNode;
  /** Currency `amount` is denominated in; converted for display if different. */
  from?: CurrencyCode;
  href: string;
  onClick?: () => void;
  loading?: boolean;
}

const SURFACE: Record<Tone, string> = {
  income: "border-brand-navy/20 bg-brand-lime text-brand-navy",
  expense: "border-white/10 bg-brand-navy text-white",
};

const ICON: Record<Tone, string> = {
  income: "bg-brand-navy text-brand-lime",
  expense: "bg-brand-lime text-brand-navy",
};

/** One money figure that opens the matching list of transactions. */
export const SummaryCard: React.FC<SummaryCardProps> = ({
  label,
  amount,
  tone,
  icon,
  hint,
  from,
  href,
  onClick,
  loading,
}) => {
  const { fmt } = useCurrency();
  const format = React.useCallback(
    (value: number) => fmt(value, { from }),
    [fmt, from],
  );
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        "focus-ring interactive-lift flex min-w-0 flex-col justify-between gap-3 rounded-2xl border p-4 sm:p-5",
        SURFACE[tone],
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold opacity-75">{label}</span>
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
            ICON[tone],
          )}
        >
          {icon}
        </span>
      </span>
      <span className="min-w-0">
        <span
          data-numeric
          className="display-number block break-words text-[clamp(1.1rem,5vw,1.65rem)] font-black leading-tight"
        >
          {loading ? (
            <span className="block h-[1.25em] w-3/4 animate-pulse rounded-lg bg-current opacity-15" />
          ) : (
            <NumericTransition value={amount} format={format} />
          )}
        </span>
        {hint && !loading ? <span className="mt-1 block text-xs opacity-65">{hint}</span> : null}
      </span>
    </Link>
  );
};
