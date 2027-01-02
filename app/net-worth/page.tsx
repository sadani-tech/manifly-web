"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Eye, EyeOff, Landmark, Pencil, Plus, Trash2 } from "lucide-react";
import { ItemForm, ITEM_KINDS } from "@/components/net-worth/ItemForm";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Chip, ChipRow, SearchField, SortSelect } from "@/components/shared/ListControls";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useMoney } from "@/hooks/useMoney";
import { netWorthApi, type ApiNetWorth, type ApiNetWorthItem } from "@/lib/api";
import { CURRENCIES, DEFAULT_CURRENCY } from "@/lib/constants";
import { formatDay, matchesQuery, relativeDay } from "@/lib/listing";
import type { CurrencyCode } from "@/lib/types";
import { cn } from "@/lib/utils";
import { showToast } from "@/store/toastStore";

type Filter = "all" | ApiNetWorthItem["type"];
type Sort = "value" | "newest" | "name";

const SORTS: ReadonlyArray<{ value: Sort; label: string }> = [
  { value: "value", label: "Nilai terbesar" },
  { value: "newest", label: "Terakhir diperbarui" },
  { value: "name", label: "Nama A–Z" },
];

const COMPARE: Record<Sort, (a: ApiNetWorthItem, b: ApiNetWorthItem) => number> = {
  value: (a, b) => b.value - a.value,
  newest: (a, b) => b.valuedAt.localeCompare(a.valuedAt),
  name: (a, b) => a.name.localeCompare(b.name, "id"),
};

const PARTS = {
  assets: [
    ["liquidAccounts", "Saldo pocket"],
    ["manualLiquidAssets", "Kas & tabungan lain"],
    ["nonLiquidAssets", "Investasi & properti"],
    ["receivables", "Piutang"],
  ],
  liabilities: [
    ["creditCards", "Kartu kredit"],
    ["debts", "Utang"],
    ["manualLiabilities", "Kewajiban lain"],
  ],
} as const;

const RATE = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 4 });
const CONTROLS_FROM = 4;

