"use client";

import { useState } from "react";
import { CardColorField } from "@/components/shared/CardColorField";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SwitchField } from "@/components/ui/switch";
import {
  trackedSubscriptionsApi,
  type ApiAccount,
  type ApiTrackedSubscription,
} from "@/lib/api";
import type { Category } from "@/lib/types";
import { parseCurrencyInput, todayISO } from "@/lib/utils";

type Frequency = ApiTrackedSubscription["frequency"];

export const SUBSCRIPTION_FREQUENCIES: Record<Frequency, string> = {
  weekly: "Tiap minggu",
  monthly: "Tiap bulan",
  yearly: "Tiap tahun",
  custom: "Tiap 30 hari",
};

const LEAD_DAYS = [0, 1, 3, 7, 14].map((days) => ({
  value: String(days),
  label: days === 0 ? "Di hari tagihan" : `${days} hari sebelumnya`,
}));

interface SubscriptionFormProps {
  initial?: ApiTrackedSubscription;
  pockets: ApiAccount[];
  categories: Category[];
  defaultPocketId?: string;
  /** What the person calls it on this page. */
  noun?: "langganan" | "tagihan";
  onDone: (message: string) => Promise<void>;
  onCancel: () => void;
}

export function SubscriptionForm({
  initial,
  pockets,
  categories,
  defaultPocketId,
  noun = "langganan",
  onDone,
  onCancel,
}: SubscriptionFormProps) {
  const [merchant, setMerchant] = useState(initial?.merchant ?? "");
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [nextChargeAt, setNextChargeAt] = useState(initial?.nextChargeAt.slice(0, 10) ?? "");
  const [frequency, setFrequency] = useState<Frequency>(initial?.frequency ?? "monthly");
  const [pocketId, setPocketId] = useState(
    initial?.accountId ??
      pockets.find((pocket) => pocket.id === defaultPocketId)?.id ??
      pockets[0]?.id ??
      "",
  );
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? "");
  const [reminder, setReminder] = useState(initial?.reminderEnabled ?? true);
  const [leadDays, setLeadDays] = useState(String(initial?.reminderLeadDays ?? 3));
  const [color, setColor] = useState(initial?.color ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseCurrencyInput(amount);
    const next: Record<string, string> = {
      ...(merchant.trim() ? {} : { merchant: `Isi nama ${noun}.` }),
      ...(value > 0 ? {} : { amount: "Isi nominal lebih dari 0." }),
      ...(nextChargeAt ? {} : { date: "Pilih tanggal jatuh tempo." }),
      ...(pocketId ? {} : { pocket: "Pilih pocket pembayarnya." }),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const data = {
      merchant: merchant.trim(),
      amount: value,
      currency: pockets.find((pocket) => pocket.id === pocketId)?.currency ?? "IDR",
      frequency,
      intervalDays: frequency === "custom" ? (initial?.intervalDays ?? 30) : null,
      nextChargeAt,
      accountId: pocketId,
      categoryId: categoryId || null,
      reminderEnabled: reminder,
      reminderLeadDays: Number(leadDays),
      color,
    };
    try {
      if (initial) await trackedSubscriptionsApi.update(initial.id, data);
      else await trackedSubscriptionsApi.create(data);
      await onDone(initial ? "Perubahan tersimpan" : `${data.merchant} ditambahkan`);
    } catch (error) {
      setErrors({
        form: error instanceof Error ? error.message : "Gagal disimpan. Coba lagi.",
      });
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Field label={`Nama ${noun}`} htmlFor="sub-merchant" error={errors.merchant}>
        <Input
          id="sub-merchant"
          value={merchant}
          onChange={(event) => setMerchant(event.target.value)}
          placeholder={noun === "tagihan" ? "Mis. Listrik, internet, Netflix" : "Mis. Spotify"}
          maxLength={120}
          aria-invalid={!!errors.merchant}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-3">
        <Field label="Nominal" htmlFor="sub-amount" error={errors.amount}>
          <CurrencyInput
            id="sub-amount"
            value={amount}
            onChange={setAmount}
            aria-invalid={!!errors.amount}
          />
        </Field>
        <Field label="Ditagih" htmlFor="sub-frequency">
          <Select
            id="sub-frequency"
            value={frequency}
            onValueChange={(value) => setFrequency(value as Frequency)}
            options={Object.entries(SUBSCRIPTION_FREQUENCIES).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </Field>
        <Field label="Jatuh tempo berikutnya" htmlFor="sub-date" error={errors.date}>
          <DatePicker
            id="sub-date"
            value={nextChargeAt}
            onValueChange={setNextChargeAt}
            min={initial ? undefined : todayISO()}
          />
        </Field>
        <Field label="Dibayar dari" htmlFor="sub-pocket" error={errors.pocket}>
          <Select
            id="sub-pocket"
            value={pocketId}
            onValueChange={setPocketId}
            placeholder="Pilih pocket"
            options={pockets.map((pocket) => ({ value: pocket.id, label: pocket.name }))}
          />
        </Field>
      </div>
      <Field label="Kategori" htmlFor="sub-category" optional>
        <Select
          id="sub-category"
          value={categoryId}
          onValueChange={setCategoryId}
          options={[
            { value: "", label: "Tanpa kategori" },
            ...categories.map((category) => ({ value: category.id, label: category.name })),
          ]}
        />
      </Field>
      <CardColorField value={color} onChange={setColor} />
      <div className="space-y-3">
        <SwitchField
          label="Ingatkan sebelum ditagih"
          checked={reminder}
          onChange={setReminder}
        />
        {reminder ? (
          <Select
            aria-label="Waktu pengingat"
            value={leadDays}
            onValueChange={setLeadDays}
            options={
              LEAD_DAYS.some((option) => option.value === leadDays)
                ? LEAD_DAYS
                : [...LEAD_DAYS, { value: leadDays, label: `${leadDays} hari sebelumnya` }]
            }
          />
        ) : null}
      </div>
      {errors.form ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errors.form}
        </p>
      ) : null}
      <FormActions
        onCancel={onCancel}
        submitting={saving}
        submitLabel={initial ? "Simpan" : "Tambah"}
      />
    </form>
  );
}
