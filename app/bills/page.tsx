"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRightLeft, CalendarDays, CreditCard, Layers, Plus } from "lucide-react";
import { BillCalendar } from "@/components/bills/BillCalendar";
import { BillPanel } from "@/components/bills/BillPanel";
import { BillStack } from "@/components/bills/BillStack";
import { SubscriptionForm } from "@/components/plan/SubscriptionForm";
import { TransferForm } from "@/components/pockets/TransferForm";
import { RecurringModal } from "@/components/recurring/RecurringModal";
import { EmptyState } from "@/components/shared/EmptyState";
import { SearchField, SortSelect } from "@/components/shared/ListControls";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { monthName, MonthSwitcher, shiftMonth } from "@/components/shared/MonthSwitcher";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories } from "@/hooks/useCategories";
import { useMoney } from "@/hooks/useMoney";
import {
  billsApi,
  trackedSubscriptionsApi,
  type ApiBill,
  type ApiBillMonth,
  type ApiRecurring,
  type ApiTrackedSubscription,
  type BillRef,
} from "@/lib/api";
import { billColors } from "@/lib/bills";
import { formatDay, matchesQuery, relativeDay } from "@/lib/listing";
import { cn, monthKey, todayISO } from "@/lib/utils";
import { useAccountStore } from "@/store/accountStore";
import { useRecurringStore } from "@/store/recurringStore";
import { showToast } from "@/store/toastStore";
import { useTransactionStore } from "@/store/transactionStore";
import { useUIStore } from "@/store/uiStore";

type Sort = "due" | "amount" | "name";
type Dialog =
  | { kind: "bill"; bill: ApiBill }
  | { kind: "form"; initial?: ApiTrackedSubscription }
  | { kind: "recurring"; item: ApiRecurring }
  | { kind: "card"; accountId: string };

const SORTS: ReadonlyArray<{ value: Sort; label: string }> = [
  { value: "due", label: "Jatuh tempo terdekat" },
  { value: "amount", label: "Nominal terbesar" },
  { value: "name", label: "Nama A–Z" },
];

const COMPARE: Record<Sort, (a: ApiBill, b: ApiBill) => number> = {
  due: (a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name, "id"),
  amount: (a, b) => b.amount - a.amount,
  name: (a, b) => a.name.localeCompare(b.name, "id"),
};

const VIEWS = [
  { value: "stack", label: "Tumpukan kartu", icon: Layers },
  { value: "calendar", label: "Kalender", icon: CalendarDays },
] as const;

// Shorter lists are in view already; searching them only costs room.
const SEARCH_FROM = 8;
// The API looks this far ahead.
const MONTHS_AHEAD = 24;

const message = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

