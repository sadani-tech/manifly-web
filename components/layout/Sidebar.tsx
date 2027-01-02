"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  DAILY_ITEMS,
  FINANCIAL_ITEMS,
  HELP_ITEMS,
  MANAGE_ITEMS,
  SETTINGS_ITEMS,
  SUPPORT_ITEMS,
} from "@/lib/constants";
import { BrandMark } from "@/components/shared/Logo";
import { isActivePath, NAV_ICONS, type NavItem } from "@/components/layout/navIcons";
import { useRecordAction } from "@/hooks/useRecordAction";
import { v2Flags } from "@/lib/featureFlags";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/store/uiStore";

export const Sidebar: React.FC = () => {
  const pathname = usePathname();
  const { sidebarCollapsed: collapsed, toggleSidebar } = useUIStore();
  const { record } = useRecordAction("fab");

  // Settings and help keep their sub-pages one click away while you are there.
  const subItems: Record<string, readonly NavItem[]> = {
    "/settings": SETTINGS_ITEMS,
    "/help": HELP_ITEMS.filter((item) => item.href !== "/feedback" || v2Flags.feedback),
  };
  const inSection = (href: string) =>
    isActivePath(pathname, href) || (href === "/help" && pathname === "/feedback");

  const renderItem = (item: NavItem) => {
    const Icon = NAV_ICONS[item.icon];
    const active = inSection(item.href);
    const children = subItems[item.href];
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          title={collapsed ? item.label : undefined}
          aria-label={collapsed ? item.label : undefined}
          aria-current={pathname === item.href ? "page" : undefined}
          className={cn(
            "focus-ring group flex min-h-8 items-center gap-3 rounded-xl px-2.5 py-0.5 text-sm font-medium transition-colors",
            collapsed && "justify-center px-0",
            active
              ? "bg-white/14 font-bold text-white"
              : "text-white/65 hover:bg-white/8 hover:text-white",
          )}
        >
          <span
            className={cn(
              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors",
              active ? "bg-brand-lime text-brand-navy" : "text-white/70 group-hover:text-white",
            )}
          >
            <Icon className="h-4 w-4" />
          </span>
          {collapsed ? null : item.label}
        </Link>
        {!collapsed && children && active ? (
          <ul className="my-1 ml-6 space-y-0.5 border-l border-white/15 pl-3">
            {children.map((child) => {
              const childActive = isActivePath(pathname, child.href);
              return (
                <li key={child.href}>
                  <Link
                    href={child.href}
                    aria-current={childActive ? "page" : undefined}
                    className={cn(
                      "focus-ring flex min-h-8 items-center rounded-lg px-2.5 text-[13px] transition-colors",
                      childActive
                        ? "bg-white/12 font-semibold text-white"
                        : "text-white/55 hover:bg-white/8 hover:text-white",
                    )}
                  >
                    {child.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </li>
    );
  };

  const groupLabel = (label: string, href?: string) =>
    collapsed ? (
      <div aria-hidden className="mx-3 my-2.5 h-px bg-white/12" />
    ) : href ? (
      <Link
        href={href}
        aria-current={pathname === href ? "page" : undefined}
        className={cn(
          "focus-ring group mb-0.5 mt-2.5 flex min-h-7 items-center justify-between rounded-lg px-2.5 text-[11px] font-bold uppercase tracking-[0.14em] transition-colors hover:text-white",
          pathname === href ? "text-brand-lime" : "text-white/40",
        )}
      >
        {label}
        <ChevronRight className="h-3.5 w-3.5 opacity-60 transition-transform group-hover:translate-x-0.5" />
      </Link>
    ) : (
      <p className="mb-0.5 mt-2.5 flex min-h-7 items-center px-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white/40">
        {label}
      </p>
    );

  return (
    <aside
      className={cn(
        "z-30 hidden overflow-hidden bg-brand-navy text-white shadow-[12px_0_38px_rgba(0,0,0,.16)] transition-all duration-300 md:fixed md:inset-y-0 md:flex md:flex-col",
        collapsed ? "md:w-[4.5rem]" : "md:w-[17rem]",
      )}
    >
      <div className="flex h-[4.75rem] shrink-0 items-center overflow-hidden border-b border-white/12 px-4">
        <BrandMark size={40} decorative />
        {collapsed ? null : (
          <div className="ml-3 flex flex-col">
            <span className="text-[15px] font-bold leading-none tracking-[-0.02em]">
              Manifly
            </span>
            <span className="mt-1 whitespace-nowrap text-[10px] font-medium text-white/55">
              Biar uang nggak asal terbang.
            </span>
          </div>
        )}
      </div>

      <div className="shrink-0 px-3 pt-4">
        <button
          type="button"
          onClick={record}
          title={collapsed ? "Catat cepat" : undefined}
          aria-label="Catat cepat"
          className="focus-ring flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-lime text-sm font-bold text-brand-navy transition-[filter,transform] hover:brightness-105 active:scale-[0.98]"
        >
          <Plus className="h-5 w-5" /> {collapsed ? null : "Catat cepat"}
        </button>
      </div>

      <nav aria-label="Navigasi utama" className="flex-1 overflow-y-auto px-3 py-3">
        <ul className="space-y-0.5">{DAILY_ITEMS.map(renderItem)}</ul>
        {v2Flags.financialNavigation ? (
          <>
            {groupLabel("Keuangan", "/financial")}
            <ul className="space-y-0.5">{FINANCIAL_ITEMS.map(renderItem)}</ul>
          </>
        ) : null}
        {groupLabel("Kelola")}
        <ul className="space-y-0.5">{MANAGE_ITEMS.map(renderItem)}</ul>
        <div aria-hidden className="mx-2.5 my-2 h-px bg-white/12" />
        <ul className="space-y-0.5">
          {SUPPORT_ITEMS.filter((item) => item.href !== "/help" || v2Flags.help).map(renderItem)}
        </ul>
      </nav>

      <div className="shrink-0 border-t border-white/12 px-3 py-2">
        <button
          type="button"
          onClick={toggleSidebar}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Lebarkan navigasi" : "Ciutkan navigasi"}
          title={collapsed ? "Lebarkan navigasi" : undefined}
          className={cn(
            "focus-ring flex min-h-9 w-full items-center gap-2 rounded-xl px-2.5 text-xs text-white/55 transition-colors hover:bg-white/10 hover:text-white",
            collapsed && "justify-center",
          )}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" />
          ) : (
            <>
              <ChevronLeft className="h-4 w-4" /> Ciutkan navigasi
            </>
          )}
        </button>
      </div>
    </aside>
  );
};
