"use client";

import { useState } from "react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { netWorthApi, type ApiNetWorthItem } from "@/lib/api";
import { CURRENCIES } from "@/lib/constants";
import { parseCurrencyInput, todayISO } from "@/lib/utils";

type ItemType = ApiNetWorthItem["type"];

export const ITEM_KINDS: Record<ItemType, Record<string, string>> = {
  asset: {
    liquid: "Kas & tabungan",
    investment: "Investasi",
    property: "Properti & kendaraan",
    other: "Lainnya",
  },
  liability: { credit: "Kredit", loan: "Pinjaman", other: "Lainnya" },
};

interface ItemFormProps {
  initial?: ApiNetWorthItem;
  defaultCurrency: string;
  onDone: (message: string) => Promise<void>;
  onCancel: () => void;
}

export function ItemForm({ initial, defaultCurrency, onDone, onCancel }: ItemFormProps) {
  const [type, setType] = useState<ItemType>(initial?.type ?? "asset");
  const [name, setName] = useState(initial?.name ?? "");
  const [kind, setKind] = useState(initial?.kind ?? "investment");
  const [value, setValue] = useState(initial ? String(initial.value) : "");
  const [currency, setCurrency] = useState(initial?.currency ?? defaultCurrency);
  // Editing usually means a fresh valuation, so it also starts from today.
  const [valuedAt, setValuedAt] = useState(todayISO());
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [errors, setErrors] = useState<{ name?: string; value?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const amount = parseCurrencyInput(value);
    const next = {
      ...(name.trim() ? {} : { name: "Isi namanya." }),
      ...(amount > 0 ? {} : { value: "Isi nilai lebih dari 0." }),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const data = {
      name: name.trim(),
      kind,
      value: amount,
      currency,
      valuedAt,
      notes: notes.trim() || null,
    };
    try {
      if (initial) await netWorthApi.updateItem(initial.id, data);
      else
        await netWorthApi.createItem(type === "asset" ? "assets" : "liabilities", {
          ...data,
          excluded: false,
        });
      await onDone(initial ? "Nilai diperbarui" : `${data.name} ditambahkan`);
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : "Gagal menyimpan." });
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {initial ? null : (
        <Segmented
          label="Jenis"
          value={type}
          onChange={(next) => {
            setType(next);
            setKind(next === "asset" ? "investment" : "loan");
          }}
          options={[
            { value: "asset", label: "Aset", hint: "Yang kamu punya", tone: "lime" },
            { value: "liability", label: "Kewajiban", hint: "Yang harus dibayar" },
          ]}
        />
      )}
      <Field label="Nama" htmlFor="item-name" error={errors.name}>
        <Input
          id="item-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={type === "asset" ? "Mis. motor, reksa dana" : "Mis. KPR, cicilan motor"}
          maxLength={100}
          aria-invalid={!!errors.name}
        />
      </Field>
      <Field label="Kelompok" htmlFor="item-kind">
        <Select
          id="item-kind"
          value={kind}
          onValueChange={setKind}
          options={Object.entries(ITEM_KINDS[type]).map(([code, label]) => ({
            value: code,
            label,
          }))}
        />
      </Field>
      <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-3">
        <Field
          label={type === "asset" ? "Nilai sekarang" : "Sisa yang harus dibayar"}
          htmlFor="item-value"
          error={errors.value}
        >
          <CurrencyInput
            id="item-value"
            value={value}
            onChange={setValue}
            aria-invalid={!!errors.value}
          />
        </Field>
        <Field label="Mata uang" htmlFor="item-currency">
          <Select
            id="item-currency"
            value={currency}
            onValueChange={setCurrency}
            options={Object.keys(CURRENCIES).map((code) => ({ value: code, label: code }))}
          />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
        <Field label="Nilai per tanggal" htmlFor="item-date">
          <DatePicker
            id="item-date"
            value={valuedAt}
            onValueChange={setValuedAt}
            max={todayISO()}
            required
          />
        </Field>
        <Field label="Catatan" htmlFor="item-notes" optional>
          <Input
            id="item-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            maxLength={500}
          />
        </Field>
      </div>
      {errors.form ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errors.form}
        </p>
      ) : null}
      <FormActions onCancel={onCancel} submitting={saving} />
    </form>
  );
}
