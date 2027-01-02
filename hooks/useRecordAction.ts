"use client";

import { useAccountStore } from "@/store/accountStore";
import { useQuickEntryStore, type QuickEntryOrigin } from "@/store/quickEntryStore";
import { showToast } from "@/store/toastStore";

/** Whether the active pocket accepts new entries, plus the "Catat" action. */
export function useRecordAction(origin: QuickEntryOrigin) {
  const openQuickEntry = useQuickEntryStore((state) => state.openQuickEntry);
  const active = useAccountStore((state) =>
    state.accounts.find((account) => account.id === state.activeAccountId),
  );
  const canRecord = !!active && active.role !== "viewer" && !active.readOnly;
  return {
    canRecord,
    record: () =>
      canRecord
        ? openQuickEntry({ origin })
        : showToast(
            active
              ? `Pocket ${active.name} hanya bisa dilihat. Pilih pocket lain untuk mencatat.`
              : "Pilih pocket dulu untuk mencatat.",
            { error: true },
          ),
  };
}
