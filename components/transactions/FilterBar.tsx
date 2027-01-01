"use client";

import { useMemo, useState } from "react";
import { Check, SlidersHorizontal, X } from "lucide-react";
import { Modal } from "@/components/shared/Modal";
import { Chip, ChipRow, SearchField, SortSelect } from "@/components/shared/ListControls";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { useCategories } from "@/hooks/useCategories";
import { useCurrency } from "@/hooks/useCurrency";
import { useLedgerCurrency } from "@/hooks/useLedgerCurrency";
import {
  countPanelFilters,
  hasActiveFilters,
  useTransactions,
} from "@/hooks/useTransactions";
import { activePeriod, formatDay, PERIODS, periodRange, tagLabel } from "@/lib/listing";
import type { TransactionSort, TransactionType } from "@/lib/types";
import { cn, parseCurrencyInput } from "@/lib/utils";

const SORTS: ReadonlyArray<{ value: TransactionSort; label: string }> = [
  { value: "date_desc", label: "Terbaru" },
  { value: "date_asc", label: "Terlama" },
  { value: "amount_desc", label: "Nominal terbesar" },
  { value: "amount_asc", label: "Nominal terkecil" },
  { value: "category_asc", label: "Kategori A–Z" },
  { value: "category_desc", label: "Kategori Z–A" },
];

const TYPES: ReadonlyArray<{ value: TransactionType; label: string }> = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
];

