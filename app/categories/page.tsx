"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { List, LockKeyhole, Pencil, Plus, Trash2 } from "lucide-react";
import { CategoryForm } from "@/components/categories/CategoryForm";
import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Chip, ChipRow, SearchField, SortSelect } from "@/components/shared/ListControls";
import { ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { useCategories } from "@/hooks/useCategories";
import { useTransactions } from "@/hooks/useTransactions";
import { membershipApi, type EffectiveEntitlement } from "@/lib/api";
import { matchesQuery } from "@/lib/listing";
import type { Category } from "@/lib/types";
import { showToast } from "@/store/toastStore";
import { useTransactionStore } from "@/store/transactionStore";

type Filter = "all" | "expense" | "income" | "custom";
type Sort = "usage" | "name" | "least_used";

const TYPE_LABELS = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  both: "Masuk & keluar",
} as const;

const SORTS: ReadonlyArray<{ value: Sort; label: string }> = [
  { value: "usage", label: "Paling sering dipakai" },
  { value: "least_used", label: "Paling jarang dipakai" },
  { value: "name", label: "Nama A–Z" },
];

const FILTERS: Record<Filter, { label: string; test: (category: Category) => boolean }> = {
  all: { label: "Semua", test: () => true },
  expense: { label: "Pengeluaran", test: (category) => category.type !== "income" },
  income: { label: "Pemasukan", test: (category) => category.type !== "expense" },
  custom: { label: "Buatanmu", test: (category) => !category.isDefault },
};

