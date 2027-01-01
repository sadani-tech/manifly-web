"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Check, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { DebtForm, type DebtFormValues } from "@/components/debts/DebtForm";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Chip, ChipRow, SearchField, SortSelect } from "@/components/shared/ListControls";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { StatTile } from "@/components/shared/StatTile";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrency } from "@/hooks/useCurrency";
import { debtsApi, type ApiDebt } from "@/lib/api";
import { DEFAULT_CURRENCY } from "@/lib/constants";
import { daysFromToday, formatDay, matchesQuery, relativeDay } from "@/lib/listing";
import { cn } from "@/lib/utils";
import { showToast } from "@/store/toastStore";

type Filter = "active" | "owed_to_me" | "i_owe" | "overdue" | "settled";
type Sort = "due" | "amount_desc" | "amount_asc" | "name" | "newest";

const SORTS: ReadonlyArray<{ value: Sort; label: string }> = [
  { value: "due", label: "Jatuh tempo terdekat" },
  { value: "amount_desc", label: "Nominal terbesar" },
  { value: "amount_asc", label: "Nominal terkecil" },
  { value: "name", label: "Nama A–Z" },
  { value: "newest", label: "Terbaru dicatat" },
];

const isOverdue = (debt: ApiDebt) =>
  !debt.settledAt && !!debt.dueDate && daysFromToday(debt.dueDate) < 0;

const FILTERS: Record<Filter, { label: string; test: (debt: ApiDebt) => boolean }> = {
  active: { label: "Belum lunas", test: (debt) => !debt.settledAt },
  i_owe: { label: "Utang", test: (debt) => !debt.settledAt && debt.direction === "i_owe" },
  owed_to_me: {
    label: "Piutang",
    test: (debt) => !debt.settledAt && debt.direction === "owed_to_me",
  },
  overdue: { label: "Lewat tempo", test: isOverdue },
  settled: { label: "Lunas", test: (debt) => !!debt.settledAt },
};

