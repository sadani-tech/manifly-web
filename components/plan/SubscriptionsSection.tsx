"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Ban, Pause, Pencil, Play, Plus, SearchCheck } from "lucide-react";
import {
  SUBSCRIPTION_FREQUENCIES,
  SubscriptionForm,
} from "@/components/plan/SubscriptionForm";
import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { Chip, ChipRow, SortSelect } from "@/components/shared/ListControls";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/ui/button";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { useMoney } from "@/hooks/useMoney";
import {
  trackedSubscriptionsApi,
  type ApiAccount,
  type ApiTrackedSubscription,
  type SubscriptionCandidate,
} from "@/lib/api";
import { relativeDay } from "@/lib/listing";
import type { Category } from "@/lib/types";
import { showToast } from "@/store/toastStore";

type Filter = "active" | "paused" | "cancelled";
type Sort = "next" | "cost" | "name";

const FILTERS: ReadonlyArray<{ key: Filter; label: string }> = [
  { key: "active", label: "Aktif" },
  { key: "paused", label: "Dijeda" },
  { key: "cancelled", label: "Berhenti" },
];

const SORTS: ReadonlyArray<{ value: Sort; label: string }> = [
  { value: "next", label: "Tagihan terdekat" },
  { value: "cost", label: "Termahal per bulan" },
  { value: "name", label: "Nama A–Z" },
];

const nextCharge = (item: ApiTrackedSubscription) => item.upcomingAt ?? item.nextChargeAt;

const COMPARE: Record<
  Sort,
  (a: ApiTrackedSubscription, b: ApiTrackedSubscription) => number
> = {
  next: (a, b) => nextCharge(a).localeCompare(nextCharge(b)),
  cost: (a, b) => (b.monthlyCost ?? 0) - (a.monthlyCost ?? 0),
  name: (a, b) => a.merchant.localeCompare(b.merchant, "id"),
};

interface SubscriptionsSectionProps {
  subscriptions: ApiTrackedSubscription[];
  pockets: ApiAccount[];
  categories: Category[];
  activePocketId: string | null;
  onChanged: () => Promise<void>;
}