export const FilterBar: React.FC = () => {
  const { filters, setFilters, resetFilters, sort, setSort, transactions, filtered } =
    useTransactions();
  const { categories, getCategory } = useCategories();
  const { fmt } = useCurrency();
  const ledgerCurrency = useLedgerCurrency();
  const [panelOpen, setPanelOpen] = useState(false);

  // Offer only what occurs in this pocket, most used first.
  const { usedCategories, usedTags } = useMemo(() => {
    const categoryUse = new Map<string, number>();
    const tagUse = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.categoryId)
        categoryUse.set(tx.categoryId, (categoryUse.get(tx.categoryId) ?? 0) + 1);
      for (const tag of tx.tags ?? [])
        tagUse.set(tagLabel(tag), (tagUse.get(tagLabel(tag)) ?? 0) + 1);
    }
    return {
      usedCategories: categories
        .filter((category) => categoryUse.has(category.id))
        .sort((a, b) => categoryUse.get(b.id)! - categoryUse.get(a.id)!),
      usedTags: [...tagUse.entries()].sort((a, b) => b[1] - a[1]).map(([tag]) => tag),
    };
  }, [transactions, categories]);

  const period = activePeriod(filters.dateFrom, filters.dateTo);
  const selectedIds = filters.categoryIds ?? [];
  const panelCount = countPanelFilters(filters);

  const toggleCategory = (id: string) => {
    const next = selectedIds.includes(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];
    setFilters({ categoryIds: next.length ? next : undefined });
  };

  // Every panel filter stays visible and removable next to the results.
  const applied: Array<{ key: string; label: string; clear: () => void }> = [
    ...selectedIds.map((id) => ({
      key: id,
      label: getCategory(id)?.name ?? "Kategori",
      clear: () => toggleCategory(id),
    })),
    ...(filters.tag
      ? [
          {
            key: "tag",
            label: tagLabel(filters.tag),
            clear: () => setFilters({ tag: undefined }),
          },
        ]
      : []),
    ...((filters.dateFrom || filters.dateTo) && !period
      ? [
          {
            key: "date",
            label: [
              filters.dateFrom ? formatDay(filters.dateFrom) : "Awal",
              filters.dateTo ? formatDay(filters.dateTo) : "sekarang",
            ].join(" – "),
            clear: () => setFilters({ dateFrom: undefined, dateTo: undefined }),
          },
        ]
      : []),
    ...(filters.amountMin || filters.amountMax
      ? [
          {
            key: "amount",
            label: filters.amountMin
              ? filters.amountMax
                ? `${fmt(filters.amountMin, { from: ledgerCurrency })} – ${fmt(filters.amountMax, { from: ledgerCurrency })}`
                : `≥ ${fmt(filters.amountMin, { from: ledgerCurrency })}`
              : `≤ ${fmt(filters.amountMax ?? 0, { from: ledgerCurrency })}`,
            clear: () => setFilters({ amountMin: undefined, amountMax: undefined }),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <SearchField
          label="Cari transaksi"
          placeholder="Cari transaksi"
          value={filters.searchQuery ?? ""}
          onChange={(searchQuery) => setFilters({ searchQuery })}
        />
        <Button
          variant="outline"
          onClick={() => setPanelOpen(true)}
          aria-label={`Filter${panelCount ? `, ${panelCount} aktif` : ""}`}
          className={cn(
            "relative w-11 shrink-0 px-0 sm:w-auto sm:px-3.5",
            panelCount > 0 && "border-primary/60",
          )}
        >
          <SlidersHorizontal className="h-4 w-4" />
          <span className="hidden sm:inline">Filter</span>
          {panelCount > 0 ? (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-lime px-1 text-[11px] font-black text-brand-navy ring-2 ring-background">
              {panelCount}
            </span>
          ) : null}
        </Button>
        <SortSelect value={sort} onChange={setSort} options={SORTS} />
      </div>

      <ChipRow label="Filter cepat">
        {TYPES.map((type) => (
          <Chip
            key={type.value}
            active={filters.type === type.value}
            onClick={() =>
              setFilters({ type: filters.type === type.value ? "all" : type.value })
            }
          >
            {type.label}
          </Chip>
        ))}
        <span aria-hidden className="h-5 w-px shrink-0 bg-border" />
        {PERIODS.map(({ key, label }) => (
          <Chip
            key={key}
            active={period === key}
            onClick={() =>
              setFilters(
                period === key
                  ? { dateFrom: undefined, dateTo: undefined }
                  : periodRange(key),
              )
            }
          >
            {label}
          </Chip>
        ))}
      </ChipRow>

      {applied.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          {applied.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.clear}
              aria-label={`Hapus filter ${item.label}`}
              className="focus-ring inline-flex min-h-8 items-center gap-1.5 rounded-full bg-accent px-3 text-xs font-semibold text-accent-foreground hover:bg-muted"
            >
              {item.label} <X className="h-3.5 w-3.5 opacity-60" />
            </button>
          ))}
          <button
            type="button"
            onClick={resetFilters}
            className="focus-ring min-h-8 rounded-full px-2.5 text-xs font-semibold text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
          >
            Hapus semua
          </button>
        </div>
      ) : null}

      <Modal
        open={panelOpen}
        onClose={() => setPanelOpen(false)}
        title="Filter transaksi"
        size="lg"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={resetFilters}
              disabled={!hasActiveFilters(filters)}
            >
              Atur ulang
            </Button>
            <Button onClick={() => setPanelOpen(false)}>
              Lihat {filtered.length} transaksi
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          {usedCategories.length > 0 ? (
            <fieldset>
              <legend className="mb-2 text-sm font-bold">
                Kategori{" "}
                <span className="font-normal text-muted-foreground">
                  · bisa lebih dari satu
                </span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {usedCategories.map((category) => {
                  const active = selectedIds.includes(category.id);
                  return (
                    <Chip
                      key={category.id}
                      active={active}
                      onClick={() => toggleCategory(category.id)}
                    >
                      {active ? (
                        <Check className="h-3.5 w-3.5" aria-hidden />
                      ) : (
                        <span
                          aria-hidden
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: category.color }}
                        />
                      )}
                      {category.name}
                    </Chip>
                  );
                })}
              </div>
            </fieldset>
          ) : null}

          <fieldset>
            <legend className="mb-2 text-sm font-bold">Rentang tanggal</legend>
            <div className="grid grid-cols-2 gap-2">
              <DatePicker
                aria-label="Dari tanggal"
                placeholder="Dari"
                value={filters.dateFrom ?? ""}
                max={filters.dateTo}
                onValueChange={(dateFrom) =>
                  setFilters({ dateFrom: dateFrom || undefined })
                }
              />
              <DatePicker
                aria-label="Sampai tanggal"
                placeholder="Sampai"
                value={filters.dateTo ?? ""}
                min={filters.dateFrom}
                onValueChange={(dateTo) => setFilters({ dateTo: dateTo || undefined })}
              />
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-bold">Nominal</legend>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="filter-min" className="mb-1 block text-xs text-muted-foreground">
                  Paling sedikit
                </Label>
                <CurrencyInput
                  id="filter-min"
                  placeholder="0"
                  value={filters.amountMin ? String(filters.amountMin) : ""}
                  onChange={(value) =>
                    setFilters({ amountMin: parseCurrencyInput(value) || undefined })
                  }
                />
              </div>
              <div>
                <Label htmlFor="filter-max" className="mb-1 block text-xs text-muted-foreground">
                  Paling banyak
                </Label>
                <CurrencyInput
                  id="filter-max"
                  placeholder="Tanpa batas"
                  value={filters.amountMax ? String(filters.amountMax) : ""}
                  onChange={(value) =>
                    setFilters({ amountMax: parseCurrencyInput(value) || undefined })
                  }
                />
              </div>
            </div>
          </fieldset>

          {usedTags.length > 0 ? (
            <fieldset>
              <legend className="mb-2 text-sm font-bold">Tag</legend>
              <div className="flex flex-wrap gap-2">
                {usedTags.slice(0, 20).map((tag) => {
                  const active = !!filters.tag && tagLabel(filters.tag) === tag;
                  return (
                    <Chip
                      key={tag}
                      active={active}
                      onClick={() => setFilters({ tag: active ? undefined : tag })}
                    >
                      {tag}
                    </Chip>
                  );
                })}
              </div>
            </fieldset>
          ) : null}
        </div>
      </Modal>
    </div>
  );
};