/** One side of the balance: each part as a bar against that side's total. */
function Composition({
  title,
  total,
  parts,
  money,
  barClass,
}: {
  title: string;
  total: number;
  parts: Array<{ label: string; value: number }>;
  money: (value: number) => string;
  barClass: string;
}) {
  const shown = parts.filter((part) => part.value !== 0);
  return (
    <section
      aria-label={title}
      className="mf-card min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5"
    >
      <h3 className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm font-semibold text-muted-foreground">
        {title}
        <strong className="text-lg font-black tabular-nums text-foreground">{money(total)}</strong>
      </h3>
      {shown.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">Belum ada.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {shown.map((part) => {
            const share = total > 0 ? Math.max(0, (part.value / total) * 100) : 0;
            return (
              <li key={part.label} className="text-sm">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate">{part.label}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{money(part.value)}</span>
                </p>
                <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn("h-full rounded-full", barClass)}
                    style={{ width: `${Math.min(100, share)}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export default function NetWorthPage() {
  const { money: show } = useMoney();
  const [summary, setSummary] = useState<ApiNetWorth | null>(null);
  // Kekayaan bersih mengagregasi seluruh pocket, jadi mata uang pelaporannya
  // dipilih user di sini (CUR-03), tidak mengikuti pocket aktif.
  const [currency, setCurrency] = useState<CurrencyCode>(DEFAULT_CURRENCY);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<{ initial?: ApiNetWorthItem } | null>(null);
  const [confirming, setConfirming] = useState<ApiNetWorthItem | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("value");

  const load = useCallback(async () => {
    try {
      setSummary(await netWorthApi.get(currency));
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Kekayaan bersih belum bisa dimuat.");
    }
  }, [currency]);
  useEffect(() => {
    void load();
  }, [load]);

  const items = useMemo(
    () =>
      (summary?.items ?? [])
        .filter((item) => filter === "all" || item.type === filter)
        .filter((item) =>
          matchesQuery(query, [item.name, item.notes, ITEM_KINDS[item.type][item.kind]], item.value),
        )
        .sort(COMPARE[sort]),
    [summary, filter, query, sort],
  );

  const change = async (task: () => Promise<unknown>, message: string) => {
    try {
      await task();
      showToast(message);
      await load();
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : "Perubahan gagal", { error: true });
    }
  };

  const money = (value: number) =>
    `${summary?.approximate ? "± " : ""}${show(value, summary?.currency)}`;
  const previous = summary?.history[summary.history.length - 2];
  const delta = summary && previous ? summary.netWorth - previous.netWorth : 0;
  const allItems = summary?.items ?? [];

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Posisi keuanganmu"
        title="Kekayaan bersih"
        description="Semua yang kamu punya dikurangi yang harus kamu bayar."
        actions={
          <Button onClick={() => setForm({})}>
            <Plus className="h-4 w-4" /> Tambah
          </Button>
        }
      />
      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {!summary ? (
        error ? null : (
          <div role="status" aria-label="Memuat kekayaan bersih" className="space-y-3">
            <Skeleton className="h-32" />
            <Skeleton className="h-48" />
          </div>
        )
      ) : (
        <>
          <section
            aria-label="Total kekayaan bersih"
            className="flex items-start justify-between gap-3 rounded-2xl bg-brand-navy p-4 text-white dark:border dark:border-border sm:p-5"
          >
            <div className="min-w-0">
              <p className="text-sm text-white/70">Kekayaan bersih</p>
              <p className="mt-1 break-words text-[clamp(1.6rem,7vw,2.4rem)] font-black leading-tight tabular-nums">
                {money(summary.netWorth)}
              </p>
              {previous ? (
                <p className="mt-1 text-sm tabular-nums text-white/70">
                  {delta === 0 ? (
                    "Sama seperti"
                  ) : (
                    <>
                      <strong className={delta > 0 ? "text-brand-lime" : "text-white"}>
                        {delta > 0 ? "Naik" : "Turun"} {money(Math.abs(delta))}
                      </strong>{" "}
                      sejak
                    </>
                  )}{" "}
                  {formatDay(previous.date)}
                </p>
              ) : null}
            </div>
            <Select
              aria-label="Mata uang laporan"
              className="w-24 shrink-0 text-foreground"
              buttonClassName="bg-card"
              value={currency}
              onValueChange={(value) => setCurrency(value as CurrencyCode)}
              options={Object.keys(CURRENCIES).map((code) => ({ value: code, label: code }))}
            />
          </section>

          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <Composition
              title="Aset"
              total={summary.assets}
              money={money}
              barClass="bg-[#7fa52f] dark:bg-brand-lime"
              parts={PARTS.assets.map(([key, label]) => ({
                label,
                value: summary.breakdown[key] ?? 0,
              }))}
            />
            <Composition
              title="Kewajiban"
              total={summary.liabilities}
              money={money}
              barClass="bg-foreground/70"
              parts={PARTS.liabilities.map(([key, label]) => ({
                label,
                value: summary.breakdown[key] ?? 0,
              }))}
            />
          </div>

          <section aria-label="Aset dan kewajiban lain" className="space-y-3">
            <div>
              <h3 className="text-lg font-bold tracking-[-0.015em]">Dicatat manual</h3>
              <p className="text-sm text-muted-foreground">
                Saldo pocket, kartu kredit, dan utang sudah terhitung sendiri. Tambahkan yang lain
                di sini.
              </p>
            </div>
            {allItems.length >= CONTROLS_FROM ? (
              <>
                <div className="flex items-center gap-2">
                  <SearchField
                    label="Cari aset atau kewajiban"
                    placeholder="Cari nama atau kelompok"
                    value={query}
                    onChange={setQuery}
                  />
                  <SortSelect value={sort} onChange={setSort} options={SORTS} />
                </div>
                <ChipRow label="Filter jenis">
                  {(
                    [
                      ["all", "Semua"],
                      ["asset", "Aset"],
                      ["liability", "Kewajiban"],
                    ] as const
                  ).map(([key, label]) => (
                    <Chip
                      key={key}
                      active={filter === key}
                      count={
                        key === "all"
                          ? allItems.length
                          : allItems.filter((item) => item.type === key).length
                      }
                      onClick={() => setFilter(key)}
                    >
                      {label}
                    </Chip>
                  ))}
                </ChipRow>
              </>
            ) : null}
            {allItems.length === 0 ? (
              <EmptyState
                className="py-8"
                icon={<Landmark className="h-5 w-5" />}
                title="Punya aset lain?"
                description="Motor, emas, reksa dana, atau KPR belum ikut dihitung."
                action={
                  <Button variant="outline" onClick={() => setForm({})}>
                    <Plus className="h-4 w-4" /> Tambah aset atau kewajiban
                  </Button>
                }
              />
            ) : items.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Tidak ada yang cocok.
              </p>
            ) : (
              <ListCard label="Aset dan kewajiban yang dicatat manual">
                {items.map((item) => (
                  <ListRow
                    key={item.id}
                    onOpen={() => setForm({ initial: item })}
                    openLabel={`Perbarui nilai ${item.name}`}
                    muted={item.excluded}
                    title={item.name}
                    details={[
                      item.type === "asset" ? "Aset" : "Kewajiban",
                      ITEM_KINDS[item.type][item.kind] ?? item.kind,
                      item.excluded ? "tidak dihitung" : formatDay(item.valuedAt),
                    ].join(" · ")}
                    value={`${item.type === "liability" ? "-" : ""}${show(item.value, item.currency)}`}
                    actions={
                      <Menu
                        label={`Aksi untuk ${item.name}`}
                        items={[
                          {
                            label: "Perbarui nilai",
                            icon: <Pencil className="h-4 w-4" />,
                            onSelect: () => setForm({ initial: item }),
                          },
                          {
                            label: item.excluded ? "Hitung lagi" : "Jangan dihitung",
                            icon: item.excluded ? (
                              <Eye className="h-4 w-4" />
                            ) : (
                              <EyeOff className="h-4 w-4" />
                            ),
                            onSelect: () =>
                              void change(
                                () =>
                                  netWorthApi.updateItem(item.id, { excluded: !item.excluded }),
                                item.excluded
                                  ? `${item.name} dihitung lagi`
                                  : `${item.name} tidak dihitung`,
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
                    }
                  />
                ))}
              </ListCard>
            )}
          </section>

          {summary.approximate || summary.excludedCurrencies.length > 0 ? (
            <div className="space-y-1 text-xs text-muted-foreground">
              {summary.approximate ? <p>Tanda ± berarti ada mata uang yang dikonversi:</p> : null}
              <ul className="space-y-0.5">
                {summary.convertedCurrencies.map((code) => {
                  const used = summary.rateSnapshot[code];
                  if (!used) return null;
                  return (
                    <li key={code}>
                      1 {code} = {RATE.format(used.rate)} {summary.currency}
                      {used.observedAt
                        ? ` · kurs ${relativeDay(used.observedAt).toLowerCase()}`
                        : ""}
                      {used.source ? ` · ${used.source}` : ""}
                    </li>
                  );
                })}
              </ul>
              {summary.excludedCurrencies.length > 0 ? (
                <p>
                  Belum ikut dihitung karena kursnya belum ada:{" "}
                  {summary.excludedCurrencies.join(", ")}.
                </p>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.initial ? "Perbarui nilai" : "Tambah aset atau kewajiban"}
      >
        {form ? (
          <ItemForm
            initial={form.initial}
            defaultCurrency={currency}
            onDone={async (message) => {
              setForm(null);
              showToast(message);
              await load();
            }}
            onCancel={() => setForm(null)}
          />
        ) : null}
      </Modal>
      <ConfirmDialog
        open={confirming !== null}
        title={`Hapus ${confirming?.name ?? ""}?`}
        description="Nilainya tidak lagi dihitung dalam kekayaan bersih."
        confirmLabel="Hapus"
        destructive
        onConfirm={() => {
          if (confirming)
            void change(() => netWorthApi.deleteItem(confirming.id), `${confirming.name} dihapus`);
        }}
        onClose={() => setConfirming(null)}
      />
    </div>
  );
}