export function SubscriptionsSection({
  subscriptions,
  pockets,
  categories,
  activePocketId,
  onChanged,
}: SubscriptionsSectionProps) {
  const { money } = useMoney();
  const [filter, setFilter] = useState<Filter>("active");
  const [sort, setSort] = useState<Sort>("next");
  const [form, setForm] = useState<{ initial?: ApiTrackedSubscription } | null>(null);
  const [candidates, setCandidates] = useState<SubscriptionCandidate[] | null>(null);
  const [detecting, setDetecting] = useState(false);

  const visible = useMemo(
    () => subscriptions.filter((item) => item.status === filter).sort(COMPARE[sort]),
    [subscriptions, filter, sort],
  );

  // Totals only add up within one currency.
  const totals = useMemo(() => {
    const byCurrency = new Map<string, number>();
    for (const item of subscriptions)
      if (item.status === "active")
        byCurrency.set(
          item.currency,
          (byCurrency.get(item.currency) ?? 0) + (item.monthlyCost ?? 0),
        );
    return [...byCurrency.entries()];
  }, [subscriptions]);

  const writable = pockets.filter((pocket) => !pocket.readOnly && pocket.role !== "viewer");

  const fail = (error: unknown, fallback: string) =>
    showToast(error instanceof Error ? error.message : fallback, { error: true });

  const setStatus = async (
    item: ApiTrackedSubscription,
    status: ApiTrackedSubscription["status"],
    message: string,
  ) => {
    try {
      await trackedSubscriptionsApi.update(item.id, { status });
      showToast(message);
      await onChanged();
    } catch (error) {
      fail(error, "Gagal mengubah langganan");
    }
  };

  const detect = async () => {
    setDetecting(true);
    try {
      const found = await trackedSubscriptionsApi.detect();
      setCandidates(found);
    } catch (error) {
      fail(error, "Gagal membaca riwayat");
    } finally {
      setDetecting(false);
    }
  };

  const accept = async (candidate: SubscriptionCandidate) => {
    try {
      await trackedSubscriptionsApi.create({
        merchant: candidate.merchant,
        amount: candidate.amount,
        currency: candidate.currency,
        frequency: candidate.frequency,
        intervalDays: candidate.intervalDays,
        nextChargeAt: candidate.nextChargeAt,
        accountId: candidate.accountId,
        categoryId: candidate.categoryId,
        reminderEnabled: false,
        reminderLeadDays: 3,
      });
      setCandidates(
        (current) => current?.filter((item) => item.merchant !== candidate.merchant) ?? null,
      );
      showToast(`${candidate.merchant} ditambahkan`);
      await onChanged();
    } catch (error) {
      fail(error, "Gagal menambah langganan");
    }
  };

  const menuFor = (item: ApiTrackedSubscription): MenuItem[] => [
    {
      label: "Ubah",
      icon: <Pencil className="h-4 w-4" />,
      onSelect: () => setForm({ initial: item }),
    },
    item.status === "active"
      ? {
          label: "Jeda",
          icon: <Pause className="h-4 w-4" />,
          onSelect: () => void setStatus(item, "paused", `${item.merchant} dijeda`),
        }
      : {
          label: "Aktifkan",
          icon: <Play className="h-4 w-4" />,
          onSelect: () => void setStatus(item, "active", `${item.merchant} aktif lagi`),
        },
    ...(item.status === "cancelled"
      ? []
      : [
          {
            label: "Sudah berhenti",
            icon: <Ban className="h-4 w-4" />,
            destructive: true,
            onSelect: () =>
              void setStatus(
                item,
                "cancelled",
                "Tidak dihitung lagi. Pastikan langganannya juga dihentikan di penyedianya.",
              ),
          },
        ]),
  ];

  const categoryOf = (id: string | null) => categories.find((category) => category.id === id);

  return (
    <section aria-label="Langganan">
      <div className="mb-3 flex min-h-10 items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-bold tracking-[-0.015em]">Langganan</h3>
          {totals.length > 0 ? (
            <p className="text-xs tabular-nums text-muted-foreground">
              {totals.map(([currency, total]) => money(total, currency)).join(" + ")} per
              bulan
            </p>
          ) : null}
        </div>
        <Button size="sm" onClick={() => setForm({})} disabled={writable.length === 0}>
          <Plus className="h-4 w-4" /> Langganan
        </Button>
      </div>

      {subscriptions.length > 1 ? (
        <div className="mb-3 flex items-center gap-2">
          <ChipRow label="Filter langganan" className="mx-0 min-w-0 flex-1 px-0">
            {FILTERS.map(({ key, label }) => (
              <Chip
                key={key}
                active={filter === key}
                count={subscriptions.filter((item) => item.status === key).length}
                onClick={() => setFilter(key)}
              >
                {label}
              </Chip>
            ))}
          </ChipRow>
          <SortSelect value={sort} onChange={setSort} options={SORTS} iconOnly />
        </div>
      ) : null}

      {visible.length > 0 ? (
        <ListCard label="Daftar langganan">
          {visible.map((item) => (
            <ListRow
              key={item.id}
              icon={<CategoryIcon category={categoryOf(item.categoryId)} />}
              title={item.merchant}
              details={[
                SUBSCRIPTION_FREQUENCIES[item.frequency],
                item.status === "active" ? relativeDay(nextCharge(item)).toLowerCase() : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              value={money(item.amount, item.currency)}
              muted={item.status !== "active"}
              actions={<Menu label={`Aksi untuk ${item.merchant}`} items={menuFor(item)} />}
            />
          ))}
        </ListCard>
      ) : (
        <p className="rounded-2xl border border-dashed border-border p-5 text-center text-sm text-muted-foreground">
          {subscriptions.length === 0
            ? "Catat Netflix, internet, atau iuran supaya tagihannya tidak mengagetkan."
            : "Tidak ada langganan di sini."}
        </p>
      )}

      {candidates?.length ? (
        <div className="mt-3">
          <h4 className="mb-2 text-sm font-bold">Sepertinya ini langganan</h4>
          <ListCard label="Dugaan langganan dari riwayat">
            {candidates.map((candidate) => (
              <ListRow
                key={candidate.merchant}
                title={candidate.merchant}
                details={`${candidate.occurrences}× tercatat · ${money(candidate.amount, candidate.currency)}${candidate.possiblePriceIncrease ? " · mungkin naik harga" : ""}`}
                actions={
                  <Button size="sm" variant="outline" onClick={() => void accept(candidate)}>
                    <Plus className="h-4 w-4" /> Tambah
                  </Button>
                }
              />
            ))}
          </ListCard>
        </div>
      ) : candidates ? (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          Belum ada pola langganan baru di riwayatmu.
        </p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 basis-56 text-xs text-muted-foreground">
          Tandai lunas di{" "}
          <Link href="/bills" className="font-semibold text-foreground underline underline-offset-4">
            Tagihan
          </Link>
          . Kalau ingin tercatat otomatis, pakai Transaksi rutin.
        </p>
        <Button variant="ghost" size="sm" onClick={() => void detect()} disabled={detecting}>
          <SearchCheck className="h-4 w-4" /> {detecting ? "Mencari…" : "Cari dari riwayat"}
        </Button>
      </div>

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.initial ? "Ubah langganan" : "Langganan baru"}
      >
        {form ? (
          <SubscriptionForm
            initial={form.initial}
            pockets={writable}
            categories={categories.filter((category) => category.type !== "income")}
            defaultPocketId={activePocketId ?? undefined}
            onDone={async (message) => {
              setForm(null);
              showToast(message);
              await onChanged();
            }}
            onCancel={() => setForm(null)}
          />
        ) : null}
      </Modal>
    </section>
  );
}
