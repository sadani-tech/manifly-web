"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Label } from "@/components/ui/label";
import { Segmented, TYPE_OPTIONS } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { FormActions } from "@/components/shared/FormActions";
import { DatePicker } from "@/components/ui/date-picker";
import { useCategories } from "@/hooks/useCategories";
import { useTransactionStore } from "@/store/transactionStore";
import type { Transaction, TransactionType, CurrencyCode } from "@/lib/types";
import { tagLabel } from "@/lib/listing";
import { cn, todayISO, parseCurrencyInput } from "@/lib/utils";
import { useAccountStore } from "@/store/accountStore";

export interface TransactionFormValues {
  amount: number;
  type: TransactionType;
  categoryId: string;
  date: string;
  notes?: string;
  currency?: CurrencyCode | null;
  tags?: string[];
  accountId: string;
}

interface TransactionFormProps {
  initial?: Transaction;
  onSubmit: (values: TransactionFormValues) => void | Promise<void>;
  onCancel: () => void;
  /** Shown while editing, so phones do not need a delete button per row. */
  onDelete?: () => void;
  submitting?: boolean;
}

// Up to this many categories are shown as one-tap chips instead of a dropdown.
const MAX_CATEGORY_CHIPS = 12;

export const TransactionForm: React.FC<TransactionFormProps> = ({
  initial,
  onSubmit,
  onCancel,
  onDelete,
  submitting = false,
}) => {
  const { categories } = useCategories();
  const { transactions: allTransactions } = useTransactionStore();
  const accounts = useAccountStore((state) => state.accounts);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);

  const allUsedTags = useMemo(() => {
    const set = new Set<string>();
    for (const tx of allTransactions) {
      for (const tag of tx.tags ?? []) set.add(tag);
    }
    return Array.from(set).sort();
  }, [allTransactions]);

  const [amount, setAmount] = useState<string>(
    initial ? String(initial.amount) : "",
  );
  const [type, setType] = useState<TransactionType>(initial?.type ?? "expense");
  const [categoryId, setCategoryId] = useState<string>(
    initial?.categoryId ?? "",
  );
  const [date, setDate] = useState<string>(initial?.date ?? todayISO());
  const [notes, setNotes] = useState<string>(initial?.notes ?? "");
  const [accountId, setAccountId] = useState(
    initial?.accountId ?? activeAccountId ?? "",
  );
  const selectedAccount = accounts.find((account) => account.id === accountId);
  const currency = (selectedAccount?.currency ?? "IDR") as CurrencyCode;
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<keyof TransactionFormValues, string>>
  >({});
  const submitLock = useRef(false);
  const writableAccounts = accounts.filter(
    (account) =>
      !account.archivedAt && account.role !== "viewer" && !account.readOnly,
  );

  useEffect(() => {
    if (!initial) setAccountId(activeAccountId ?? "");
  }, [activeAccountId, initial]);

  const tagSuggestions = useMemo(() => {
    if (!tagInput.trim()) return [];
    const query = tagLabel(tagInput.trim()).toLowerCase();
    return allUsedTags
      .filter(
        (t) =>
          tagLabel(t).toLowerCase().startsWith(query) &&
          !tags.some((used) => tagLabel(used) === tagLabel(t)),
      )
      .slice(0, 6);
  }, [tagInput, allUsedTags, tags]);

  // Only categories valid for the chosen type, the most used ones first.
  // Defaults to the first match.
  const validCategories = useMemo(() => {
    const usage = new Map<string, number>();
    for (const tx of allTransactions)
      if (tx.categoryId && tx.type === type)
        usage.set(tx.categoryId, (usage.get(tx.categoryId) ?? 0) + 1);
    return categories
      .filter(
        (c) =>
          !c.archivedAt &&
          !c.readOnly &&
          (c.type === type || c.type === "both"),
      )
      .sort((a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0));
  }, [categories, type, allTransactions]);

  // Whenever the type changes, ensure the selected category is still valid.
  const selectedCategoryId = useMemo(() => {
    if (categoryId && validCategories.some((c) => c.id === categoryId))
      return categoryId;
    return validCategories[0]?.id ?? "";
  }, [categoryId, validCategories]);

  const addTag = (raw: string) => {
    const trimmed = raw.trim().replace(/,+$/, "").trim();
    if (!trimmed) return;
    const tag = trimmed.startsWith("#") ? trimmed : `#${trimmed}`;
    setTags((prev) =>
      prev.some((used) => tagLabel(used) === tag) ? prev : [...prev, tag],
    );
    setTagInput("");
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      addTag(tagInput);
    } else if (e.key === ",") {
      e.preventDefault();
      addTag(tagInput);
    }
  };

  const handleTagChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    if (val.endsWith(",")) {
      addTag(val.slice(0, -1));
    } else {
      setTagInput(val);
    }
  };

  const removeTag = (tag: string) => {
    setTags((prev) => prev.filter((t) => t !== tag));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLock.current || submitting) return;
    const next: typeof errors = {};

    const parsed = parseCurrencyInput(amount);
    if (!amount || parsed <= 0) {
      next.amount = "Isi nominal lebih dari 0.";
    }
    if (!selectedCategoryId) {
      next.categoryId = "Pilih kategori.";
    }
    if (!date) {
      next.date = "Pilih tanggal.";
    }
    if (!accountId) next.accountId = "Pilih Pocket.";

    setErrors(next);
    if (Object.keys(next).length > 0) {
      const first = Object.keys(next)[0];
      document
        .getElementById(
          `tx-${first === "categoryId" ? "category" : first === "accountId" ? "account" : first}`,
        )
        ?.focus();
      return;
    }

    submitLock.current = true;
    try {
      await onSubmit({
        amount: Math.round(parsed * 100) / 100,
        type,
        categoryId: selectedCategoryId,
        date,
        notes: notes.trim() || undefined,
        currency,
        // An empty list clears the tags of an edited transaction.
        tags: tags.length > 0 || initial ? tags : undefined,
        accountId,
      });
    } finally {
      submitLock.current = false;
    }
  };

  const noteSuggestions = useMemo(() => {
    const seen = new Set<string>();
    for (const tx of allTransactions) {
      if (tx.notes && tx.type === type && !tx.transferId) seen.add(tx.notes);
      if (seen.size >= 30) break;
    }
    return [...seen];
  }, [allTransactions, type]);

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
      <Segmented
        label="Jenis transaksi"
        value={type}
        onChange={setType}
        options={TYPE_OPTIONS}
      />

      <div className="space-y-1.5">
        <Label htmlFor="tx-amount">Nominal ({currency})</Label>
        <CurrencyInput
          id="tx-amount"
          placeholder="0"
          value={amount}
          onChange={setAmount}
          aria-invalid={!!errors.amount}
          className="h-14 text-2xl font-black sm:h-14 sm:text-2xl"
        />
        {errors.amount ? (
          <p role="alert" className="text-xs text-destructive">{errors.amount}</p>
        ) : null}
      </div>

      <div className="space-y-2">
        <Label htmlFor="tx-category">Kategori</Label>
        {validCategories.length > 0 && validCategories.length <= MAX_CATEGORY_CHIPS ? (
          <div id="tx-category" role="group" aria-label="Kategori" className="flex flex-wrap gap-2">
            {validCategories.map((category) => {
              const active = category.id === selectedCategoryId;
              return (
                <button
                  key={category.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategoryId(category.id)}
                  className={cn(
                    "focus-ring inline-flex h-10 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors",
                    active
                      ? "border-brand-navy bg-brand-lime text-brand-navy"
                      : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {active ? (
                    <Check className="h-4 w-4" aria-hidden />
                  ) : (
                    <span
                      aria-hidden
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: category.color }}
                    />
                  )}
                  {category.name}
                </button>
              );
            })}
          </div>
        ) : (
          <Select
            id="tx-category"
            value={selectedCategoryId}
            onValueChange={setCategoryId}
            placeholder="Belum ada kategori"
            disabled={validCategories.length === 0}
            options={validCategories.map((category) => ({
              value: category.id,
              label: category.name,
            }))}
          />
        )}
        {errors.categoryId ? (
          <p role="alert" className="text-xs text-destructive">{errors.categoryId}</p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tx-notes">Catatan</Label>
        <Input
          id="tx-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Untuk apa? (opsional)"
          list="tx-note-suggestions"
          autoComplete="off"
        />
        <datalist id="tx-note-suggestions">
          {noteSuggestions.map((note) => (
            <option key={note} value={note} />
          ))}
        </datalist>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="tx-date">Tanggal</Label>
          <DatePicker
            id="tx-date"
            value={date}
            onValueChange={setDate}
            max={todayISO()}
            required
          />
          {errors.date ? (
            <p role="alert" className="text-xs text-destructive">{errors.date}</p>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="tx-account">Pocket</Label>
          <Select
            id="tx-account"
            value={accountId}
            onValueChange={setAccountId}
            placeholder="Pilih Pocket"
            options={writableAccounts.map((account) => ({
              value: account.id,
              label: `${account.name}${account.ownership === "shared" ? ` · milik ${account.owner?.name ?? "orang lain"}` : ""}`,
            }))}
          />
          {errors.accountId ? (
            <p role="alert" className="text-xs text-destructive">{errors.accountId}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="tx-tags">Tag</Label>
        {tags.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-muted py-0.5 pl-3 pr-1 text-xs font-semibold"
              >
                {tagLabel(tag)}
                <button
                  type="button"
                  aria-label={`Hapus tag ${tagLabel(tag)}`}
                  onClick={() => removeTag(tag)}
                  className="focus-ring flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        ) : null}
        <div className="relative">
          <Input
            id="tx-tags"
            placeholder="Mis. kantor, liburan (opsional)"
            value={tagInput}
            onChange={handleTagChange}
            onKeyDown={handleTagKeyDown}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => {
              // A typed but unconfirmed tag would otherwise be lost on save.
              addTag(tagInput);
              setTimeout(() => setShowSuggestions(false), 150);
            }}
            autoComplete="off"
          />
          {showSuggestions && tagSuggestions.length > 0 && (
            <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-border bg-popover shadow-lg">
              {tagSuggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    addTag(suggestion);
                    setShowSuggestions(false);
                  }}
                  className="min-h-10 w-full px-3.5 py-2 text-left text-sm hover:bg-accent"
                >
                  {tagLabel(suggestion)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <FormActions
        onCancel={onCancel}
        submitting={submitting}
        leading={
          onDelete ? (
            <Button
              variant="ghost"
              onClick={onDelete}
              disabled={submitting}
              className="text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" /> Hapus
            </Button>
          ) : undefined
        }
      />
    </form>
  );
};
