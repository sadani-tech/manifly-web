"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { addMonths, endOfMonth, format, parseISO } from "date-fns";
import { ChevronLeft, ChevronRight, Copy, List, Pencil, Plus, Trash2 } from "lucide-react";
import { BudgetForm } from "@/components/budget/BudgetForm";
import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Chip, ChipRow, SearchField, SortSelect } from "@/components/shared/ListControls";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useBudgetProgress, type BudgetRow } from "@/hooks/useBudgetProgress";
import { useCategories } from "@/hooks/useCategories";
import { useCurrency } from "@/hooks/useCurrency";
import { useLedgerCurrency } from "@/hooks/useLedgerCurrency";
import { useTransactions } from "@/hooks/useTransactions";
import { formatDay, matchesQuery } from "@/lib/listing";
import { cn, monthKey, todayISO } from "@/lib/utils";
import { useBudgetStore } from "@/store/budgetStore";
import { showToast } from "@/store/toastStore";
import { useTransactionStore } from "@/store/transactionStore";

type Sort = "ratio" | "left" | "amount" | "name";
type Filter = "all" | BudgetRow["status"];

const SORTS: ReadonlyArray<{ value: Sort; label: string }> = [
  { value: "ratio", label: "Paling terpakai" },
  { value: "left", label: "Sisa paling sedikit" },
  { value: "amount", label: "Batas terbesar" },
  { value: "name", label: "Nama A–Z" },
];

const COMPARE: Record<Sort, (a: BudgetRow, b: BudgetRow) => number> = {
  ratio: (a, b) => b.ratio - a.ratio,
  left: (a, b) => a.limit - a.spent - (b.limit - b.spent),
  amount: (a, b) => b.limit - a.limit,
  name: (a, b) => a.name.localeCompare(b.name, "id"),
};

const FILTERS: ReadonlyArray<{ key: Filter; label: string }> = [
  { key: "all", label: "Semua" },
  { key: "over", label: "Lewat batas" },
  { key: "warning", label: "Hampir habis" },
  { key: "safe", label: "Aman" },
];

// Below this many budgets everything is visible at once; search would be noise.
const SEARCH_FROM = 6;

const shiftMonth = (month: string, by: number) =>
  format(addMonths(parseISO(`${month}-01`), by), "yyyy-MM");

const lastDayOf = (month: string) =>
  format(endOfMonth(parseISO(`${month}-01`)), "yyyy-MM-dd");

