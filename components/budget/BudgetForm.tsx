"use client";

import { useState } from "react";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Select } from "@/components/ui/select";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { useCurrency } from "@/hooks/useCurrency";
import { useLedgerCurrency } from "@/hooks/useLedgerCurrency";
import type { Category } from "@/lib/types";
import { parseCurrencyInput } from "@/lib/utils";

interface BudgetFormProps {
  categories: Category[];
  initial: { categoryId: string; amount: number | null };
  /** The category cannot change while editing an existing budget. */
  editing: boolean;
  spentOf: (categoryId: string) => number;
  onSubmit: (categoryId: string, amount: number) => Promise<void>;
  onCancel: () => void;
}

export function BudgetForm({
  categories,
  initial,
  editing,
  spentOf,
  onSubmit,
  onCancel,
}: BudgetFormProps) {
  const { fmt } = useCurrency();
  const ledgerCurrency = useLedgerCurrency();
  const [categoryId, setCategoryId] = useState(initial.categoryId);
  const [amount, setAmount] = useState(initial.amount ? String(initial.amount) : "");
  const [errors, setErrors] = useState<{ category?: string; amount?: string }>({});
  const [saving, setSaving] = useState(false);
  const spent = categoryId ? spentOf(categoryId) : 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseCurrencyInput(amount);
    const next = {
      ...(categoryId ? {} : { category: "Pilih kategori." }),
      ...(parsed > 0 ? {} : { amount: "Isi batas lebih dari 0." }),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSubmit(categoryId, parsed);
    } catch (error) {
      setErrors({ amount: error instanceof Error ? error.message : "Gagal menyimpan." });
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Field label="Kategori" htmlFor="budget-category" error={errors.category}>
        <Select
          id="budget-category"
          value={categoryId}
          onValueChange={setCategoryId}
          disabled={editing}
          placeholder="Pilih kategori"
          options={categories.map((category) => ({
            value: category.id,
            label: category.name,
          }))}
        />
      </Field>
      <Field
        label={`Batas sebulan (${ledgerCurrency})`}
        htmlFor="budget-amount"
        error={errors.amount}
        hint={
          spent > 0
            ? `Sudah terpakai ${fmt(spent, { from: ledgerCurrency })} bulan ini.`
            : undefined
        }
      >
        <CurrencyInput
          id="budget-amount"
          value={amount}
          onChange={setAmount}
          aria-invalid={!!errors.amount}
          className="h-14 text-2xl font-black sm:h-14 sm:text-2xl"
        />
      </Field>
      <FormActions onCancel={onCancel} submitting={saving} />
    </form>
  );
}
