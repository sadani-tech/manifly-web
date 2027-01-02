"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { AccountType, ApiAccount } from "@/lib/api";
import { CARD_COLORS } from "@/lib/cardColors";
import { POCKET_CURRENCY_OPTIONS, POCKET_TYPE_OPTIONS } from "@/lib/pockets";
import { parseCurrencyInput } from "@/lib/utils";

export interface PocketFormValues {
  name: string;
  type: AccountType;
  currency: string;
  openingBalance: number;
  /** Left out while the person has not picked one. */
  color?: string;
  lastFour: string | null;
  creditLimit: number | null;
  dueDay: number | null;
}

interface PocketFormProps {
  initial?: ApiAccount;
  /** The color the card has on screen now. */
  currentColor?: string;
  onSubmit: (values: PocketFormValues) => Promise<void>;
  onCancel: () => void;
}

const DUE_DAYS = [
  { value: "", label: "Belum diisi" },
  ...Array.from({ length: 31 }, (_, index) => ({
    value: String(index + 1),
    label: `Tanggal ${index + 1}`,
  })),
];

export function PocketForm({ initial, currentColor, onSubmit, onCancel }: PocketFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState<AccountType>(initial?.type ?? "bank");
  const [currency, setCurrency] = useState(initial?.currency ?? "IDR");
  const [openingBalance, setOpeningBalance] = useState("");
  const [color, setColor] = useState<string>();
  const [lastFour, setLastFour] = useState(initial?.lastFour ?? "");
  const [creditLimit, setCreditLimit] = useState(
    initial?.creditLimit ? String(initial.creditLimit) : "",
  );
  const [dueDay, setDueDay] = useState(initial?.dueDay ? String(initial.dueDay) : "");
  const [errors, setErrors] = useState<{ name?: string; lastFour?: string; save?: string }>({});
  const [saving, setSaving] = useState(false);

  const isCreditCard = type === "credit_card";
  const hasNumber = isCreditCard || type === "bank";
  const selectedColor = color ?? currentColor;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next = {
      ...(name.trim() ? {} : { name: "Isi nama pocket." }),
      ...(hasNumber && lastFour && lastFour.length !== 4
        ? { lastFour: "Isi tepat 4 angka, atau kosongkan." }
        : {}),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const opening = parseCurrencyInput(openingBalance);
      await onSubmit({
        name: name.trim(),
        type,
        currency,
        // A card starts with a bill, which is money owed.
        openingBalance: isCreditCard && opening ? -opening : opening,
        ...(color ? { color } : {}),
        lastFour: hasNumber ? lastFour || null : null,
        creditLimit: isCreditCard ? parseCurrencyInput(creditLimit) || null : null,
        dueDay: isCreditCard && dueDay ? Number(dueDay) : null,
      });
    } catch (reason) {
      setErrors({ save: reason instanceof Error ? reason.message : "Gagal menyimpan pocket." });
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Field label="Nama pocket" htmlFor="pocket-name" error={errors.name}>
        <Input
          id="pocket-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Mis. BCA, GoPay, dompet harian"
          aria-invalid={!!errors.name}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Jenis" htmlFor="pocket-type">
          <Select
            id="pocket-type"
            value={type}
            onValueChange={(value) => setType(value as AccountType)}
            options={POCKET_TYPE_OPTIONS}
          />
        </Field>
        <Field label="Mata uang" htmlFor="pocket-currency">
          <Select
            id="pocket-currency"
            value={currency}
            onValueChange={setCurrency}
            options={POCKET_CURRENCY_OPTIONS}
          />
        </Field>
      </div>
      {initial ? null : (
        <Field
          label={isCreditCard ? "Tagihan saat ini" : "Saldo saat ini"}
          htmlFor="pocket-opening"
          optional
        >
          <CurrencyInput
            id="pocket-opening"
            value={openingBalance}
            onChange={setOpeningBalance}
          />
        </Field>
      )}
      {isCreditCard ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label="Limit kartu" htmlFor="pocket-limit" optional>
            <CurrencyInput id="pocket-limit" value={creditLimit} onChange={setCreditLimit} />
          </Field>
          <Field label="Jatuh tempo" htmlFor="pocket-due" optional>
            <Select
              id="pocket-due"
              value={dueDay}
              onValueChange={setDueDay}
              options={DUE_DAYS}
            />
          </Field>
        </div>
      ) : null}
      {hasNumber ? (
        <Field
          label="4 angka terakhir kartu atau rekening"
          htmlFor="pocket-last-four"
          optional
          error={errors.lastFour}
          hint="Supaya mudah dibedakan. Jangan isi nomor lengkap."
        >
          <Input
            id="pocket-last-four"
            value={lastFour}
            onChange={(event) => setLastFour(event.target.value.replace(/\D/g, "").slice(0, 4))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="2021"
            className="w-28 tabular-nums tracking-[0.2em]"
            aria-invalid={!!errors.lastFour}
          />
        </Field>
      ) : null}
      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          Warna kartu <span className="font-normal text-muted-foreground">(opsional)</span>
        </legend>
        <div className="flex flex-wrap gap-2.5">
          {CARD_COLORS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-label={item.label}
              title={item.label}
              aria-pressed={selectedColor === item.value}
              onClick={() => setColor(item.value)}
              style={{ backgroundColor: item.value, color: item.ink }}
              className="focus-ring flex h-11 w-11 items-center justify-center rounded-xl border border-black/20 dark:border-white/25"
            >
              {selectedColor === item.value ? <Check className="h-5 w-5" /> : null}
            </button>
          ))}
        </div>
      </fieldset>
      {initial ? (
        <p className="text-xs text-muted-foreground">
          Saldo tidak berubah dari sini. Pakai “Koreksi saldo” kalau angkanya tidak cocok.
        </p>
      ) : null}
      {errors.save ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errors.save}
        </p>
      ) : null}
      <FormActions
        onCancel={onCancel}
        submitting={saving}
        submitLabel={initial ? "Simpan" : "Buat pocket"}
      />
    </form>
  );
}
