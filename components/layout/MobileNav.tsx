"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal, Plus, X } from "lucide-react";
import {
  DAILY_ITEMS,
  FINANCIAL_ITEMS,
  HELP_ITEMS,
  MANAGE_ITEMS,
  SUPPORT_ITEMS,
} from "@/lib/constants";
import { isActivePath, NAV_ICONS, type NavItem } from "@/components/layout/navIcons";
import { useRecordAction } from "@/hooks/useRecordAction";
import { v2Flags } from "@/lib/featureFlags";
import { cn } from "@/lib/utils";

// Two tabs on each side of the record button; the rest lives in "Lainnya".
const TABS = DAILY_ITEMS.slice(0, 3);

const GROUPS: ReadonlyArray<{ title: string; items: readonly NavItem[] }> = [
  { title: "Harian", items: DAILY_ITEMS.slice(3) },
  ...(v2Flags.financialNavigation ? [{ title: "Keuangan", items: FINANCIAL_ITEMS }] : []),
  { title: "Kelola", items: MANAGE_ITEMS },
  {
    title: "Bantuan & akun",
    items: [
      ...SUPPORT_ITEMS.filter((item) => item.href !== "/help" || v2Flags.help),
      ...HELP_ITEMS.filter((item) => item.href === "/feedback" && v2Flags.feedback),
    ],
  },
];

const TAB_CLASS =
  "focus-ring flex min-h-14 w-full flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[11px] leading-none transition-colors active:scale-95";

export const MobileNav: React.FC = () => {
  const pathname = usePathname();
  const { canRecord, record } = useRecordAction("fab");
  const [moreOpen, setMoreOpen] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () =>
      Array.from(sheetRef.current?.querySelectorAll<HTMLElement>("a, button") ?? []);
    requestAnimationFrame(() => sheetRef.current?.focus());
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
        moreButtonRef.current?.focus();
        return;
      }
      if (event.key !== "Tab") return;
      const elements = focusable();
      if (!elements.length) return;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen]);

  const moreActive =
    !TABS.some((item) => isActivePath(pathname, item.href)) || moreOpen;

  const renderTab = (item: NavItem) => {
    const Icon = NAV_ICONS[item.icon];
    const active = isActivePath(pathname, item.href) && !moreOpen;
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          className={cn(
            TAB_CLASS,
            active ? "font-bold text-foreground" : "text-muted-foreground",
          )}
        >
          <TabIcon active={active}>
            <Icon className="h-5 w-5" />
          </TabIcon>
          {item.label}
        </Link>
      </li>
    );
  };

  return (
    <>
      {moreOpen ? (
        <div
          className="fixed inset-0 z-40 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu lainnya"
        >
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMoreOpen(false)}
          />
          <div
            ref={sheetRef}
            tabIndex={-1}
            className="page-enter absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto overscroll-contain rounded-t-[1.75rem] border-t border-border bg-card px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3 shadow-2xl outline-none"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Semua menu</h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Tutup menu"
                className="focus-ring flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {GROUPS.map((group) => (
              <section key={group.title} className="mt-3">
                <h3 className="mb-1.5 text-xs font-bold text-muted-foreground">
                  {group.title}
                </h3>
                <ul className="grid grid-cols-3 gap-2">
                  {group.items.map((item) => {
                    const Icon = NAV_ICONS[item.icon];
                    const active = isActivePath(pathname, item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setMoreOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "focus-ring flex h-[4.5rem] flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-center text-xs font-semibold leading-tight transition-colors active:scale-[0.98]",
                            active
                              ? "bg-brand-lime text-brand-navy"
                              : "bg-muted/60 text-foreground hover:bg-accent",
                          )}
                        >
                          <Icon className="h-5 w-5" />
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        </div>
      ) : null}

      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card shadow-[0_-8px_24px_rgba(0,0,0,.07)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5 items-center px-1.5 py-1">
          {TABS.slice(0, 2).map(renderTab)}
          <li className="flex justify-center">
            <button
              type="button"
              // PRD v2.1a D-02: "+" opens Catat Cepat; the full form is one
              // tap away inside the panel.
              onClick={record}
              aria-label="Catat cepat"
              aria-disabled={!canRecord}
              className={cn(
                "focus-ring flex h-14 w-14 -translate-y-3 items-center justify-center rounded-2xl bg-brand-lime text-brand-navy shadow-[0_10px_24px_rgba(0,0,0,.24)] ring-4 ring-card transition-transform active:scale-95",
                !canRecord && "opacity-60",
              )}
            >
              <Plus className="h-7 w-7" strokeWidth={2.5} />
            </button>
          </li>
          {TABS.slice(2).map(renderTab)}
          <li>
            <button
              ref={moreButtonRef}
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={moreOpen}
              className={cn(
                TAB_CLASS,
                moreActive ? "font-bold text-foreground" : "text-muted-foreground",
              )}
            >
              <TabIcon active={moreActive}>
                <MoreHorizontal className="h-5 w-5" />
              </TabIcon>
              Lainnya
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
};

function TabIcon({ active, children }: { active: boolean; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
        active && "bg-brand-lime text-brand-navy",
      )}
    >
      {children}
    </span>
  );
}
