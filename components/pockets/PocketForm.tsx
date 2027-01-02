"use client";

import { useState } from "react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { AccountType, ApiAccount } from "@/lib/api";
import { POCKET_CURRENCY_OPTIONS, POCKET_TYPE_OPTIONS } from "@/lib/pockets";
import { parseCurrencyInput } from "@/lib/utils";

export interface PocketFormValues {
  name: string;
  type: AccountType;
  currency: string;
  openingBalance: number;
}

interface PocketFormProps {
  initial?: ApiAccount;
  onSubmit: (values: PocketFormValues) => Promise<void>;
  onCancel: () => void;
}

export function PocketForm({ initial, onSubmit, onCancel }: PocketFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState<AccountType>(initial?.type ?? "bank");
  const [currency, setCurrency] = useState(initial?.currency ?? "IDR");
  const [openingBalance, setOpeningBalance] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setError("Isi nama pocket.");
    setSaving(true);
    try {
      const opening = parseCurrencyInput(openingBalance);
      await onSubmit({
        name: name.trim(),
        type,
        currency,
        // A card starts with a bill, which is money owed.
        openingBalance: type === "credit_card" && opening ? -opening : opening,
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Gagal menyimpan pocket.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Field label="Nama pocket" htmlFor="pocket-name" error={error}>
        <Input
          id="pocket-name"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          placeholder="Mis. BCA, GoPay, dompet harian"
          aria-invalid={!!error}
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
      {initial ? (
        <p className="text-xs text-muted-foreground">
          Saldo tidak berubah dari sini. Pakai “Koreksi saldo” kalau angkanya tidak cocok.
        </p>
      ) : (
        <Field
          label={type === "credit_card" ? "Tagihan saat ini" : "Saldo saat ini"}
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
      <FormActions
        onCancel={onCancel}
        submitting={saving}
        submitLabel={initial ? "Simpan" : "Buat pocket"}
      />
    </form>
  );
}
