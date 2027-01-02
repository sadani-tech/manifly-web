"use client";

import { Eye, WalletCards } from "lucide-react";
import { Select } from "@/components/ui/select";
import { useAccountStore } from "@/store/accountStore";
import { useTransactionStore } from "@/store/transactionStore";

export function ActivePocketSwitcher() {
  const accounts = useAccountStore((state) => state.accounts);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);
  const loading = useAccountStore((state) => state.loading);
  const setActiveAccount = useAccountStore((state) => state.setActiveAccount);
  const available = accounts.filter((account) => !account.archivedAt);
  const active = available.find((account) => account.id === activeAccountId);

  return (
    <div className="flex min-w-0 flex-1 items-center">
      <Select
        aria-label={`Pocket aktif${active ? `: ${active.name}` : ""}`}
        title={active ? `Pocket aktif: ${active.name}` : "Pilih pocket aktif"}
        className="w-full min-w-0 max-w-60"
        buttonClassName="h-11 w-full gap-1 border-transparent bg-transparent px-2 shadow-none hover:bg-accent sm:h-11 sm:border-border sm:bg-card sm:px-2.5"
        menuMinWidth={240}
        triggerContent={
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-lime/45 text-brand-navy dark:bg-brand-lime/15 dark:text-brand-lime sm:flex">
              <WalletCards className="h-4 w-4" />
            </span>
            <span className="min-w-0 text-left">
              <span className="block text-[11px] leading-none text-muted-foreground">
                Pocket aktif
              </span>
              <span className="mt-1 block truncate text-sm font-bold leading-tight text-foreground">
                {loading && !active ? "Memuat…" : active?.name ?? "Pilih pocket"}
              </span>
            </span>
          </span>
        }
        value={activeAccountId ?? ""}
        disabled={(loading && !active) || available.length === 0}
        placeholder={loading ? "Memuat pocket…" : "Pilih pocket"}
        onValueChange={(accountId) => {
          void setActiveAccount(accountId)
            .then(() => {
              useTransactionStore
                .getState()
                .setFilters({ accountId: undefined });
            })
            .catch(() => {});
        }}
        options={available.map((account) => ({
          value: account.id,
          label: (
            <span className="flex min-w-0 items-center gap-2">
              {account.role === "viewer" ? (
                <Eye className="h-4 w-4 shrink-0 text-muted-foreground" />
              ) : null}
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {account.name}
                </span>
                <span className="block truncate text-xs font-normal text-muted-foreground">
                  {account.currency}
                  {account.ownership === "shared"
                    ? ` · Bersama · ${account.role === "viewer" ? "hanya lihat" : "bisa mencatat"}`
                    : account.readOnly
                      ? " · Hanya lihat"
                      : " · Milikmu"}
                </span>
              </span>
            </span>
          ),
        }))}
      />
    </div>
  );
}
