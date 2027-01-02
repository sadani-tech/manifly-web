import type { Category, CurrencyCode, CurrencyConfig } from "@/lib/types";

export const CURRENCIES: Record<CurrencyCode, CurrencyConfig> = {
  IDR: { code: "IDR", symbol: "Rp", locale: "id-ID", decimals: 0 },
  USD: { code: "USD", symbol: "$", locale: "en-US", decimals: 2 },
  EUR: { code: "EUR", symbol: "€", locale: "de-DE", decimals: 2 },
  SGD: { code: "SGD", symbol: "S$", locale: "en-SG", decimals: 2 },
  MYR: { code: "MYR", symbol: "RM", locale: "ms-MY", decimals: 2 },
  JPY: { code: "JPY", symbol: "¥", locale: "ja-JP", decimals: 0 },
  GBP: { code: "GBP", symbol: "£", locale: "en-GB", decimals: 2 },
};

export const DEFAULT_CURRENCY: CurrencyCode = "IDR";

// Storage keys for the localStorage persistence layer.
export const STORAGE_KEYS = {
  transactions: "manifly:transactions",
  categories: "manifly:categories",
  ui: "manifly:ui",
  seeded: "manifly:seeded",
} as const;

// Color palette used for default categories. Picked for good contrast in
// both light and dark mode.
export const CATEGORY_COLORS = [
  "#10b981", // emerald
  "#ef4444", // red
  "#3b82f6", // blue
  "#f59e0b", // amber
  "#8b5cf6", // violet
  "#ec4899", // pink
  "#14b8a6", // teal
  "#f97316", // orange
  "#6366f1", // indigo
  "#84cc16", // lime
  "#06b6d4", // cyan
  "#a855f7", // purple
] as const;

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: "cat-salary",
    code: "salary",
    name: "Salary",
    color: "#10b981",
    icon: "Briefcase",
    type: "income",
    isDefault: true,
  },
  {
    id: "cat-investment",
    code: "investment",
    name: "Investment",
    color: "#06b6d4",
    icon: "TrendingUp",
    type: "both",
    isDefault: true,
  },
  {
    id: "cat-trading",
    code: "trading",
    name: "Trading",
    color: "#6366f1",
    icon: "ChartCandlestick",
    type: "both",
    isDefault: true,
  },
  {
    id: "cat-food",
    code: "food",
    name: "Food",
    color: "#f97316",
    icon: "Utensils",
    type: "expense",
    isDefault: true,
  },
  {
    id: "cat-transport",
    code: "transport",
    name: "Transport",
    color: "#3b82f6",
    icon: "Car",
    type: "expense",
    isDefault: true,
  },
  {
    id: "cat-entertainment",
    code: "entertainment",
    name: "Entertainment",
    color: "#8b5cf6",
    icon: "Film",
    type: "expense",
    isDefault: true,
  },
  {
    id: "cat-health",
    code: "health",
    name: "Health",
    color: "#ec4899",
    icon: "HeartPulse",
    type: "expense",
    isDefault: true,
  },
  {
    id: "cat-shopping",
    code: "shopping",
    name: "Shopping",
    color: "#a855f7",
    icon: "ShoppingBag",
    type: "expense",
    isDefault: true,
  },
  {
    id: "cat-bills",
    code: "bills",
    name: "Bills",
    color: "#ef4444",
    icon: "Receipt",
    type: "expense",
    isDefault: true,
  },
  {
    id: "cat-other",
    code: "other",
    name: "Other",
    color: "#64748b",
    icon: "Tag",
    type: "both",
    isDefault: true,
  },
];

/**
 * App navigation. The sidebar and the phone menu both render these groups, so
 * every destination has one name, one icon and one place.
 */
export const DAILY_ITEMS = [
  { href: "/dashboard", label: "Beranda", icon: "LayoutDashboard" },
  { href: "/transactions", label: "Transaksi", icon: "ArrowLeftRight" },
  { href: "/budget", label: "Budget", icon: "PiggyBank" },
  { href: "/bills", label: "Tagihan", icon: "ReceiptText" },
  { href: "/recurring", label: "Rutin", icon: "Repeat" },
  { href: "/debts", label: "Utang", icon: "HandCoins" },
] as const;

export const FINANCIAL_ITEMS = [
  { href: "/analytics", label: "Analitik", icon: "BarChart3" },
  { href: "/financial-health", label: "Kesehatan", icon: "HeartPulse" },
  { href: "/plan", label: "Rencana", icon: "Target" },
  { href: "/net-worth", label: "Kekayaan bersih", icon: "Landmark" },
  { href: "/smart-rules", label: "Aturan otomatis", icon: "WandSparkles" },
] as const;

export const MANAGE_ITEMS = [
  { href: "/pockets", label: "Pocket", icon: "WalletCards" },
  { href: "/categories", label: "Kategori", icon: "Tags" },
  { href: "/import", label: "Impor & struk", icon: "ScanLine" },
] as const;

export const SUPPORT_ITEMS = [
  { href: "/help", label: "Bantuan", icon: "CircleHelp" },
  { href: "/settings", label: "Pengaturan", icon: "Settings" },
] as const;

export const SETTINGS_ITEMS = [
  { href: "/settings/profile", label: "Profil", icon: "UserCircle" },
  { href: "/settings/whatsapp", label: "WhatsApp", icon: "MessageSquare" },
  { href: "/settings/notifications", label: "Notifikasi", icon: "Bell" },
  { href: "/settings/membership", label: "Membership", icon: "Crown" },
  { href: "/settings/shared-wallet", label: "Pocket bersama", icon: "Users" },
  { href: "/settings/backup", label: "Cadangan data", icon: "DatabaseBackup" },
] as const;

export const HELP_ITEMS = [
  { href: "/help", label: "Panduan", icon: "CircleHelp" },
  { href: "/feedback", label: "Kritik & saran", icon: "MessageCircleMore" },
] as const;

/** Every in-app destination with its name, for titles and route checks. */
export const ALL_NAV_ITEMS: ReadonlyArray<{ href: string; label: string }> = [
  ...DAILY_ITEMS,
  ...FINANCIAL_ITEMS,
  ...MANAGE_ITEMS,
  ...SETTINGS_ITEMS,
  ...HELP_ITEMS,
  ...SUPPORT_ITEMS,
  { href: "/financial", label: "Keuangan" },
];
