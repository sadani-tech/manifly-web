"use client";

import { useCallback } from "react";
import type { ApiAccount } from "@/lib/api";
import { CURRENCIES } from "@/lib/constants";
import { pocketBalance, pocketMoney } from "@/lib/pockets";
import type { CurrencyCode } from "@/lib/types";
import { maskedMoney } from "@/lib/utils";
import { useUIStore } from "@/store/uiStore";

/**
 * Money in its own currency, never converted, that follows the "hide amounts"
 * button. Use this to show a figure; `useCurrency` converts as well.
 */
export function useMoney() {
  const hidden = useUIStore((state) => state.hideAmounts);
  const money = useCallback(
    (value: number, currency = "IDR") =>
      hidden ? maskedMoney(CURRENCIES[currency as CurrencyCode]) : pocketMoney(value, currency),
    [hidden],
  );
  const balance = useCallback(
    (pocket: ApiAccount) =>
      hidden ? maskedMoney(CURRENCIES[pocket.currency as CurrencyCode]) : pocketBalance(pocket),
    [hidden],
  );
  return { money, balance, hidden };
}
