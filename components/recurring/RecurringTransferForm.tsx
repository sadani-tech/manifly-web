"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useMoney } from "@/hooks/useMoney";
import type { ApiAccount, ApiRecurringTransfer, RecurringFrequency } from "@/lib/api";
import { FREQUENCY_LABELS } from "@/lib/recurring";
import { parseCurrencyInput, todayISO } from "@/lib/utils";
import { useRecurringTransferStore } from "@/store/recurringTransferStore";
import { showToast } from "@/store/toastStore";

interface Share {
  key: number;
  pocketId: string;
  amount: string;
}

interface RecurringTransferFormProps {
  /** Own pockets that are not archived. */
  pockets: ApiAccount[];
  editing: ApiRecurringTransfer | null;
  initialSourceId?: string;
  onClose: () => void;
}

/** One pocket shared out over others: salary in, then everything to its place. */
export function RecurringTransferForm({
  pockets,
  editing,
  initialSourceId,
  onClose,
}: RecurringTransferFormProps) {
  const { addTransfers, updateTransfer } = useRecurringTransferStore();
  const { money, balance } = useMoney();
  const [sourceId, setSourceId] = useState(
    editing?.sourceAccountId ??
      pockets.find((pocket) => pocket.id === initialSourceId)?.id ??
      pockets[0]?.id ??
      "",
  );
  const [shares, setShares] = useState<Share[]>([
    {
      key: 0,
      pocketId: editing?.destinationAccountId ?? "",
      amount: editing ? String(Number(editing.amount)) : "",
    },
  ]);
  const [frequency, setFrequency] = useState<RecurringFrequency>(editing?.frequency ?? "monthly");
  const [startDate, setStartDate] = useState(editing?.startDate.slice(0, 10) ?? todayISO());
  const [endDate, setEndDate] = useState(editing?.endDate?.slice(0, 10) ?? "");
  const [fee, setFee] = useState(Number(editing?.adminFee) ? String(Number(editing?.adminFee)) : "");
  const [notes, setNotes] = useState(editing?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const source = pockets.find((pocket) => pocket.id === sourceId);
  // A fixed amount only means the same on both sides within one currency.
  const targets = pockets.filter(
    (pocket) => pocket.id !== sourceId && pocket.currency === source?.currency,
  );
  const valueOf = (share: Share) =>
    targets.some((pocket) => pocket.id === share.pocketId) ? share.pocketId : "";
  const taken = new Set(shares.map(valueOf));
  const adminFee = parseCurrencyInput(fee);
  const total = shares.reduce(
    (sum, share) => sum + parseCurrencyInput(share.amount) + adminFee,
    0,
  );

  const change = (key: number, patch: Partial<Share>) => {
    setError(null);
    setShares((rows) => rows.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (shares.some((share) => !valueOf(share))) return setError("Pilih pocket tujuannya.");
    if (shares.some((share) => parseCurrencyInput(share.amount) <= 0))
      return setError("Isi nominal untuk setiap pocket tujuan.");
    if (!startDate) return setError("Pilih tanggal mulai.");
    setSaving(true);
    const schedule = {
      sourceAccountId: sourceId,
      frequency,
      startDate,
      endDate: endDate || null,
      adminFee,
      notes: notes.trim() || null,
    };
    try {
      if (editing)
        await updateTransfer(editing.id, {
          ...schedule,
          destinationAccountId: shares[0].pocketId,
          amount: parseCurrencyInput(shares[0].amount),
        });
      else
        await addTransfers({
          ...schedule,
          items: shares.map((share) => ({
            destinationAccountId: share.pocketId,
            amount: parseCurrencyInput(share.amount),
          })),
        });
      showToast(editing ? "Perubahan tersimpan" : "Transfer rutin tersimpan");
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Gagal menyimpan.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Field
        label="Dari pocket"
        htmlFor="rt-source"
        hint={source ? `Saldo sekarang ${balance(source)}` : undefined}
      >
        <Select
          id="rt-source"
          value={sourceId}
          onValueChange={setSourceId}
          options={pockets.map((pocket) => ({ value: pocket.id, label: pocket.name }))}
        />
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">
          {editing ? "Ke pocket" : "Dibagi ke"} ({source?.currency ?? "IDR"})
        </legend>
        {targets.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Belum ada pocket lain dengan mata uang yang sama.
          </p>
        ) : (
          <ul className="space-y-2">
            {shares.map((share, index) => (
              <li key={share.key} className="flex items-center gap-2">
                <Select
                  aria-label={`Pocket tujuan ${index + 1}`}
                  className="min-w-0 flex-1"
                  value={valueOf(share)}
                  onValueChange={(pocketId) => change(share.key, { pocketId })}
                  placeholder="Pilih pocket"
                  options={targets
                    .filter((pocket) => pocket.id === share.pocketId || !taken.has(pocket.id))
                    .map((pocket) => ({ value: pocket.id, label: pocket.name }))}
                />
                <CurrencyInput
                  aria-label={`Nominal ${index + 1}`}
                  value={share.amount}
                  onChange={(amount) => change(share.key, { amount })}
                  className="w-32 shrink-0 text-right font-semibold sm:w-40"
                />
                {shares.length > 1 ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Hapus tujuan ${index + 1}`}
                    onClick={() => setShares((rows) => rows.filter((row) => row !== share))}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {!editing && shares.length < targets.length ? (
          <button
            type="button"
            onClick={() =>
              setShares((rows) => [
                ...rows,
                { key: Math.max(...rows.map((row) => row.key)) + 1, pocketId: "", amount: "" },
              ])
            }
            className="focus-ring mt-2 inline-flex h-11 items-center gap-1.5 rounded-full border border-dashed border-foreground/35 px-4 text-sm font-semibold text-muted-foreground transition-colors hover:border-foreground/60 hover:text-foreground sm:h-10"
          >
            <Plus className="h-4 w-4" /> Pocket tujuan
          </button>
        ) : null}
        {total > 0 ? (
          <p className="mt-3 flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2.5 text-sm">
            <span>Total keluar tiap kali</span>
            <strong className="tabular-nums">{money(total, source?.currency)}</strong>
          </p>
        ) : null}
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Diulang" htmlFor="rt-frequency">
          <Select
            id="rt-frequency"
            value={frequency}
            onValueChange={(value) => setFrequency(value as RecurringFrequency)}
            options={Object.entries(FREQUENCY_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </Field>
        <Field label="Biaya admin" htmlFor="rt-fee" optional>
          <CurrencyInput id="rt-fee" value={fee} onChange={setFee} />
        </Field>
        <Field label="Mulai" htmlFor="rt-start">
          <DatePicker
            id="rt-start"
            value={startDate}
            min={editing ? undefined : todayISO()}
            onValueChange={setStartDate}
            required
          />
        </Field>
        <Field label="Berakhir" htmlFor="rt-end">
          <DatePicker
            id="rt-end"
            value={endDate}
            min={startDate}
            onValueChange={setEndDate}
            placeholder="Terus berjalan"
          />
        </Field>
      </div>
      <Field label="Catatan" htmlFor="rt-notes" optional>
        <Input
          id="rt-notes"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Mis. bagi gaji"
          maxLength={200}
        />
      </Field>
      <p className="text-xs text-muted-foreground">
        Kalau sudah waktunya, tombol Catat muncul di Beranda. Manifly hanya mencatat; uang di
        bank tetap kamu pindahkan sendiri.
        {adminFee > 0 ? " Biaya admin dihitung per pocket tujuan." : ""}
      </p>
      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <FormActions onCancel={onClose} submitting={saving} disabled={targets.length === 0} />
    </form>
  );
}
