"use client";

import { useState } from "react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { Chip, ChipRow } from "@/components/shared/ListControls";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { SwitchField } from "@/components/ui/switch";
import { goalsApi, type ApiAccount, type ApiGoal } from "@/lib/api";
import { parseCurrencyInput, todayISO } from "@/lib/utils";

const TEMPLATES = [
  { name: "Dana darurat", icon: "ShieldCheck" },
  { name: "Liburan", icon: "Plane" },
  { name: "Pendidikan", icon: "GraduationCap" },
  { name: "Gadget", icon: "Smartphone" },
] as const;

const PRIORITIES = [
  { value: "0", label: "Biasa" },
  { value: "50", label: "Tinggi" },
  { value: "100", label: "Utama" },
] as const;

interface GoalFormProps {
  initial?: ApiGoal;
  pockets: ApiAccount[];
  onDone: (message: string) => Promise<void>;
  onCancel: () => void;
}

export function GoalForm({ initial, pockets, onDone, onCancel }: GoalFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [icon, setIcon] = useState(initial?.icon ?? "Target");
  const [amount, setAmount] = useState(initial ? String(initial.targetAmount) : "");
  const [targetDate, setTargetDate] = useState(initial?.targetDate ?? "");
  const [pocketId, setPocketId] = useState(initial?.accountId ?? "");
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number]["value"]>(
    (initial?.priority ?? 0) >= 100 ? "100" : (initial?.priority ?? 0) >= 50 ? "50" : "0",
  );
  const [reminder, setReminder] = useState(initial?.reminderEnabled ?? false);
  const [errors, setErrors] = useState<{ name?: string; amount?: string; form?: string }>({});
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetAmount = parseCurrencyInput(amount);
    const next = {
      ...(name.trim() ? {} : { name: "Isi nama target." }),
      ...(targetAmount > 0 ? {} : { amount: "Isi nominal lebih dari 0." }),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    const common = {
      name: name.trim(),
      targetAmount,
      icon,
      priority: Number(priority),
      reminderEnabled: reminder,
    };
    try {
      if (initial) await goalsApi.update(initial.id, { ...common, targetDate: targetDate || null });
      else
        await goalsApi.create({
          ...common,
          currency: pockets.find((pocket) => pocket.id === pocketId)?.currency ?? "IDR",
          ...(targetDate ? { targetDate } : {}),
          ...(pocketId ? { accountId: pocketId } : {}),
        });
      await onDone(initial ? "Perubahan tersimpan" : `Target ${common.name} dibuat`);
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : "Target gagal disimpan." });
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Field label="Nama target" htmlFor="goal-name" error={errors.name}>
        <Input
          id="goal-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Mis. dana darurat"
          maxLength={100}
          aria-invalid={!!errors.name}
        />
        {initial ? null : (
          <ChipRow label="Contoh target" className="pt-1">
            {TEMPLATES.map((template) => (
              <Chip
                key={template.name}
                active={name === template.name}
                onClick={() => {
                  setName(template.name);
                  setIcon(template.icon);
                }}
              >
                {template.name}
              </Chip>
            ))}
          </ChipRow>
        )}
      </Field>
      <Field label="Butuh berapa" htmlFor="goal-amount" error={errors.amount}>
        <CurrencyInput
          id="goal-amount"
          value={amount}
          onChange={setAmount}
          aria-invalid={!!errors.amount}
          className="h-14 text-2xl font-black sm:h-14 sm:text-2xl"
        />
      </Field>
      <Field label="Ingin tercapai tanggal" htmlFor="goal-date" optional>
        <DatePicker
          id="goal-date"
          value={targetDate}
          onValueChange={setTargetDate}
          min={todayISO()}
        />
      </Field>
      {initial ? null : (
        <Field
          label="Uangnya disimpan di"
          htmlFor="goal-pocket"
          hint={
            pocketId
              ? "Kemajuan mengikuti saldo pocket ini. Menabung berarti transfer ke sana."
              : "Hanya dicatat sebagai kemajuan. Saldo pocket tidak berubah."
          }
        >
          <Select
            id="goal-pocket"
            value={pocketId}
            onValueChange={setPocketId}
            options={[
              { value: "", label: "Tidak di pocket khusus" },
              ...pockets.map((pocket) => ({ value: pocket.id, label: pocket.name })),
            ]}
          />
        </Field>
      )}
      <Field label="Prioritas">
        <Segmented
          label="Prioritas"
          value={priority}
          onChange={setPriority}
          options={PRIORITIES}
        />
      </Field>
      <SwitchField
        label="Ingatkan kalau tertinggal"
        hint="Dikirim lewat notifikasi yang aktif."
        checked={reminder}
        onChange={setReminder}
      />
      {errors.form ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errors.form}
        </p>
      ) : null}
      <FormActions
        onCancel={onCancel}
        submitting={saving}
        submitLabel={initial ? "Simpan" : "Buat target"}
      />
    </form>
  );
}
