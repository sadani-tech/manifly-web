"use client";

import { useState } from "react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Input } from "@/components/ui/input";
import type { ApiAccount } from "@/lib/api";
import { pocketBalance, pocketMoney } from "@/lib/pockets";
import { parseCurrencyInput } from "@/lib/utils";

interface BalanceFormProps {
  pocket: ApiAccount;
  /** Receives the signed difference the API records as a correction. */
  onSubmit: (difference: number, reason: string) => Promise<void>;
  onCancel: () => void;
}

/** Ask for the real balance and work out the difference for the user. */
export function BalanceForm({ pocket, onSubmit, onCancel }: BalanceFormProps) {
  const isCard = pocket.type === "credit_card";
  const [actual, setActual] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const entered = actual.trim() !== "";
  const target = (isCard ? -1 : 1) * parseCurrencyInput(actual);
  const difference = Math.round((target - pocket.balance) * 100) / 100;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!entered) return setError("Isi saldo yang sebenarnya.");
    if (difference === 0) return setError("Saldonya sudah sama, tidak perlu dikoreksi.");
    setSaving(true);
    try {
      await onSubmit(difference, reason.trim() || "Penyesuaian saldo");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Gagal mengoreksi saldo.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <p className="flex items-baseline justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3 text-sm">
        <span className="text-muted-foreground">Tercatat di Manifly</span>
        <strong className="tabular-nums">{pocketBalance(pocket)}</strong>
      </p>
      <Field
        label={`${isCard ? "Tagihan" : "Saldo"} sebenarnya (${pocket.currency})`}
        htmlFor="balance-actual"
        error={error}
        hint={
          entered && difference !== 0
            ? `Selisih ${difference > 0 ? "+" : "−"}${pocketMoney(Math.abs(difference), pocket.currency)} dicatat sebagai koreksi.`
            : undefined
        }
      >
        <CurrencyInput
          id="balance-actual"
          value={actual}
          onChange={(value) => {
            setActual(value);
            setError(null);
          }}
          aria-invalid={!!error}
          className="h-14 text-2xl font-black sm:h-14 sm:text-2xl"
        />
      </Field>
      <Field label="Alasan" htmlFor="balance-reason" optional>
        <Input
          id="balance-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Mis. ada transaksi yang lupa dicatat"
        />
      </Field>
      <FormActions onCancel={onCancel} submitting={saving} submitLabel="Koreksi saldo" />
    </form>
  );
}
