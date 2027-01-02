"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { RecurringTransfersSection } from "@/components/recurring/RecurringTransfersSection";
import { RecurringModal } from "@/components/recurring/RecurringModal";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Chip, ChipRow, SearchField, SortSelect } from "@/components/shared/ListControls";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories } from "@/hooks/useCategories";
import { useCurrency } from "@/hooks/useCurrency";
import { useLedgerCurrency } from "@/hooks/useLedgerCurrency";
import { useDueRecurring } from "@/hooks/useDueRecurring";
import type { ApiRecurring } from "@/lib/api";
import { formatDay, matchesQuery, relativeDay } from "@/lib/listing";
import { FREQUENCY_LABELS, monthlyEquivalent } from "@/lib/recurring";
import { useAccountStore } from "@/store/accountStore";
import { useRecurringStore } from "@/store/recurringStore";
import { showToast } from "@/store/toastStore";

type Filter = "all" | "expense" | "income" | "paused";
type Sort = "next" | "amount_desc" | "amount_asc" | "name";

const SORTS: ReadonlyArray<{ value: Sort; label: string }> = [
  { value: "next", label: "Jadwal terdekat" },
  { value: "amount_desc", label: "Nominal terbesar" },
  { value: "amount_asc", label: "Nominal terkecil" },
  { value: "name", label: "Nama A–Z" },
];

const FILTERS: Record<Filter, { label: string; test: (item: ApiRecurring) => boolean }> = {
  all: { label: "Semua", test: () => true },
  expense: { label: "Pengeluaran", test: (item) => item.type === "expense" },
  income: { label: "Pemasukan", test: (item) => item.type === "income" },
  paused: { label: "Dijeda", test: (item) => !item.isActive },
};

