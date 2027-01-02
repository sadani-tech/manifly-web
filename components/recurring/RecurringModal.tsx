"use client";

import { useMemo, useState } from "react";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Segmented, TYPE_OPTIONS } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { CardColorField } from "@/components/shared/CardColorField";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { Modal } from "@/components/shared/Modal";
import type { ApiRecurring, CreateRecurringInput } from "@/lib/api";
import { FREQUENCY_LABELS } from "@/lib/recurring";
import { parseCurrencyInput, todayISO } from "@/lib/utils";
import { useAccountStore } from "@/store/accountStore";
import { useCategoryStore } from "@/store/categoryStore";
import { useRecurringStore } from "@/store/recurringStore";
import { showToast } from "@/store/toastStore";

interface Props {
  open: boolean;
  onClose: () => void;
  editing: ApiRecurring | null;
}

export function RecurringModal({ open, onClose, editing }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Ubah transaksi rutin" : "Transaksi rutin baru"}
    >
      <RecurringForm key={editing?.id ?? "new"} editing={editing} onClose={onClose} />
    </Modal>
  );
}

function RecurringForm({ editing, onClose }: Omit<Props, "open">) {
  const { addRecurring, updateRecurring } = useRecurringStore();
  const categories = useCategoryStore((state) => state.categories);
  const accounts = useAccountStore((state) => state.accounts);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);
  const accountId = editing?.accountId ?? activeAccountId ?? "";
  const account = accounts.find((item) => item.id === accountId);

  const [amount, setAmount] = useState(editing ? String(Number(editing.amount)) : "");
  const [type, setType] = useState<ApiRecurring["type"]>(editing?.type ?? "expense");
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? "");
  const [frequency, setFrequency] = useState<ApiRecurring["frequency"]>(
    editing?.frequency ?? "monthly",
  );
  const [startDate, setStartDate] = useState(editing?.startDate.slice(0, 10) ?? todayISO());
  const [endDate, setEndDate] = useState(editing?.endDate?.slice(0, 10) ?? "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [color, setColor] = useState(editing?.color ?? null);
  const [errors, setErrors] = useState<{
    amount?: string;
    category?: string;
    startDate?: string;
    save?: string;
  }>({});
  const [saving, setSaving] = useState(false);

  const validCategories = useMemo(
    () =>
      categories.filter(
        (category) =>
          !category.archivedAt &&
          !category.readOnly &&
          (category.type === type || category.type === "both"),
      ),
    [categories, type],
  );

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseCurrencyInput(amount);
    const next = {
      ...(parsed > 0 ? {} : { amount: "Isi nominal lebih dari 0." }),
      ...(categoryId ? {} : { category: "Pilih kategori." }),
      ...(startDate ? {} : { startDate: "Pilih tanggal mulai." }),
    };
    setErrors(next);
    if (Object.keys(next).length) return;
    const payload: CreateRecurringInput = {
      amount: parsed,
      type,
      categoryId,
      frequency,
      startDate,
      endDate: endDate || null,
      notes: notes.trim() || null,
      accountId,
      color,
    };
    setSaving(true);
    try {
      if (editing) await updateRecurring(editing.id, payload);
      else await addRecurring(payload);
      showToast(editing ? "Perubahan tersimpan" : "Transaksi rutin tersimpan");
      onClose();
    } catch (error) {
      setErrors({ save: error instanceof Error ? error.message : "Gagal menyimpan." });
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Segmented
        label="Jenis transaksi"
        value={type}
        onChange={(next) => {
          setType(next);
          setCategoryId("");
        }}
        options={TYPE_OPTIONS}
      />
      <Field
        label={`Nominal (${account?.currency ?? "IDR"})`}
        htmlFor="recurring-amount"
        error={errors.amount}
      >
        <CurrencyInput
          id="recurring-amount"
          value={amount}
          onChange={setAmount}
          aria-invalid={!!errors.amount}
          className="h-14 text-2xl font-black sm:h-14 sm:text-2xl"
        />
      </Field>
      <Field label="Nama" htmlFor="recurring-notes" optional>
        <Input
          id="recurring-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder={type === "income" ? "Mis. gaji bulanan" : "Mis. langganan internet"}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Diulang" htmlFor="recurring-frequency">
          <Select
            id="recurring-frequency"
            value={frequency}
            onValueChange={(next) => setFrequency(next as ApiRecurring["frequency"])}
            options={Object.entries(FREQUENCY_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
        </Field>
        <Field label="Kategori" htmlFor="recurring-category" error={errors.category}>
          <Select
            id="recurring-category"
            value={categoryId}
            onValueChange={setCategoryId}
            placeholder="Pilih kategori"
            options={validCategories.map((category) => ({
              value: category.id,
              label: category.name,
            }))}
          />
        </Field>
        <Field label="Mulai" htmlFor="recurring-start" error={errors.startDate}>
          <DatePicker
            id="recurring-start"
            value={startDate}
            onValueChange={setStartDate}
            required
          />
        </Field>
        <Field label="Berakhir" htmlFor="recurring-end">
          <DatePicker
            id="recurring-end"
            value={endDate}
            min={startDate}
            onValueChange={setEndDate}
            placeholder="Terus berjalan"
          />
        </Field>
      </div>
      {/* Only bills are drawn as cards; income and daily spending are not. */}
      {type === "expense" && frequency !== "daily" ? (
        <CardColorField value={color} onChange={setColor} />
      ) : null}
      <p className="text-xs text-muted-foreground">
        Masuk ke Pocket <strong>{account?.name ?? "aktif"}</strong>. Kalau sudah waktunya, tombol
        Catat muncul di Beranda.
      </p>
      {errors.save ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errors.save}
        </p>
      ) : null}
      <FormActions onCancel={onClose} submitting={saving} disabled={!accountId} />
    </form>
  );
}
