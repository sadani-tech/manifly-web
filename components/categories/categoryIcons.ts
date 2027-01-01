import {
  Banknote,
  Book,
  Briefcase,
  Car,
  ChartCandlestick,
  Coffee,
  CreditCard,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  Heart,
  HeartPulse,
  Home,
  MoreHorizontal,
  Music,
  Phone,
  PiggyBank,
  Plane,
  Receipt,
  Shirt,
  ShoppingBag,
  Tag,
  TrendingUp,
  UtensilsCrossed,
  Wallet,
  Wifi,
  type LucideIcon,
} from "lucide-react";

/** Icons a category can use; `name` is what the API stores. */
export const CATEGORY_ICONS: ReadonlyArray<{
  name: string;
  label: string;
  icon: LucideIcon;
}> = [
  { name: "Banknote", label: "Uang", icon: Banknote },
  { name: "Wallet", label: "Dompet", icon: Wallet },
  { name: "Briefcase", label: "Pekerjaan", icon: Briefcase },
  { name: "TrendingUp", label: "Investasi", icon: TrendingUp },
  { name: "ChartCandlestick", label: "Trading", icon: ChartCandlestick },
  { name: "UtensilsCrossed", label: "Makan", icon: UtensilsCrossed },
  { name: "Car", label: "Mobil", icon: Car },
  { name: "Film", label: "Film", icon: Film },
  { name: "Heart", label: "Kesehatan", icon: Heart },
  { name: "HeartPulse", label: "Medis", icon: HeartPulse },
  { name: "ShoppingBag", label: "Belanja", icon: ShoppingBag },
  { name: "Receipt", label: "Tagihan", icon: Receipt },
  { name: "Tag", label: "Label", icon: Tag },
  { name: "Coffee", label: "Kopi", icon: Coffee },
  { name: "Shirt", label: "Pakaian", icon: Shirt },
  { name: "GraduationCap", label: "Pendidikan", icon: GraduationCap },
  { name: "Plane", label: "Perjalanan", icon: Plane },
  { name: "Home", label: "Rumah", icon: Home },
  { name: "Phone", label: "Telepon", icon: Phone },
  { name: "Wifi", label: "Internet", icon: Wifi },
  { name: "Gift", label: "Hadiah", icon: Gift },
  { name: "Dumbbell", label: "Olahraga", icon: Dumbbell },
  { name: "Book", label: "Buku", icon: Book },
  { name: "Music", label: "Musik", icon: Music },
  { name: "Gamepad2", label: "Gim", icon: Gamepad2 },
  { name: "Fuel", label: "Bahan bakar", icon: Fuel },
  { name: "PiggyBank", label: "Tabungan", icon: PiggyBank },
  { name: "CreditCard", label: "Kartu", icon: CreditCard },
  { name: "MoreHorizontal", label: "Lainnya", icon: MoreHorizontal },
];

// Older categories were saved with this name.
const ALIASES: Record<string, string> = { Utensils: "UtensilsCrossed" };

const BY_NAME = new Map(CATEGORY_ICONS.map(({ name, icon }) => [name, icon]));

export const categoryIcon = (name?: string | null): LucideIcon =>
  BY_NAME.get(ALIASES[name ?? ""] ?? name ?? "") ?? Tag;
