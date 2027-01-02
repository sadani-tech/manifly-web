"use client";

import { useState } from "react";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import type { ApiDebt, UpdateDebtInput } from "@/lib/api";
import { parseCurrencyInput } from "@/lib/utils";

export type DebtFormValues = Required<UpdateDebtInput>;

interface DebtFormProps {
  initial?: ApiDebt;
  /** Names already used, offered while typing. */
  people: string[];
  onSubmit: (values: DebtFormValues) => Promise<void>;
  onCancel: () => void;
}

export function DebtForm({ initial, people, onSubmit, onCancel }: DebtFormProps) {
  const [direction, setDirection] = useState<ApiDebt["direction"]>(
    initial?.direction ?? "i_owe",
  );
  const [amount, setAmount] = useState(initial ? String(Number(initial.amount)) : "");
  const [name, setName] = useState(initial?.counterpartyName ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [dueDate, setDueDate] = useState(initial?.dueDate?.slice(0, 10) ?? "");
  const [errors, setErrors] = useState<{ amount?: string; name?: string; save?: string }>({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseCurrencyInput(amount);
    const next = {
      ...(parsed > 0 ? {} : { amount: "Isi nominal lebih dari 0." }),
      ...(name.trim() ? {} : { name: "Isi nama orangnya." }),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      await onSubmit({
        direction,
        amount: parsed,
        counterpartyName: name.trim(),
        notes: notes.trim() || null,
        dueDate: dueDate || null,
      });
    } catch (error) {
      setErrors({ save: error instanceof Error ? error.message : "Gagal menyimpan." });
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Segmented
        label="Siapa yang berutang"
        value={direction}
        onChange={setDirection}
        options={[
          { value: "i_owe", label: "Utang", hint: "Aku berutang" },
          { value: "owed_to_me", label: "Piutang", hint: "Orang lain berutang", tone: "lime" },
        ]}
      />
      <Field label="Nominal (IDR)" htmlFor="debt-amount" error={errors.amount}>
        <CurrencyInput
          id="debt-amount"
          value={amount}
          onChange={setAmount}
          aria-invalid={!!errors.amount}
          className="h-14 text-2xl font-black sm:h-14 sm:text-2xl"
        />
      </Field>
      <Field
        label={direction === "i_owe" ? "Berutang ke siapa" : "Siapa yang berutang"}
        htmlFor="debt-name"
        error={errors.name}
      >
        <Input
          id="debt-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Nama orang"
          list="debt-people"
          autoComplete="off"
          aria-invalid={!!errors.name}
        />
        <datalist id="debt-people">
          {people.map((person) => (
            <option key={person} value={person} />
          ))}
        </datalist>
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Jatuh tempo" htmlFor="debt-due" optional>
          <DatePicker
            id="debt-due"
            value={dueDate}
            onValueChange={setDueDate}
            placeholder="Tanpa batas waktu"
          />
        </Field>
        <Field label="Catatan" htmlFor="debt-notes" optional>
          <Input
            id="debt-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Untuk apa?"
          />
        </Field>
      </div>
      {errors.save ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errors.save}
        </p>
      ) : null}
      <FormActions onCancel={onCancel} submitting={saving} />
    </form>
  );
}