export default function RecurringPage() {
  const { count: dueCount, record } = useDueRecurring();
  // Opening this page records what is due. A failed run is not repeated here.
  const tried = useRef(0);
  useEffect(() => {
    if (dueCount === 0) tried.current = 0;
    if (dueCount === tried.current) return;
    tried.current = dueCount;
    void record();
  }, [dueCount, record]);

  const {
    recurrings,
    loading,
    hasLoaded,
    fetchRecurrings,
    toggleActive,
    deleteRecurring,
  } = useRecurringStore();
  const { getCategory } = useCategories();
  const { fmt, fmtSigned } = useCurrency();
  const ledgerCurrency = useLedgerCurrency();
  const activeAccount = useAccountStore((state) =>
    state.accounts.find((account) => account.id === state.activeAccountId),
  );
  const canWrite = !!activeAccount && activeAccount.role !== "viewer";

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("next");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ApiRecurring | null>(null);
  const [confirming, setConfirming] = useState<ApiRecurring | null>(null);

  useEffect(() => {
    if (!hasLoaded) fetchRecurrings().catch(() => undefined);
  }, [hasLoaded, fetchRecurrings]);

  const inPocket = useMemo(
    () => recurrings.filter((item) => item.accountId === activeAccount?.id),
    [recurrings, activeAccount?.id],
  );

  const nameOf = (item: ApiRecurring) =>
    item.notes || getCategory(item.categoryId)?.name || "Tanpa nama";

  const compare: Record<Sort, (a: ApiRecurring, b: ApiRecurring) => number> = {
    // Paused items have no upcoming run that matters, so they go last.
    next: (a, b) =>
      Number(b.isActive) - Number(a.isActive) || a.nextRunDate.localeCompare(b.nextRunDate),
    amount_desc: (a, b) => Number(b.amount) - Number(a.amount),
    amount_asc: (a, b) => Number(a.amount) - Number(b.amount),
    name: (a, b) => nameOf(a).localeCompare(nameOf(b), "id"),
  };

  const visible = inPocket
    .filter(FILTERS[filter].test)
    .filter((item) =>
      matchesQuery(
        query,
        [item.notes, getCategory(item.categoryId)?.name, FREQUENCY_LABELS[item.frequency]],
        Number(item.amount),
      ),
    )
    .sort(compare[sort]);

  const perMonth = (type: ApiRecurring["type"]) =>
    inPocket
      .filter((item) => item.isActive && item.type === type)
      .reduce((sum, item) => sum + monthlyEquivalent(item), 0);

  const openForm = (item: ApiRecurring | null) => {
    setEditing(item);
    setModalOpen(true);
  };

  const attempt = async (task: () => Promise<void>, message: string) => {
    try {
      await task();
      showToast(message);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal memperbarui", { error: true });
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Sekali atur, lanjut mengalir"
        title="Transaksi rutin"
        description="Gaji, tagihan, dan transfer antar-pocket dengan jadwal tetap."
        actions={
          <Button onClick={() => openForm(null)} disabled={!canWrite}>
            <Plus className="h-4 w-4" /> Tambah
          </Button>
        }
      />

      {inPocket.length > 0 ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatTile
              label="Keluar per bulan"
              value={fmt(Math.round(perMonth("expense")), { from: ledgerCurrency })}
              hint="Perkiraan, yang aktif"
            />
            <StatTile
              label="Masuk per bulan"
              tone="income"
              value={fmt(Math.round(perMonth("income")), { from: ledgerCurrency })}
              hint="Perkiraan, yang aktif"
            />
          </div>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <SearchField
                label="Cari transaksi rutin"
                placeholder="Cari nama atau kategori"
                value={query}
                onChange={setQuery}
              />
              <SortSelect value={sort} onChange={setSort} options={SORTS} />
            </div>
            <ChipRow label="Filter transaksi rutin">
              {(Object.keys(FILTERS) as Filter[]).map((key) => (
                <Chip
                  key={key}
                  active={filter === key}
                  count={inPocket.filter(FILTERS[key].test).length}
                  onClick={() => setFilter(key)}
                >
                  {FILTERS[key].label}
                </Chip>
              ))}
            </ChipRow>
          </div>
        </>
      ) : null}

      {loading && !hasLoaded ? (
        <div role="status" aria-label="Memuat transaksi rutin" className="space-y-2">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-16" />
          ))}
        </div>
      ) : inPocket.length === 0 ? (
        <EmptyState
          title="Belum ada transaksi rutin"
          description="Tambahkan gaji, kos, atau langganan sekali saja, lalu catat dengan satu ketukan saat waktunya."
          action={
            canWrite ? (
              <Button onClick={() => openForm(null)}>
                <Plus className="h-4 w-4" /> Tambah yang pertama
              </Button>
            ) : undefined
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="Tidak ada yang cocok"
          description="Ubah kata pencarian atau filternya."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Lihat semua
            </Button>
          }
        />
      ) : (
        <ListCard label="Daftar transaksi rutin">
          {visible.map((item) => {
            const category = getCategory(item.categoryId);
            const name = nameOf(item);
            return (
              <ListRow
                key={item.id}
                onOpen={canWrite ? () => openForm(item) : undefined}
                openLabel={`Ubah ${name}`}
                muted={!item.isActive}
                icon={<CategoryIcon category={category} />}
                title={name}
                details={
                  <>
                    {FREQUENCY_LABELS[item.frequency]} ·{" "}
                    {!item.isActive
                      ? "Dijeda"
                      : item.categoryId
                        ? relativeDay(item.nextRunDate)
                        : "Belum bisa dicatat, pilih kategorinya"}
                    <span className="hidden sm:inline">
                      {item.isActive && item.categoryId ? ` (${formatDay(item.nextRunDate)})` : ""}
                      {item.endDate ? ` · sampai ${formatDay(item.endDate)}` : ""}
                    </span>
                  </>
                }
                value={
                  <span className={item.type === "income" ? "text-income" : undefined}>
                    {fmtSigned(Number(item.amount), item.type, ledgerCurrency)}
                  </span>
                }
                actions={
                  canWrite ? (
                    <Menu
                      label={`Aksi untuk ${name}`}
                      items={[
                        {
                          label: "Ubah",
                          icon: <Pencil className="h-4 w-4" />,
                          onSelect: () => openForm(item),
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
                              () => toggleActive(item.id, !item.isActive),
                              item.isActive ? `${name} dijeda` : `${name} berjalan lagi`,
                            ),
                        },
                        {
                          label: "Hapus",
                          icon: <Trash2 className="h-4 w-4" />,
                          destructive: true,
                          onSelect: () => setConfirming(item),
                        },
                      ]}
                    />
                  ) : undefined
                }
              />
            );
          })}
        </ListCard>
      )}

      <RecurringTransfersSection />

      <RecurringModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} />
      <ConfirmDialog
        open={confirming !== null}
        title="Hapus transaksi rutin?"
        description={
          confirming
            ? `“${nameOf(confirming)}” tidak akan dicatat lagi. Transaksi yang sudah tercatat tetap ada.`
            : undefined
        }
        confirmLabel="Hapus"
        destructive
        onConfirm={() => {
          if (confirming)
            void attempt(() => deleteRecurring(confirming.id), "Transaksi rutin dihapus");
        }}
        onClose={() => setConfirming(null)}
      />
    </div>
  );
}