export default function CategoriesPage() {
  const router = useRouter();
  const { categories, addCategory, updateCategory, deleteCategory } = useCategories();
  const { transactions } = useTransactions();
  const replaceFilters = useTransactionStore((state) => state.replaceFilters);

  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("usage");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [confirming, setConfirming] = useState<Category | null>(null);
  const [customLimit, setCustomLimit] = useState<EffectiveEntitlement | null>(null);

  useEffect(() => {
    void membershipApi
      .entitlements()
      .then((snapshot) =>
        setCustomLimit(snapshot.entitlements["categories.custom_active"] ?? null),
      )
      .catch(() => undefined);
  }, []);
  const creationLocked = customLimit?.upgradeRequired ?? false;

  // Same pocket as the transaction list, so the count matches what opens.
  const usage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of transactions)
      if (tx.categoryId) counts.set(tx.categoryId, (counts.get(tx.categoryId) ?? 0) + 1);
    return counts;
  }, [transactions]);

  const visible = useMemo(() => {
    const used = (category: Category) => usage.get(category.id) ?? 0;
    const byName = (a: Category, b: Category) => a.name.localeCompare(b.name, "id");
    const compare: Record<Sort, (a: Category, b: Category) => number> = {
      usage: (a, b) => used(b) - used(a) || byName(a, b),
      least_used: (a, b) => used(a) - used(b) || byName(a, b),
      name: byName,
    };
    return categories
      .filter(FILTERS[filter].test)
      .filter((category) => matchesQuery(query, [category.name]))
      .sort(compare[sort]);
  }, [categories, usage, filter, query, sort]);

  const showTransactions = (category: Category) => {
    replaceFilters({ categoryIds: [category.id] });
    router.push("/transactions");
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Warna-warni yang berguna"
        title="Kategori"
        description="Kelompokkan transaksi supaya mudah dikenali dan dianalisis."
        actions={
          <Button onClick={() => setAdding(true)} disabled={creationLocked}>
            <Plus className="h-4 w-4" /> Tambah
          </Button>
        }
      />

      {creationLocked ? (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-sm">
          Batas kategori buatan sendiri tercapai ({customLimit?.usage}/{customLimit?.limit}).{" "}
          <Link
            href="/settings/membership"
            className="font-semibold underline underline-offset-4"
          >
            Lihat membership
          </Link>
        </div>
      ) : null}

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <SearchField
            label="Cari kategori"
            placeholder="Cari kategori"
            value={query}
            onChange={setQuery}
          />
          <SortSelect value={sort} onChange={setSort} options={SORTS} />
        </div>
        <ChipRow label="Filter kategori">
          {(Object.keys(FILTERS) as Filter[]).map((key) => (
            <Chip
              key={key}
              active={filter === key}
              count={categories.filter(FILTERS[key].test).length}
              onClick={() => setFilter(key)}
            >
              {FILTERS[key].label}
            </Chip>
          ))}
        </ChipRow>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          title={
            filter === "custom" && !query ? "Belum ada kategori buatanmu" : "Tidak ada yang cocok"
          }
          description={
            filter === "custom" && !query
              ? "Tambahkan kategori yang sesuai dengan kebiasaanmu."
              : "Ubah kata pencarian atau filternya."
          }
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setFilter("all");
              }}
            >
              Lihat semua kategori
            </Button>
          }
        />
      ) : (
        <ul aria-label="Daftar kategori" className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-3">
          {visible.map((category) => {
            const count = usage.get(category.id) ?? 0;
            return (
                <ListRow
                  key={category.id}
                  className="rounded-2xl border border-border bg-card"
                  onOpen={
                    count > 0
                      ? () => showTransactions(category)
                      : category.readOnly
                        ? undefined
                        : () => setEditing(category)
                  }
                  openLabel={
                    count > 0
                      ? `Lihat ${count} transaksi ${category.name}`
                      : `Ubah ${category.name}`
                  }
                  icon={<CategoryIcon category={category} />}
                  title={category.name}
                  details={
                    <>
                      {count > 0 ? `${count} transaksi` : "Belum dipakai"} ·{" "}
                      {TYPE_LABELS[category.type]}
                      {category.readOnly ? (
                        <>
                          {" · "}
                          <LockKeyhole className="-mt-0.5 inline h-3 w-3" /> Hanya baca
                        </>
                      ) : null}
                    </>
                  }
                  actions={
                    <Menu
                      label={`Aksi untuk ${category.name}`}
                      items={[
                        {
                          label: "Lihat transaksi",
                          icon: <List className="h-4 w-4" />,
                          disabled: count === 0,
                          onSelect: () => showTransactions(category),
                        },
                        {
                          label: "Ubah",
                          icon: <Pencil className="h-4 w-4" />,
                          disabled: category.readOnly,
                          onSelect: () => setEditing(category),
                        },
                        ...(category.isDefault
                          ? []
                          : [
                              {
                                label: "Hapus",
                                icon: <Trash2 className="h-4 w-4" />,
                                destructive: true,
                                onSelect: () => setConfirming(category),
                              },
                            ]),
                      ]}
                    />
                  }
                />
            );
          })}
        </ul>
      )}

      <Modal open={adding} onClose={() => setAdding(false)} title="Kategori baru">
        <CategoryForm
          onSubmit={async (values) => {
            await addCategory(values);
            setAdding(false);
            showToast(`Kategori ${values.name} ditambahkan`);
          }}
          onCancel={() => setAdding(false)}
        />
      </Modal>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Ubah kategori">
        {editing ? (
          <CategoryForm
            key={editing.id}
            initial={editing}
            onSubmit={async (values) => {
              await updateCategory(editing.id, values);
              setEditing(null);
              showToast("Perubahan tersimpan");
            }}
            onCancel={() => setEditing(null)}
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={confirming !== null}
        title={`Hapus kategori ${confirming?.name ?? ""}?`}
        description={`Transaksi lama tetap tersimpan, tetapi tampil sebagai “Tanpa kategori”.`}
        confirmLabel="Hapus"
        destructive
        onConfirm={async () => {
          if (!confirming) return;
          try {
            await deleteCategory(confirming.id);
            showToast("Kategori dihapus");
          } catch (error) {
            showToast(error instanceof Error ? error.message : "Gagal menghapus kategori", {
              error: true,
            });
          }
        }}
        onClose={() => setConfirming(null)}
      />
    </div>
  );
}
