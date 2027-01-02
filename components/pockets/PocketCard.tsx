"use client";

import { ArrowRightLeft, Check, Users } from "lucide-react";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { useMoney } from "@/hooks/useMoney";
import type { ApiAccount } from "@/lib/api";
import { cardSurface, type CardColor } from "@/lib/cardColors";
import { formatDay, relativeDay } from "@/lib/listing";
import { POCKET_TYPES, ROLE_LABELS } from "@/lib/pockets";
import { cn, todayISO } from "@/lib/utils";

/** The next date with this day number; short months use their last day. */
export function nextDueDate(day: number, today = todayISO()): string {
  const [year, month] = today.split("-").map(Number);
  const inMonth = (offset: number) => {
    const last = new Date(Date.UTC(year, month + offset, 0)).getUTCDate();
    return new Date(Date.UTC(year, month - 1 + offset, Math.min(day, last)))
      .toISOString()
      .slice(0, 10);
  };
  const current = inMonth(0);
  return current >= today ? current : inMonth(1);
}

interface PocketCardProps {
  pocket: ApiAccount;
  color: CardColor;
  active: boolean;
  /** Shows the whole card with its actions; otherwise only the top edge. */
  open: boolean;
  /** Part of a stack: the next card covers the foot of this one. */
  stacked: boolean;
  onToggle?: () => void;
  onActivate: () => void;
  onTransfer?: () => void;
  menu: MenuItem[];
}

