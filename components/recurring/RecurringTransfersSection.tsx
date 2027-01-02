"use client";

import { useEffect, useState } from "react";
import { ArrowRightLeft, Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { RecurringTransferForm } from "@/components/recurring/RecurringTransferForm";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { useMoney } from "@/hooks/useMoney";
import type { ApiRecurringTransfer } from "@/lib/api";
import { formatDay, relativeDay } from "@/lib/listing";
import { FREQUENCY_LABELS } from "@/lib/recurring";
import { useAccountStore } from "@/store/accountStore";
import { useRecurringTransferStore } from "@/store/recurringTransferStore";
import { showToast } from "@/store/toastStore";

/** Transfers that repeat, whichever pocket is active. */
export function RecurringTransfersSection() {
  const { transfers, hasLoaded, fetchTransfers, updateTransfer, deleteTransfer } =
    useRecurringTransferStore();
  const { money } = useMoney();
  const accounts = useAccountStore((state) => state.accounts);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);
  const [form, setForm] = useState<{ editing: ApiRecurringTransfer | null } | null>(null);
  const [removing, setRemoving] = useState<ApiRecurringTransfer | null>(null);

  useEffect(() => {
    if (!hasLoaded) fetchTransfers().catch(() => undefined);
  }, [hasLoaded, fetchTransfers]);

  const own = accounts.filter((account) => account.role === "owner" && !account.archivedAt);
  const pocket = (id: string) => accounts.find((account) => account.id === id);
  const nameOf = (item: ApiRecurringTransfer) =>
    `${pocket(item.sourceAccountId)?.name ?? "Pocket"} ke ${pocket(item.destinationAccountId)?.name ?? "Pocket"}`;
  const sorted = [...transfers].sort(
    (a, b) =>
      Number(b.isActive) - Number(a.isActive) || a.nextRunDate.localeCompare(b.nextRunDate),
  );

  const attempt = async (task: () => Promise<void>, message: string) => {
    try {
      await task();
      showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal memperbarui", { error: true });
    }
  };

  return (
    <section aria-label="Transfer rutin antar-pocket">
      <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Transfer antar-pocket</h2>
        {own.length > 1 ? (
          <Button size="sm" variant="outline" onClick={() => setForm({ editing: null })}>
            <Plus className="h-4 w-4" /> Transfer rutin
          </Button>
        ) : null}
      </div>
      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {own.length > 1
            ? "Bagi gaji ke beberapa pocket sekali atur, misalnya bulanan, tabungan, dan bayar utang."
            : "Buat minimal dua pocket untuk membagi gaji secara rutin."}
        </p>
      ) : (
        <ListCard label="Daftar transfer rutin">
          {sorted.map((item) => (
            <ListRow
              key={item.id}
              onOpen={() => setForm({ editing: item })}
              openLabel={`Ubah transfer ${nameOf(item)}`}
              muted={!item.isActive}
              icon={
                <span
                  aria-hidden
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                </span>
              }
              title={`Ke ${pocket(item.destinationAccountId)?.name ?? "Pocket"}`}
              details={[
                `Dari ${pocket(item.sourceAccountId)?.name ?? "Pocket"}`,
                FREQUENCY_LABELS[item.frequency],
                item.isActive ? relativeDay(item.nextRunDate) : "Dijeda",
                item.notes,
                item.endDate ? `sampai ${formatDay(item.endDate)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              value={money(Number(item.amount), pocket(item.sourceAccountId)?.currency)}
              actions={
                <Menu
                  label={`Aksi untuk transfer ${nameOf(item)}`}
                  items={[
                    {
                      label: "Ubah",
                      icon: <Pencil className="h-4 w-4" />,
                      onSelect: () => setForm({ editing: item }),
                    },
                    {
                      label: item.isActive ? "Jeda" : "Lanjutkan",
                      icon: item.isActive ? (
                        <Pause className="h-4 w-4" />
                      ) : (
                        <Play className="h-4 w-4" />
                      ),
                      onSelect: () =>
                        void attempt(
                          () => updateTransfer(item.id, { isActive: !item.isActive }),
                          item.isActive ? "Transfer rutin dijeda" : "Transfer rutin berjalan lagi",
                        ),
                    },
                    {
                      label: "Hapus",
                      icon: <Trash2 className="h-4 w-4" />,
                      destructive: true,
                      onSelect: () => setRemoving(item),
                    },
                  ]}
                />
              }
            />
          ))}
        </ListCard>
      )}

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.editing ? "Ubah transfer rutin" : "Transfer rutin baru"}
      >
        {form ? (
          <RecurringTransferForm
            pockets={own}
            editing={form.editing}
            initialSourceId={activeAccountId ?? undefined}
            onClose={() => setForm(null)}
          />
        ) : null}
      </Modal>
      <ConfirmDialog
        open={removing !== null}
        title="Hapus transfer rutin?"
        description={
          removing
            ? `Transfer ${nameOf(removing)} tidak akan dicatat lagi. Yang sudah tercatat tetap ada.`
            : undefined
        }
        confirmLabel="Hapus"
        destructive
        onConfirm={() => {
          if (removing)
            void attempt(() => deleteTransfer(removing.id), "Transfer rutin dihapus");
        }}
        onClose={() => setRemoving(null)}
      />
    </section>
  );
}
