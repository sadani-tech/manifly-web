"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, FileText, ListChecks, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { FilterBar } from "@/components/transactions/FilterBar";
import {
  TransactionForm,
  type TransactionFormValues,
} from "@/components/transactions/TransactionForm";
import { TransactionTable } from "@/components/transactions/TransactionTable";
import { useCurrency } from "@/hooks/useCurrency";
import { useExport } from "@/hooks/useExport";
import { useLedgerCurrency } from "@/hooks/useLedgerCurrency";
import { hasActiveFilters, isManagedEntry, useTransactions } from "@/hooks/useTransactions";
import { sharedWalletApi } from "@/lib/api";
import type { Transaction } from "@/lib/types";
import { useAccountStore } from "@/store/accountStore";
import { useQuickEntryStore } from "@/store/quickEntryStore";
import { showToast } from "@/store/toastStore";

export default function TransactionsPage() {
  const router = useRouter();
  const {
    transactions,
    filtered,
    filters,
    resetFilters,
    sort,
    setSort,
    loading,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    deleteMany,
  } = useTransactions();
  const { exportXLSX, exportCSV } = useExport();
  const { fmt } = useCurrency();
  const ledgerCurrency = useLedgerCurrency();
  const openQuickEntry = useQuickEntryStore((state) => state.openQuickEntry);
  const accounts = useAccountStore((state) => state.accounts);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);
  const activeAccount = accounts.find((account) => account.id === activeAccountId);
  const canWrite = !!activeAccount && activeAccount.role !== "viewer";
  const canManage = activeAccount?.ownership === "owned";

  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [confirming, setConfirming] = useState<Transaction | null>(null);
  const [bulkConfirming, setBulkConfirming] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  // SHARE-04: resolve recordedBy ids to names for shared-wallet attribution
  const [recorders, setRecorders] = useState<Record<string, string>>({});

  useEffect(() => {
    sharedWalletApi
      .getRecorders()
      .then((list) =>
        setRecorders(Object.fromEntries(list.map((r) => [r.id, r.name]))),
      )
      .catch(() => setRecorders({}));
  }, []);

  // A selection belongs to the pocket it was made in.
  useEffect(() => {
    setSelecting(false);
    setSelected(new Set());
  }, [activeAccountId]);

  // Open the full form when arriving with /transactions?add=1, then strip the
  // query so a refresh doesn't reopen it. Read from window.location to avoid
  // needing a useSearchParams Suspense boundary.
  useEffect(() => {
    if (typeof window === "undefined" || !canWrite) return;
    const consume = () => {
      if (new URLSearchParams(window.location.search).get("add") === "1") {
        window.history.replaceState(null, "", "/transactions");
        setAdding(true);
      }
    };
    const open = () => setAdding(true);
    consume();
    window.addEventListener("popstate", consume);
    window.addEventListener("manifly:add-transaction", open);
    return () => {
      window.removeEventListener("popstate", consume);
      window.removeEventListener("manifly:add-transaction", open);
    };
  }, [canWrite]);

  // The dashboard links here with ?edit=<id>; wait for the list to load.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("edit");
    const target = id && canManage && transactions.find((tx) => tx.id === id);
    if (!target) return;
    window.history.replaceState(null, "", "/transactions");
    if (!isManagedEntry(target)) setEditing(target);
  }, [transactions, canManage]);

  // Same definition as the dashboard: transfers and corrections are not
  // income or spending.
  const totals = useMemo(() => {
    const sum = { income: 0, expense: 0 };
    for (const tx of filtered) if (!isManagedEntry(tx)) sum[tx.type] += tx.amount;
    return sum;
  }, [filtered]);

  // Deleting only what is still listed avoids removing rows hidden by a filter.
  const selectedVisible = useMemo(
    () => filtered.filter((tx) => selected.has(tx.id)).map((tx) => tx.id),
    [filtered, selected],
  );

  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  const handleSubmit = async (values: TransactionFormValues) => {
    setSubmitting(true);
    try {
      if (editing) {
        await updateTransaction(editing.id, values);
        setEditing(null);
        showToast("Perubahan tersimpan");
      } else {
        await addTransaction(values);
        setAdding(false);
        showToast("Transaksi tersimpan");
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal menyimpan transaksi", {
        error: true,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const remove = async (task: () => Promise<void>, message: string) => {
    try {
      await task();
      showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal menghapus", { error: true });
    }
  };

  const filtering = hasActiveFilters(filters);

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Jejak uang harian"
        title="Transaksi"
        description={`Catatan dari Pocket ${activeAccount?.name ?? "aktif"}${activeAccount?.role === "viewer" ? " · hanya lihat" : ""}.`}
        actions={
          <>
            <Menu
              label="Ekspor transaksi"
              variant="outline"
              size="md"
              disabled={filtered.length === 0}
              trigger={
                <>
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">Ekspor</span>
                </>
              }
              items={[
                {
                  label: `Excel · ${filtered.length} transaksi`,
                  icon: <FileSpreadsheet className="h-4 w-4" />,
                  onSelect: () => exportXLSX(filtered),
                },
                {
                  label: `CSV · ${filtered.length} transaksi`,
                  icon: <FileText className="h-4 w-4" />,
                  onSelect: () => exportCSV(filtered),
                },
              ]}
            />
            <Button onClick={() => setAdding(true)} disabled={!canWrite}>
              <Plus className="h-4 w-4" /> Tambah
            </Button>
          </>
        }
      />

      <FilterBar />

      {filtered.length > 0 || loading ? (
        <>
          <div className="flex items-center justify-between gap-3">
            <p
              className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-sm"
              aria-live="polite"
            >
              <strong className="w-full tabular-nums sm:w-auto">
                {filtered.length} transaksi
              </strong>
              <span className="tabular-nums text-muted-foreground">
                Keluar{" "}
                <span className="font-semibold text-foreground">
                  {fmt(totals.expense, { from: ledgerCurrency })}
                </span>
              </span>
              <span className="tabular-nums text-muted-foreground">
                Masuk{" "}
                <span className="font-semibold text-income">
                  {fmt(totals.income, { from: ledgerCurrency })}
                </span>
              </span>
            </p>
            {canManage ? (
              <button
                type="button"
                onClick={() => (selecting ? stopSelecting() : setSelecting(true))}
                aria-pressed={selecting}
                className="focus-ring inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:text-foreground sm:hidden"
              >
                <ListChecks className="h-4 w-4" /> {selecting ? "Selesai" : "Pilih"}
              </button>
            ) : null}
          </div>

          <TransactionTable
            transactions={filtered}
            loading={loading}
            sort={sort}
            onSortChange={setSort}
            onEdit={setEditing}
            onDelete={setConfirming}
            onManagedEntry={() =>
              showToast("Transfer dan koreksi saldo dikelola di Pocket", {
                action: { label: "Buka Pocket", onClick: () => router.push("/pockets") },
              })
            }
            selecting={selecting}
            selected={selected}
            onSelectionChange={setSelected}
            recorders={recorders}
            readOnly={!canManage}
            ledgerCurrency={ledgerCurrency}
          />
        </>
      ) : filtering && transactions.length > 0 ? (
        <EmptyState
          title="Tidak ada yang cocok"
          description={`Dari ${transactions.length} transaksi di pocket ini, tidak ada yang sesuai pencarian atau filtermu.`}
          action={
            <Button variant="outline" onClick={resetFilters}>
              Hapus semua filter
            </Button>
          }
        />
      ) : (
        <EmptyState
          title="Belum ada transaksi"
          description="Ketik seperti chat, misalnya “kopi 15rb, parkir 3k”. Manifly yang merapikan."
          action={
            canWrite ? (
              <Button onClick={() => openQuickEntry({ origin: "dashboard" })}>
                <Plus className="h-4 w-4" /> Catat yang pertama
              </Button>
            ) : undefined
          }
        />
      )}

      {canManage && selectedVisible.length > 0 ? (
        <div className="sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-20 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-brand-navy py-2 pl-4 pr-2 text-sm text-white shadow-[0_18px_50px_rgba(0,0,0,.32)] md:bottom-6">
          <span>
            <strong className="tabular-nums">{selectedVisible.length}</strong> dipilih
          </span>
          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="text-white hover:bg-white/10"
              onClick={stopSelecting}
            >
              Batal
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setBulkConfirming(true)}>
              <Trash2 className="h-3.5 w-3.5" /> Hapus
            </Button>
          </div>
        </div>
      ) : null}

      <Modal open={adding} onClose={() => setAdding(false)} title="Tambah transaksi">
        <TransactionForm
          onSubmit={handleSubmit}
          onCancel={() => setAdding(false)}
          submitting={submitting}
        />
      </Modal>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Ubah transaksi">
        {editing ? (
          <TransactionForm
            initial={editing}
            onSubmit={handleSubmit}
            onCancel={() => setEditing(null)}
            onDelete={() => {
              setConfirming(editing);
              setEditing(null);
            }}
            submitting={submitting}
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={confirming !== null}
        title="Hapus transaksi?"
        description={
          confirming
            ? `“${confirming.notes || "Tanpa catatan"}” sebesar ${fmt(confirming.amount, { from: confirming.currency ?? ledgerCurrency })} akan dihapus permanen.`
            : undefined
        }
        confirmLabel="Hapus"
        destructive
        onConfirm={() => {
          if (confirming)
            void remove(() => deleteTransaction(confirming.id), "Transaksi dihapus");
        }}
        onClose={() => setConfirming(null)}
      />

      <ConfirmDialog
        open={bulkConfirming}
        title={`Hapus ${selectedVisible.length} transaksi?`}
        description="Transaksi yang dihapus tidak bisa dikembalikan."
        confirmLabel="Hapus semua"
        destructive
        onConfirm={() => {
          const ids = selectedVisible;
          void remove(async () => {
            await deleteMany(ids);
            stopSelecting();
          }, `${ids.length} transaksi dihapus`);
        }}
        onClose={() => setBulkConfirming(false)}
      />
    </div>
  );
}
