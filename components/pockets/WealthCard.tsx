"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useMoney } from "@/hooks/useMoney";
import type { ApiAccount, ApiNetWorth } from "@/lib/api";

const currencyName = (code: string) => {
  try {
    return new Intl.DisplayNames("id", { type: "currency" }).of(code) ?? code;
  } catch {
    return code;
  }
};

/** Net worth on top, then what the pockets hold, one line per currency. */
export function WealthCard({
  pockets,
  netWorth,
}: {
  pockets: ApiAccount[];
  netWorth: ApiNetWorth | null;
}) {
  const { money } = useMoney();
  const byCurrency = new Map<string, number>();
  for (const pocket of pockets)
    if (pocket.type !== "credit_card")
      byCurrency.set(pocket.currency, (byCurrency.get(pocket.currency) ?? 0) + pocket.balance);
  const about = netWorth?.approximate ? "±\u00a0" : "";

  return (
    <section
      aria-label="Ringkasan kekayaan"
      className="hero-vault @container rounded-[1.6rem] p-4 dark:border dark:border-border sm:p-5"
    >
      <div className="relative z-[1]">
        {netWorth ? (
          <>
            <Link
              href="/net-worth"
              className="focus-ring -m-1 block rounded-xl p-1"
            >
              <span className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-white/80">Kekayaan bersih</span>
                <span className="flex h-8 shrink-0 items-center gap-0.5 rounded-full bg-white pl-3 pr-1.5 text-xs font-bold text-brand-navy">
                  Rincian <ChevronRight className="h-4 w-4" aria-hidden />
                </span>
              </span>
              <span className="mt-1.5 block break-words text-[clamp(1.25rem,9cqw,2.3rem)] font-black leading-tight tabular-nums">
                {about}
                {money(netWorth.netWorth, netWorth.currency)}
              </span>
            </Link>
            <dl className="mt-4 grid grid-cols-2 gap-2.5">
              {(
                [
                  ["Total aset", netWorth.assets, "text-brand-lime"],
                  ["Utang & kartu", netWorth.liabilities, "text-[#ff9db7]"],
                ] as const
              ).map(([label, value, tone]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-2xl border border-white/15 bg-white/[0.07] px-3 py-2.5"
                >
                  <dt className="text-xs text-white/75">{label}</dt>
                  <dd className={`mt-0.5 break-words text-[15px] font-bold tabular-nums ${tone}`}>
                    {money(value, netWorth.currency)}
                  </dd>
                </div>
              ))}
            </dl>
          </>
        ) : null}
        {byCurrency.size > 0 ? (
          <dl className={netWorth ? "mt-3 border-t border-white/15 pt-2" : undefined}>
            <dt className="sr-only">Saldo di pocket</dt>
            {[...byCurrency].map(([code, total]) => (
              <dd
                key={code}
                className="flex items-baseline justify-between gap-3 py-1 text-sm"
              >
                <span className="min-w-0 truncate text-white/75">
                  {byCurrency.size > 1 ? currencyName(code) : "Saldo semua pocket"}
                </span>
                <span className="shrink-0 font-bold tabular-nums">{money(total, code)}</span>
              </dd>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  );
}
