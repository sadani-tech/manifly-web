"use client";

import { useState } from "react";
import { ArrowDownUp } from "lucide-react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { transfersApi, type ApiAccount } from "@/lib/api";
import { pocketBalance, pocketMoney } from "@/lib/pockets";
import { parseCurrencyInput, todayISO } from "@/lib/utils";

interface TransferFormProps {
  pockets: ApiAccount[];
  initialSourceId?: string;
  onDone: () => Promise<void>;
  onCancel: () => void;
}

const round = (value: number, digits: number) =>
  Math.round(value * 10 ** digits) / 10 ** digits;

export function TransferForm({
  pockets,
  initialSourceId,
  onDone,
  onCancel,
}: TransferFormProps) {
  const [sourceId, setSourceId] = useState(initialSourceId ?? pockets[0]?.id ?? "");
  const [destinationId, setDestinationId] = useState(
    pockets.find((pocket) => pocket.id !== sourceId)?.id ?? "",
  );
  const [amount, setAmount] = useState("");
  const [received, setReceived] = useState("");
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // One key per opened form, so a retry after a timeout is not a second transfer.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const source = pockets.find((pocket) => pocket.id === sourceId);
  const destination = pockets.find((pocket) => pocket.id === destinationId);
  const crossCurrency = !!source && !!destination && source.currency !== destination.currency;
  const sent = parseCurrencyInput(amount);
  const arrived = crossCurrency ? parseCurrencyInput(received) : sent;
  // Cross-currency transfers store all three figures; the rate follows from
  // the two amounts, which are what the bank statement shows.
  const rate = crossCurrency && sent > 0 ? round(arrived / sent, 8) : 1;

  const options = pockets.map((pocket) => ({
    value: pocket.id,
    label: `${pocket.name} · ${pocketBalance(pocket)}`,
  }));

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!source || !destination) return setError("Pilih pocket asal dan tujuan.");
    if (source.id === destination.id)
      return setError("Pocket asal dan tujuan harus berbeda.");
    if (sent <= 0 || arrived <= 0) return setError("Isi nominal lebih dari 0.");
    setSaving(true);
    try {
      await transfersApi.create({
        sourceAccountId: source.id,
        destinationAccountId: destination.id,
        sourceAmount: sent,
        destinationAmount: arrived,
        exchangeRate: rate,
        date,
        notes: notes.trim() || null,
        idempotencyKey,
      });
      await onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Transfer gagal dicatat.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="relative space-y-3">
        <Field label="Dari" htmlFor="transfer-from">
          <Select
            id="transfer-from"
            value={sourceId}
            onValueChange={setSourceId}
            placeholder="Pilih pocket"
            options={options}
          />
        </Field>
        <Button
          variant="outline"
          size="icon"
          aria-label="Tukar asal dan tujuan"
          title="Tukar asal dan tujuan"
          onClick={() => {
            setSourceId(destinationId);
            setDestinationId(sourceId);
          }}
          className="absolute right-3 top-[3.9rem] z-[1] h-9 w-9 bg-card sm:top-[3.6rem]"
        >
          <ArrowDownUp className="h-4 w-4" />
        </Button>
        <Field label="Ke" htmlFor="transfer-to">
          <Select
            id="transfer-to"
            value={destinationId}
            onValueChange={setDestinationId}
            placeholder="Pilih pocket"
            options={options.filter((option) => option.value !== sourceId)}
          />
        </Field>
      </div>
      <Field
        label={`${crossCurrency ? "Nominal dikirim" : "Nominal"} (${source?.currency ?? "IDR"})`}
        htmlFor="transfer-amount"
      >
        <CurrencyInput
          id="transfer-amount"
          value={amount}
          onChange={setAmount}
          className="h-14 text-2xl font-black sm:h-14 sm:text-2xl"
        />
      </Field>
      {crossCurrency ? (
        <Field
          label={`Nominal diterima (${destination.currency})`}
          htmlFor="transfer-received"
          hint={
            sent > 0 && arrived > 0
              ? `Kurs 1 ${source.currency} = ${pocketMoney(rate, destination.currency)}`
              : "Mata uangnya berbeda, isi sesuai yang benar-benar masuk."
          }
        >
          <CurrencyInput id="transfer-received" value={received} onChange={setReceived} />
        </Field>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tanggal" htmlFor="transfer-date">
          <DatePicker
            id="transfer-date"
            value={date}
            onValueChange={setDate}
            max={todayISO()}
            required
          />
        </Field>
        <Field label="Catatan" htmlFor="transfer-notes" optional>
          <Input
            id="transfer-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Mis. tabungan bulanan"
          />
        </Field>
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <FormActions onCancel={onCancel} submitting={saving} submitLabel="Catat transfer" />
    </form>
  );
}