/** A pocket drawn as a card. */
export function PocketCard({
  pocket,
  color,
  active,
  open,
  stacked,
  onToggle,
  onActivate,
  onTransfer,
  menu,
}: PocketCardProps) {
  const { money, balance } = useMoney();
  const { icon: Icon, label } = POCKET_TYPES[pocket.type];
  const isCreditCard = pocket.type === "credit_card";
  const light = color.ink === "#ffffff";
  const limit = isCreditCard ? Number(pocket.creditLimit ?? 0) : 0;
  const used = Math.max(0, -pocket.balance);
  const due = isCreditCard && pocket.dueDay ? nextDueDate(pocket.dueDay) : null;
  const pill = light ? "bg-white/20" : "bg-black/10";

  const header = (
    <>
      <span className="flex items-center gap-2">
        <span
          className={cn(
            "inline-flex min-w-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide",
            pill,
          )}
        >
          <Icon className="h-3 w-3 shrink-0" aria-hidden />
          <span className="truncate">{label}</span>
        </span>
        {active ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-navy px-2 py-0.5 text-[11px] font-bold text-brand-lime ring-1 ring-white/25">
            <Check className="h-3 w-3" aria-hidden /> Aktif
          </span>
        ) : null}
        {pocket.ownership === "shared" ? (
          <Users className="h-3.5 w-3.5 shrink-0" aria-label="Pocket bersama" />
        ) : null}
        {pocket.lastFour ? (
          <span
            className="ml-auto shrink-0 text-xs font-semibold tabular-nums tracking-wider"
            aria-label={`Berakhiran ${pocket.lastFour}`}
          >
            •••• {pocket.lastFour}
          </span>
        ) : null}
      </span>
      <span className="mt-1 flex items-baseline justify-between gap-3">
        <span className="min-w-0 truncate text-base font-bold">{pocket.name}</span>
        {open ? null : (
          <span className="shrink-0 text-[15px] font-bold tabular-nums">{balance(pocket)}</span>
        )}
      </span>
    </>
  );

  const facts = [
    pocket.isDefault ? "Pocket utama" : null,
    pocket.ownership === "shared"
      ? `Milik ${pocket.owner?.name ?? "orang lain"}, ${ROLE_LABELS[pocket.role]}`
      : null,
    pocket.readOnly ? "Hanya lihat" : null,
    pocket.lastActivityAt
      ? `Terakhir dipakai ${relativeDay(pocket.lastActivityAt).toLowerCase()}`
      : "Belum ada transaksi",
  ]
    .filter(Boolean)
    .join(" · ");

  const action = cn(
    "focus-ring inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-bold transition-colors disabled:opacity-50",
    light ? "bg-white/20 hover:bg-white/30" : "bg-black/10 hover:bg-black/20",
  );

  return (
    // No transform and no z-index here: the menu must open over the next card.
    <li className={cn("group/pocket min-w-0", stacked && "-mb-5 last:mb-0")}>
      <article
        style={cardSurface(color)}
        className={cn(
          "@container flex h-full flex-col rounded-[1.35rem] border border-black/15 shadow-[0_-6px_16px_rgba(0,0,0,.12)] dark:border-white/15",
          stacked && "pb-5 group-last/pocket:pb-0",
        )}
      >
        {onToggle ? (
          <button
            type="button"
            aria-expanded={open}
            onClick={onToggle}
            className="focus-ring block w-full rounded-[1.35rem] px-4 pb-3 pt-3.5 text-left"
          >
            {header}
          </button>
        ) : (
          <div className="px-4 pb-3 pt-3.5">{header}</div>
        )}
        {open ? (
          <div className="flex flex-1 flex-col px-4 pb-4">
            <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5 pt-2">
              <p className="min-w-0">
                <span className="block text-xs font-semibold opacity-80">
                  {isCreditCard ? "Tagihan terpakai" : "Saldo"}
                </span>
                <span className="block whitespace-nowrap text-[clamp(1.2rem,7cqw,1.9rem)] font-black leading-tight tabular-nums">
                  {balance(pocket)}
                </span>
              </p>
              {limit > 0 ? (
                <p className="pb-0.5">
                  <span className="block text-xs font-semibold opacity-80">Sisa limit</span>
                  <span className="block text-sm font-bold tabular-nums">
                    {money(limit - used, pocket.currency)}
                  </span>
                </p>
              ) : null}
            </div>
            {limit > 0 ? (
              <div
                aria-hidden
                className={cn("mt-2 h-2 overflow-hidden rounded-full", light ? "bg-white/25" : "bg-black/15")}
              >
                <div
                  className="h-full rounded-full bg-current"
                  style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
                />
              </div>
            ) : null}
            {due ? (
              <p className="mt-2 text-sm font-semibold">
                Jatuh tempo {formatDay(due, { day: "numeric", month: "short" })} (
                {relativeDay(due).toLowerCase()})
              </p>
            ) : null}
            <p className="mt-2 text-xs opacity-85">{facts}</p>
            {pocket.restrictionGraceEndsAt && !pocket.restrictedAt ? (
              <p className="mt-2 rounded-lg bg-brand-navy px-2.5 py-1.5 text-xs font-semibold text-white">
                Pilih pocket yang dipertahankan sebelum {formatDay(pocket.restrictionGraceEndsAt)}
              </p>
            ) : null}
            <div className="mt-auto flex items-center gap-2 pt-3">
              {active || pocket.archivedAt ? null : (
                <button
                  type="button"
                  title="Jadikan pocket aktif untuk mencatat"
                  onClick={onActivate}
                  className={action}
                >
                  <Check className="h-4 w-4" aria-hidden /> Aktifkan
                </button>
              )}
              {onTransfer ? (
                <button type="button" onClick={onTransfer} className={action}>
                  <ArrowRightLeft className="h-4 w-4" aria-hidden />
                  {isCreditCard ? "Bayar" : "Transfer"}
                </button>
              ) : null}
              {menu.length > 0 ? (
                <Menu
                  label={`Aksi untuk ${pocket.name}`}
                  items={menu}
                  className={cn(
                    "ml-auto [&>button]:h-10 [&>button]:w-10 [&>button]:rounded-full [&>button]:text-inherit",
                    light
                      ? "[&>button]:bg-white/20 [&>button]:hover:bg-white/30"
                      : "[&>button]:bg-black/10 [&>button]:hover:bg-black/20",
                  )}
                />
              ) : null}
            </div>
          </div>
        ) : null}
      </article>
    </li>
  );
}