export default function BudgetPage() {
  const router = useRouter();
  const { loading, fetchBudgets, upsertBudget, deleteBudget, copyFromPreviousMonth } =
    useBudgetStore();
  const { categories } = useCategories();
  const { transactions } = useTransactions();
  const replaceFilters = useTransactionStore((state) => state.replaceFilters);
  const { fmt } = useCurrency();
  const ledgerCurrency = useLedgerCurrency();
  const money = (value: number) => fmt(value, { from: ledgerCurrency });

  const thisMonth = monthKey(todayISO());
  const [month, setMonth] = useState(thisMonth);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("ratio");
  const [form, setForm] = useState<{
    categoryId: string;
    amount: number | null;
    editing: boolean;
  } | null>(null);
  const [confirming, setConfirming] = useState<BudgetRow | null>(null);
  const [copying, setCopying] = useState(false);

  useEffect(() => {
    void fetchBudgets(month);
  }, [month, fetchBudgets]);

  const { ready, rows, total, unbudgeted } = useBudgetProgress(month);
  const monthName = formatDay(`${month}-01`, { month: "long", year: "numeric" });
  const lastDay = lastDayOf(month);
  const left = total.limit - total.spent;
  const daysLeft =
    month === thisMonth ? Number(lastDay.slice(8)) - Number(todayISO().slice(8)) + 1 : 0;

  const visible = useMemo(
    () =>
      rows
        .filter((row) => filter === "all" || row.status === filter)
        .filter((row) => matchesQuery(query, [row.name], row.limit))
        .sort(COMPARE[sort]),
    [rows, filter, query, sort],
  );

  const available = categories.filter(
    (category) =>
      !category.archivedAt &&
      !category.readOnly &&
      category.type !== "income" &&
      (form?.editing
        ? category.id === form.categoryId
        : !rows.some((row) => row.budget.categoryId === category.id)),
  );

  const spentOf = (categoryId: string) =>
    transactions
      .filter(
        (tx) =>
          tx.type === "expense" && tx.categoryId === categoryId && tx.date.startsWith(month),
      )
      .reduce((sum, tx) => sum + tx.amount, 0);

  const showTransactions = (categoryId: string) => {
    replaceFilters({
      type: "expense",
      categoryIds: [categoryId],
      dateFrom: `${month}-01`,
      dateTo: lastDay,
    });
    router.push("/transactions");
  };

  const openNew = (categoryId = "") => setForm({ categoryId, amount: null, editing: false });

  const copyPrevious = async () => {
    setCopying(true);
    try {
      await copyFromPreviousMonth(month);
      const copied = useBudgetStore
        .getState()
        .budgets.filter((budget) => budget.month === month).length;
      showToast(
        copied > rows.length
          ? `${copied - rows.length} budget disalin dari bulan lalu`
          : "Tidak ada budget baru untuk disalin dari bulan lalu",
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal menyalin budget", {
        error: true,
      });
    } finally {
      setCopying(false);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Rencana yang ramah"
        title="Budget"
        description="Batas belanja per kategori, lengkap dengan sisanya."
        actions={
          <Button onClick={() => openNew()}>
            <Plus className="h-4 w-4" /> Tambah
          </Button>
        }
      />

      <section
        aria-label={`Ringkasan ${monthName}`}
        className="mf-card rounded-2xl border border-border bg-card p-3 sm:p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Bulan sebelumnya"
              onClick={() => setMonth(shiftMonth(month, -1))}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <h2 className="min-w-32 text-center text-base font-bold capitalize">{monthName}</h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Bulan berikutnya"
              onClick={() => setMonth(shiftMonth(month, 1))}
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </div>
          <div className="flex items-center gap-1">
            {month === thisMonth ? null : (
              <Button variant="ghost" size="sm" onClick={() => setMonth(thisMonth)}>
                Bulan ini
              </Button>
            )}
            <Menu
              label="Aksi budget"
              disabled={copying}
              items={[
                {
                  label: "Salin dari bulan lalu",
                  icon: <Copy className="h-4 w-4" />,
                  onSelect: () => void copyPrevious(),
                },
              ]}
            />
          </div>
        </div>
        {rows.length > 0 ? (
          <div className="px-2 pb-1 pt-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">
                  {left >= 0 ? "Sisa budget" : "Lewat dari budget"}
                </p>
                <p
                  className={cn(
                    "text-2xl font-black leading-tight tabular-nums sm:text-3xl",
                    left < 0 && "text-destructive",
                  )}
                >
                  {money(Math.abs(left))}
                </p>
              </div>
              {left > 0 && daysLeft > 0 ? (
                <p className="text-right text-xs text-muted-foreground">
                  Aman dipakai
                  <strong className="block text-sm tabular-nums text-foreground">
                    {money(Math.floor(left / daysLeft))}/hari
                  </strong>
                </p>
              ) : null}
            </div>
            <ProgressBar
              ratio={total.ratio}
              status={total.status}
              label="Total budget terpakai"
              className="mt-3 h-2.5"
            />
            <p className="mt-2 text-xs tabular-nums text-muted-foreground">
              Terpakai {money(total.spent)} dari {money(total.limit)}
            </p>
          </div>
        ) : null}
      </section>

      {rows.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2">
          {rows.length >= SEARCH_FROM ? (
            <SearchField
              label="Cari budget"
              placeholder="Cari kategori"
              value={query}
              onChange={setQuery}
              className="basis-3/5 sm:max-w-xs"
            />
          ) : null}
          <ChipRow
            label="Filter budget"
            className={
              rows.length >= SEARCH_FROM
                ? "order-last basis-full"
                : "mx-0 min-w-0 flex-1 px-0"
            }
          >
            {FILTERS.map(({ key, label }) => (
              <Chip
                key={key}
                active={filter === key}
                count={
                  key === "all"
                    ? rows.length
                    : rows.filter((row) => row.status === key).length
                }
                onClick={() => setFilter(key)}
              >
                {label}
              </Chip>
            ))}
          </ChipRow>
          <SortSelect value={sort} onChange={setSort} options={SORTS} />
        </div>
      ) : null}

      {(loading || !ready) && rows.length === 0 ? (
        <div role="status" aria-label="Memuat budget" className="space-y-2">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-20" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          title={`Belum ada budget untuk ${monthName}`}
          description="Mulai dari satu kategori yang paling sering bikin boros."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={() => void copyPrevious()} disabled={copying}>
                <Copy className="h-4 w-4" /> Salin bulan lalu
              </Button>
              <Button onClick={() => openNew()}>
                <Plus className="h-4 w-4" /> Buat budget
              </Button>
            </div>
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
              Lihat semua budget
            </Button>
          }
        />
      ) : (
        <ListCard label="Daftar budget">
          {visible.map((row) => (
            <ListRow
              key={row.budget.id}
              className="pb-3"
              onOpen={() => showTransactions(row.budget.categoryId)}
              openLabel={`Lihat transaksi ${row.name} ${monthName}`}
              icon={
                <CategoryIcon
                  category={{
                    color: row.color,
                    icon:
                      categories.find((category) => category.id === row.budget.categoryId)
                        ?.icon ?? row.budget.category?.icon,
                  }}
                />
              }
              title={row.name}
              details={`${money(row.spent)} dari ${money(row.limit)}`}
              value={
                <span
                  className={cn(
                    "block text-right",
                    row.status === "over" && "text-destructive",
                    row.status === "warning" && "text-amber-700 dark:text-amber-400",
                  )}
                >
                  <span className="block text-xs font-medium text-muted-foreground">
                    {row.status === "over" ? "Lewat" : "Sisa"}
                  </span>
                  {money(Math.abs(row.limit - row.spent))}
                </span>
              }
              actions={
                <Menu
                  label={`Aksi budget ${row.name}`}
                  items={[
                    {
                      label: "Lihat transaksi",
                      icon: <List className="h-4 w-4" />,
                      onSelect: () => showTransactions(row.budget.categoryId),
                    },
                    {
                      label: "Ubah batas",
                      icon: <Pencil className="h-4 w-4" />,
                      onSelect: () =>
                        setForm({
                          categoryId: row.budget.categoryId,
                          amount: row.limit,
                          editing: true,
                        }),
                    },
                    {
                      label: "Hapus",
                      icon: <Trash2 className="h-4 w-4" />,
                      destructive: true,
                      onSelect: () => setConfirming(row),
                    },
                  ]}
                />
              }
            >
              <ProgressBar
                ratio={row.ratio}
                status={row.status}
                label={`Budget ${row.name} terpakai`}
                className="mx-2"
              />
            </ListRow>
          ))}
        </ListCard>
      )}

      {rows.length > 0 && unbudgeted.length > 0 ? (
        <section aria-label="Pengeluaran tanpa budget">
          <h2 className="mb-2 text-sm font-bold">Ada pengeluaran tanpa budget</h2>
          <div className="flex flex-wrap gap-2">
            {unbudgeted.slice(0, 5).map(({ category, spent }) => (
              <button
                key={category.id}
                type="button"
                onClick={() => openNew(category.id)}
                className="focus-ring inline-flex min-h-10 items-center gap-2 rounded-full border border-dashed border-border bg-card/70 px-3.5 text-sm font-semibold hover:bg-accent"
              >
                <Plus className="h-4 w-4 text-muted-foreground" /> {category.name}
                <span className="font-normal tabular-nums text-muted-foreground">
                  {money(spent)}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.editing ? "Ubah batas budget" : "Budget baru"}
        description={monthName}
      >
        {form ? (
          <BudgetForm
            categories={available}
            initial={form}
            editing={form.editing}
            spentOf={spentOf}
            onSubmit={async (categoryId, amount) => {
              await upsertBudget(categoryId, amount, month);
              setForm(null);
              showToast("Budget tersimpan");
            }}
            onCancel={() => setForm(null)}
          />
        ) : null}
      </Modal>

      <ConfirmDialog
        open={confirming !== null}
        title={`Hapus budget ${confirming?.name ?? ""}?`}
        description={`Batas untuk ${monthName} dihapus. Transaksinya tetap ada.`}
        confirmLabel="Hapus"
        destructive
        onConfirm={async () => {
          if (!confirming) return;
          try {
            await deleteBudget(confirming.budget.id);
            showToast("Budget dihapus");
          } catch (error) {
            showToast(error instanceof Error ? error.message : "Gagal menghapus budget", {
              error: true,
            });
          }
        }}
        onClose={() => setConfirming(null)}
      />
    </div>
  );
}
