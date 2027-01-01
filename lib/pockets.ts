import {
  Banknote,
  CreditCard,
  Landmark,
  Smartphone,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import type { AccountType, ApiAccount } from "@/lib/api";
import { CURRENCIES } from "@/lib/constants";

export const POCKET_TYPES: Record<AccountType, { label: string; icon: LucideIcon }> = {
  cash: { label: "Tunai", icon: Banknote },
  bank: { label: "Bank", icon: Landmark },
  e_wallet: { label: "E-wallet", icon: Smartphone },
  credit_card: { label: "Kartu kredit", icon: CreditCard },
  other: { label: "Lainnya", icon: WalletCards },
};

export const POCKET_TYPE_OPTIONS = Object.entries(POCKET_TYPES).map(([value, { label }]) => ({
  value,
  label,
}));

/** The currencies a pocket can hold, per the API. */
export const POCKET_CURRENCY_OPTIONS = ["IDR", "USD", "EUR", "SGD", "MYR", "JPY", "GBP"].map(
  (value) => ({ value, label: value }),
);

export const ROLE_LABELS = {
  owner: "pemilik",
  viewer: "hanya lihat",
  contributor: "bisa mencatat",
} as const;

/** Money in the pocket's own currency, never converted. */
export function pocketMoney(value: number, currency = "IDR"): string {
  const config = CURRENCIES[currency as keyof typeof CURRENCIES];
  return new Intl.NumberFormat(config?.locale ?? "id-ID", {
    style: "currency",
    currency,
    maximumFractionDigits: config?.decimals ?? 2,
  }).format(value);
}

/** What a person expects to read: a card shows the bill, others the balance. */
export const pocketBalance = (pocket: ApiAccount) =>
  pocketMoney(
    pocket.type === "credit_card" ? Math.abs(pocket.balance) : pocket.balance,
    pocket.currency,
  );

const COMPACT = new Intl.NumberFormat("id-ID", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** "21,8 jt" for chart axes, where the currency is already clear. */
export const compactNumber = (value: number) => COMPACT.format(value);
