import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  CircleHelp,
  Crown,
  DatabaseBackup,
  HandCoins,
  HeartPulse,
  Landmark,
  LayoutDashboard,
  MessageCircleMore,
  MessageSquare,
  PiggyBank,
  ReceiptText,
  Repeat,
  ScanLine,
  Settings,
  Tags,
  Target,
  UserCircle,
  Users,
  WalletCards,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";

/** Icons for the navigation entries in `lib/constants`. */
export const NAV_ICONS: Record<string, LucideIcon> = {
  ArrowLeftRight,
  BarChart3,
  Bell,
  CircleHelp,
  Crown,
  DatabaseBackup,
  HandCoins,
  HeartPulse,
  Landmark,
  LayoutDashboard,
  MessageCircleMore,
  MessageSquare,
  PiggyBank,
  ReceiptText,
  Repeat,
  ScanLine,
  Settings,
  Tags,
  Target,
  UserCircle,
  Users,
  WalletCards,
  WandSparkles,
};

export interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: string;
}

export const isActivePath = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);