const COMPARE: Record<Sort, (a: ApiDebt, b: ApiDebt) => number> = {
  // No due date goes last: nothing is pressing about it.
  due: (a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"),
  amount_desc: (a, b) => Number(b.amount) - Number(a.amount),
  amount_asc: (a, b) => Number(a.amount) - Number(b.amount),
  name: (a, b) => a.counterpartyName.localeCompare(b.counterpartyName, "id"),
  newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
};

export default function DebtsPage() {
  const { fmt } = useCurrency();
  const [debts, setDebts] = useState<ApiDebt[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [filter, setFilter] = useState<Filter>("active");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("due");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ApiDebt | null>(null);
  const [confirming, setConfirming] = useState<ApiDebt | null>(null);

  const load = useCallback(
    () =>
      debtsApi
        .getAll()
        .then((data) => {
          setDebts(data);
          setStatus("ready");
        })
        .catch(() => setStatus("error")),
    [],
  );
  useEffect(() => {
    void load();
  }, [load]);

  const money = (value: number) => fmt(value, { from: DEFAULT_CURRENCY });
  const total = (key: "i_owe" | "owed_to_me") =>
    debts.filter(FILTERS[key].test).reduce((sum, debt) => sum + Number(debt.amount), 0);
  const overdueCount = (direction: ApiDebt["direction"]) =>
    debts.filter((debt) => debt.direction === direction && isOverdue(debt)).length;

  const visible = useMemo(
    () =>
      debts
        .filter(FILTERS[filter].test)
        .filter((debt) =>
          matchesQuery(query, [debt.counterpartyName, debt.notes], Number(debt.amount)),
        )
        .sort(COMPARE[sort]),
    [debts, filter, query, sort],
  );
  const people = useMemo(
    () => [...new Set(debts.map((debt) => debt.counterpartyName))].sort(),
    [debts],
  );

  const replace = (updated: ApiDebt) =>
    setDebts((current) => current.map((debt) => (debt.id === updated.id ? updated : debt)));

  const setSettled = async (debt: ApiDebt, settled: boolean) => {
    try {
      replace(await (settled ? debtsApi.settle(debt.id) : debtsApi.unsettle(debt.id)));
      showToast(
        settled
          ? `${debt.counterpartyName} ditandai lunas`
          : `${debt.counterpartyName} kembali belum lunas`,
        { action: { label: "Urungkan", onClick: () => void setSettled(debt, !settled) } },
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal memperbarui", { error: true });
    }
  };

  const handleSubmit = async (values: DebtFormValues) => {
    if (editing) {
      replace(await debtsApi.update(editing.id, values));
      setEditing(null);
      showToast("Perubahan tersimpan");
      return;
    }
    await debtsApi.create({
      ...values,
      notes: values.notes ?? undefined,
      dueDate: values.dueDate ?? undefined,
    });
    await load();
    setAdding(false);
    showToast("Catatan tersimpan");
  };

  const dueText = (debt: ApiDebt) => {
    if (debt.settledAt) return `Lunas ${formatDay(debt.settledAt)}`;
    if (!debt.dueDate) return "Tanpa jatuh tempo";
    const near = Math.abs(daysFromToday(debt.dueDate)) <= 30;
    return near ? relativeDay(debt.dueDate) : `Tempo ${formatDay(debt.dueDate)}`;
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Janji yang tetap tercatat"
        title="Utang piutang"
        description="Siapa berutang ke siapa, dan kapan jatuh temponya."
        actions={
          <Button onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Tambah
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3">
        {(["i_owe", "owed_to_me"] as const).map((key) => (
          <StatTile
            key={key}
            label={key === "i_owe" ? "Aku berutang" : "Orang lain berutang"}
            value={money(total(key))}
            tone={key === "owed_to_me" ? "income" : undefined}
            active={filter === key}
            onClick={() => setFilter(filter === key ? "active" : key)}
            hint={
              overdueCount(key) > 0 ? (
                <span className="font-semibold text-destructive">
                  {overdueCount(key)} lewat tempo
                </span>
              ) : (
                `${debts.filter(FILTERS[key].test).length} catatan`
              )
            }
          />
        ))}
      </div>

      {debts.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <SearchField
              label="Cari utang piutang"
              placeholder="Cari nama atau catatan"
              value={query}
              onChange={setQuery}
            />
            <SortSelect value={sort} onChange={setSort} options={SORTS} />
          </div>
          <ChipRow label="Filter utang piutang">
            {(Object.keys(FILTERS) as Filter[]).map((key) => (
              <Chip
                key={key}
                active={filter === key}
                count={debts.filter(FILTERS[key].test).length}
                onClick={() => setFilter(key)}
              >
                {FILTERS[key].label}
              </Chip>
            ))}
          </ChipRow>
        </div>
      ) : null}

      {status === "loading" ? (
        <div role="status" aria-label="Memuat utang piutang" className="space-y-2">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-16" />
          ))}
        </div>
      ) : status === "error" ? (
        <EmptyState
          title="Catatan belum bisa dimuat"
          description="Periksa koneksimu, lalu coba lagi."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setStatus("loading");
                void load();
              }}
            >
              Coba lagi
            </Button>
          }
        />
      ) : debts.length === 0 ? (
        <EmptyState
          title="Belum ada utang piutang"
          description="Catat pinjaman ke atau dari teman supaya tidak ada yang lupa."
          action={
            <Button onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" /> Catat yang pertama
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="Tidak ada yang cocok"
          description={
            query
              ? `Tidak ada hasil untuk “${query}” di ${FILTERS[filter].label.toLowerCase()}.`
              : `Tidak ada catatan di ${FILTERS[filter].label.toLowerCase()}.`
          }
          action={
            <Button
              variant="outline"
              onClick={() => {
                setQuery("");
                setFilter("active");
              }}
            >
              Lihat yang belum lunas
            </Button>
          }
        />
      ) : (
        <ListCard label="Daftar utang piutang">
          {visible.map((debt) => {
            const receivable = debt.direction === "owed_to_me";
            const Icon = receivable ? ArrowDownLeft : ArrowUpRight;
            return (
              <ListRow
                key={debt.id}
                onOpen={() => setEditing(debt)}
                openLabel={`Ubah catatan ${debt.counterpartyName}`}
                muted={!!debt.settledAt}
                icon={
                  <span
                    aria-hidden
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      receivable ? "bg-brand-lime text-brand-navy" : "bg-muted text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                }
                title={debt.counterpartyName}
                details={
                  <>
                    <span className="sr-only sm:not-sr-only">
                      {receivable ? "Piutang" : "Utang"} ·{" "}
                    </span>
                    <span className={cn(isOverdue(debt) && "font-bold text-destructive")}>
                      {dueText(debt)}
                    </span>
                    {debt.notes ? <span className="block truncate">{debt.notes}</span> : null}
                  </>
                }
                value={
                  <span className={cn(receivable && "text-income")}>
                    {money(Number(debt.amount))}
                  </span>
                }
                actions={
                  <>
                    {debt.settledAt ? null : (
                      <Button
                        variant="outline"
                        className="w-10 px-0 sm:w-auto sm:px-3.5"
                        aria-label={`Tandai ${debt.counterpartyName} lunas`}
                        onClick={() => void setSettled(debt, true)}
                      >
                        <Check className="h-4 w-4" />
                        <span className="hidden sm:inline">Lunas</span>
                      </Button>
                    )}
                    <Menu
                      label={`Aksi untuk ${debt.counterpartyName}`}
                      items={[
                        {
                          label: "Ubah",
                          icon: <Pencil className="h-4 w-4" />,
                          onSelect: () => setEditing(debt),
                        },
                        debt.settledAt
                          ? {
                              label: "Batalkan lunas",
                              icon: <Undo2 className="h-4 w-4" />,
                              onSelect: () => void setSettled(debt, false),
                            }
                          : {
                              label: "Tandai lunas",
                              icon: <Check className="h-4 w-4" />,
                              onSelect: () => void setSettled(debt, true),
                            },
                        {
                          label: "Hapus",
                          icon: <Trash2 className="h-4 w-4" />,
                          destructive: true,
                          onSelect: () => setConfirming(debt),
                        },
                      ]}
                    />
                  </>
                }
              />
            );
          })}
        </ListCard>
      )}

      <Modal
        open={adding || editing !== null}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
        title={editing ? "Ubah catatan" : "Catat utang piutang"}
      >
        <DebtForm
          key={editing?.id ?? "new"}
          initial={editing ?? undefined}
          people={people}
          onSubmit={handleSubmit}
          onCancel={() => {
            setAdding(false);
            setEditing(null);
          }}
        />
      </Modal>

      <ConfirmDialog
        open={confirming !== null}
        title="Hapus catatan ini?"
        description={
          confirming
            ? `Catatan ${confirming.counterpartyName} sebesar ${money(Number(confirming.amount))} akan dihapus permanen. Kalau sudah dibayar, lebih baik tandai lunas.`
            : undefined
        }
        confirmLabel="Hapus"
        destructive
        onConfirm={async () => {
          if (!confirming) return;
          try {
            await debtsApi.delete(confirming.id);
            setDebts((current) => current.filter((debt) => debt.id !== confirming.id));
            showToast("Catatan dihapus");
          } catch (error) {
            showToast(error instanceof Error ? error.message : "Gagal menghapus", {
              error: true,
            });
          }
        }}
        onClose={() => setConfirming(null)}
      />
    </div>
  );
}