export default function BillsPage() {
  const thisMonth = monthKey(todayISO());
  const { money } = useMoney();
  const { categories } = useCategories();
  const accounts = useAccountStore((state) => state.accounts);
  const activePocketId = useAccountStore((state) => state.activeAccountId);
  const fetchAccounts = useAccountStore((state) => state.fetchAccounts);
  const fetchTransactions = useTransactionStore((state) => state.fetchTransactions);
  const fetchRecurrings = useRecurringStore((state) => state.fetchRecurrings);
  const toggleActive = useRecurringStore((state) => state.toggleActive);

  const [month, setMonth] = useState(thisMonth);
  const [data, setData] = useState<ApiBillMonth | null>(null);
  const [error, setError] = useState<string | null>(null);
  const view = useUIStore((state) => state.billView);
  const setView = useUIStore((state) => state.setBillView);
  const [sort, setSort] = useState<Sort>("due");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);

  const load = useCallback(async () => {
    try {
      const next = await billsApi.month(month);
      setData(next);
      setError(null);
    } catch (reason) {
      setError(message(reason, "Tagihan belum bisa dimuat."));
    }
  }, [month]);
  useEffect(() => {
    void load();
  }, [load]);

  const changeMonth = (next: string) => {
    if (next > shiftMonth(thisMonth, MONTHS_AHEAD)) return;
    setQuery("");
    setMonth(next);
  };

  const pockets = useMemo(
    () =>
      accounts.filter(
        (pocket) => !pocket.archivedAt && !pocket.readOnly && pocket.role !== "viewer",
      ),
    [accounts],
  );
  const expenseCategories = useMemo(
    () =>
      categories.filter(
        (category) => !category.archivedAt && !category.readOnly && category.type !== "income",
      ),
    [categories],
  );

  const ready = data?.month === month ? data : null;
  const items = useMemo(() => ready?.items ?? [], [ready]);
  const colorOf = useMemo(() => billColors(items), [items]);
  const shown = useMemo(
    () =>
      items
        .filter((bill) =>
          matchesQuery(query, [bill.name, bill.category?.name, bill.accountName], bill.amount),
        )
        // What is done goes to the bottom, whichever order is chosen.
        .sort(
          (a, b) =>
            Number(a.status !== "unpaid") - Number(b.status !== "unpaid") || COMPARE[sort](a, b),
        ),
    [items, query, sort],
  );

  /** Close the dialog, then refresh everything a payment touches. */
  const finish = async (text: string, undoable?: BillRef) => {
    close();
    showToast(
      text,
      undoable
        ? {
            action: {
              label: "Urungkan",
              onClick: () =>
                void billsApi
                  .undo(undoable)
                  .then(() => finish("Dibatalkan"))
                  .catch((reason) =>
                    showToast(message(reason, "Gagal dibatalkan"), { error: true }),
                  ),
            },
          }
        : undefined,
    );
    await Promise.all([
      load(),
      fetchTransactions(),
      fetchAccounts(),
      fetchRecurrings().catch(() => undefined),
    ]);
  };

  const edit = async (bill: ApiBill) => {
    try {
      if (bill.source === "recurring") {
        await fetchRecurrings();
        const item = useRecurringStore
          .getState()
          .recurrings.find((entry) => entry.id === bill.sourceId);
        if (item) return setDialog({ kind: "recurring", item });
      } else {
        const initial = (await trackedSubscriptionsApi.list()).find(
          (entry) => entry.id === bill.sourceId,
        );
        if (initial) return setDialog({ kind: "form", initial });
      }
      showToast("Tagihan ini sudah tidak ada", { error: true });
      await load();
    } catch (reason) {
      showToast(message(reason, "Tagihan belum bisa dibuka"), { error: true });
    }
  };

  const setActive = async (bill: ApiBill, active: boolean) => {
    if (bill.source === "recurring") await toggleActive(bill.sourceId, active);
    else
      await trackedSubscriptionsApi.update(bill.sourceId, {
        status: active ? "active" : "cancelled",
      });
    await load();
  };

  const stop = async (bill: ApiBill) => {
    close();
    try {
      await setActive(bill, false);
      showToast(`${bill.name} dihentikan`, {
        action: {
          label: "Urungkan",
          onClick: () =>
            void setActive(bill, true).catch((reason) =>
              showToast(message(reason, "Gagal diaktifkan lagi"), { error: true }),
            ),
        },
      });
    } catch (reason) {
      showToast(message(reason, "Gagal dihentikan"), { error: true });
    }
  };

  const [main, ...others] = ready?.summary ?? [];
  const percent = main?.total ? Math.floor((main.paid / main.total) * 100) : 0;
  const open = (bill: ApiBill) => setDialog({ kind: "bill", bill });

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Jangan sampai telat"
        title="Tagihan"
        description="Semua yang harus dibayar bulan ini, dari langganan sampai pengeluaran rutin."
        actions={
          <Button onClick={() => setDialog({ kind: "form" })} disabled={pockets.length === 0}>
            <Plus className="h-4 w-4" /> Tambah
          </Button>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-4 lg:sticky lg:top-24">
          <section
            aria-label={`Ringkasan ${monthName(month)}`}
            className="mf-card @container rounded-2xl border border-border bg-card p-3 sm:p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <MonthSwitcher month={month} onChange={changeMonth} />
              {month === thisMonth ? null : (
                <Button variant="ghost" size="sm" onClick={() => changeMonth(thisMonth)}>
                  Bulan ini
                </Button>
              )}
            </div>
            <div className="px-2 pb-1 pt-3">
              {!ready ? (
                <Skeleton className="h-28" />
              ) : main ? (
                <>
                  <p className="text-sm text-muted-foreground">Sisa tagihan</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-[clamp(1.4rem,9.5cqw,2.2rem)] font-black leading-tight tabular-nums">
                      {money(main.remaining, main.currency)}
                    </span>
                    <span className="rounded-full bg-brand-lime px-2.5 py-1 text-xs font-bold text-brand-navy">
                      {percent}% lunas
                    </span>
                  </p>
                  <div
                    role="progressbar"
                    aria-label="Bagian tagihan yang sudah lunas"
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
                  >
                    <div
                      className="h-full rounded-full bg-[#7fa52f] transition-[width] duration-500 dark:bg-brand-lime"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <dl className="mt-3 space-y-1.5 text-sm">
                    {(
                      [
                        [`Total ${main.count} tagihan`, main.total],
                        [`Lunas ${main.paidCount}`, main.paid],
                      ] as const
                    ).map(([label, value]) => (
                      <div key={label} className="flex items-baseline justify-between gap-3">
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="font-bold tabular-nums">{money(value, main.currency)}</dd>
                      </div>
                    ))}
                    {others.map((row) => (
                      <div key={row.currency} className="flex items-baseline justify-between gap-3">
                        <dt className="text-muted-foreground">Sisa dalam {row.currency}</dt>
                        <dd className="font-bold tabular-nums">
                          {money(row.remaining, row.currency)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <p className="pb-2 text-sm text-muted-foreground">
                  Belum ada tagihan di bulan ini.
                </p>
              )}
            </div>
          </section>

          {ready?.earlier ? (
            <button
              type="button"
              onClick={() => changeMonth(ready.earlier!.month)}
              className="focus-ring flex w-full items-center justify-between gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-left text-sm"
            >
              <span>
                <strong>{ready.earlier.count} tagihan</strong> sebelum bulan ini belum ditandai.
              </span>
              <span className="shrink-0 font-semibold underline underline-offset-4">Lihat</span>
            </button>
          ) : null}
        </div>

        <div className="min-w-0 space-y-4">
          {items.length > 0 ? (
            <div className="flex items-center gap-2">
              {items.length >= SEARCH_FROM && view === "stack" ? (
                <SearchField
                  label="Cari tagihan"
                  placeholder="Cari tagihan"
                  value={query}
                  onChange={setQuery}
                />
              ) : (
                <h3 className="min-w-0 flex-1 text-lg font-bold">
                  {view === "stack" ? "Daftar tagihan" : "Kalender tagihan"}
                </h3>
              )}
              {view === "stack" ? (
                <SortSelect value={sort} onChange={setSort} options={SORTS} />
              ) : null}
              <div
                role="group"
                aria-label="Tampilan"
                className="flex shrink-0 gap-1 rounded-xl bg-muted p-1"
              >
                {VIEWS.map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    type="button"
                    aria-label={label}
                    title={label}
                    aria-pressed={view === value}
                    onClick={() => setView(value)}
                    className={cn(
                      "focus-ring flex h-9 w-10 items-center justify-center rounded-lg transition-colors sm:h-8",
                      view === value
                        ? "bg-brand-navy text-white shadow-sm dark:bg-brand-lime dark:text-brand-navy"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {error && !ready ? (
            <div role="alert" className="rounded-xl bg-destructive/10 p-4 text-sm text-destructive">
              <p>{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => void load()}>
                Coba lagi
              </Button>
            </div>
          ) : !ready ? (
            <div role="status" aria-label="Memuat tagihan" className="space-y-2">
              {[0, 1, 2].map((key) => (
                <Skeleton key={key} className="h-16" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              title={`Belum ada tagihan di ${monthName(month)}`}
              description="Tambahkan listrik, internet, atau langganan. Manifly mengingatkan sebelum jatuh tempo, dan pengeluaran rutinmu ikut muncul di sini."
              action={
                <Button
                  onClick={() => setDialog({ kind: "form" })}
                  disabled={pockets.length === 0}
                >
                  <Plus className="h-4 w-4" /> Tambah tagihan
                </Button>
              }
            />
          ) : view === "calendar" ? (
            <BillCalendar key={month} month={month} bills={items} colorOf={colorOf} onOpen={open} />
          ) : shown.length > 0 ? (
            <BillStack
              bills={shown}
              label={`Tagihan ${monthName(month)}`}
              colorOf={colorOf}
              onOpen={open}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Tidak ada tagihan “{query}”.</p>
          )}

          {ready && ready.creditCards.length > 0 ? (
            <section aria-label="Tagihan kartu kredit" className="pt-2">
              <h3 className="text-lg font-bold">Kartu kredit</h3>
              <p className="mb-2 text-sm text-muted-foreground">
                Tidak ikut dijumlahkan di atas, karena tagihan yang dibayar pakai kartu sudah
                termasuk di sini.
              </p>
              <ListCard>
                {ready.creditCards.map((card) => (
                  <ListRow
                    key={card.accountId}
                    icon={
                      <span
                        aria-hidden
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-brand-lime"
                      >
                        <CreditCard className="h-[1.1rem] w-[1.1rem]" />
                      </span>
                    }
                    title={card.name}
                    details={
                      <>
                        <strong className="block text-sm tabular-nums text-foreground">
                          {money(card.amount, card.currency)}
                        </strong>
                        {card.dueDate
                          ? `Jatuh tempo ${formatDay(card.dueDate, { day: "numeric", month: "short" })}, ${relativeDay(card.dueDate).toLowerCase()}`
                          : "Tanggal jatuh tempo belum diisi"}
                      </>
                    }
                    actions={
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pockets.filter((pocket) => pocket.ownership === "owned").length < 2}
                        onClick={() => setDialog({ kind: "card", accountId: card.accountId })}
                      >
                        <ArrowRightLeft className="h-4 w-4" /> Bayar
                      </Button>
                    }
                  />
                ))}
              </ListCard>
            </section>
          ) : null}
        </div>
      </div>

      <Modal
        open={dialog?.kind === "bill"}
        onClose={close}
        title={dialog?.kind === "bill" ? dialog.bill.name : ""}
        description={
          dialog?.kind === "bill"
            ? `Jatuh tempo ${formatDay(dialog.bill.dueDate)}${
                dialog.bill.status === "unpaid"
                  ? ` · ${relativeDay(dialog.bill.dueDate).toLowerCase()}`
                  : ""
              }`
            : undefined
        }
      >
        {dialog?.kind === "bill" ? (
          <BillPanel
            bill={dialog.bill}
            pockets={pockets}
            categories={expenseCategories}
            onDone={finish}
            onEdit={() => void edit(dialog.bill)}
            onStop={() => void stop(dialog.bill)}
          />
        ) : null}
      </Modal>
      <Modal
        open={dialog?.kind === "form"}
        onClose={close}
        title={dialog?.kind === "form" && dialog.initial ? "Ubah tagihan" : "Tagihan baru"}
      >
        {dialog?.kind === "form" ? (
          <SubscriptionForm
            noun="tagihan"
            initial={dialog.initial}
            pockets={pockets}
            categories={expenseCategories}
            defaultPocketId={activePocketId ?? undefined}
            onDone={async (text) => {
              close();
              showToast(text);
              await load();
            }}
            onCancel={close}
          />
        ) : null}
      </Modal>
      <RecurringModal
        open={dialog?.kind === "recurring"}
        editing={dialog?.kind === "recurring" ? dialog.item : null}
        onClose={() => {
          close();
          void load();
        }}
      />
      <Modal open={dialog?.kind === "card"} onClose={close} title="Bayar kartu kredit">
        {dialog?.kind === "card" ? (
          <TransferForm
            pockets={pockets.filter((pocket) => pocket.ownership === "owned")}
            initialDestinationId={dialog.accountId}
            onDone={() => finish("Pembayaran kartu tercatat")}
            onCancel={close}
          />
        ) : null}
      </Modal>
    </div>
  );
}
