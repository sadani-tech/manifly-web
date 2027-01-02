"use client";

import { useState } from "react";
import { ArrowDownUp, ChevronDown, NotebookPen, Plus, X } from "lucide-react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { Chip } from "@/components/shared/ListControls";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useMoney } from "@/hooks/useMoney";
import { transfersApi, type ApiAccount } from "@/lib/api";
import { CURRENCIES } from "@/lib/constants";
import { formatDay, relativeDay } from "@/lib/listing";
import { pocketMoney, POCKET_TYPES } from "@/lib/pockets";
import type { CurrencyCode } from "@/lib/types";
import { cn, formatCurrencyInput, parseCurrencyInput, todayISO } from "@/lib/utils";

interface TransferFormProps {
  pockets: ApiAccount[];
  initialSourceId?: string;
  initialDestinationId?: string;
  onDone: () => Promise<void>;
  onCancel: () => void;
}

// What banks charge for BI-FAST and for an ordinary online transfer.
const USUAL_FEES = [2_500, 6_500];

const round = (value: number, digits: number) =>
  Math.round(value * 10 ** digits) / 10 ** digits;

const symbolOf = (currency = "IDR") =>
  CURRENCIES[currency as CurrencyCode]?.symbol ?? currency;

const dateLabel = (iso: string) => {
  const words = relativeDay(iso);
  return words === "Hari ini" || words === "Kemarin"
    ? words
    : formatDay(iso, { day: "numeric", month: "short", year: "numeric" });
};

const DASHED =
  "focus-ring inline-flex h-11 items-center gap-1.5 rounded-full border border-dashed border-foreground/35 px-4 text-sm font-semibold text-muted-foreground transition-colors hover:border-foreground/60 hover:text-foreground sm:h-10";

/** One end of the transfer: which pocket, how much, and what it holds now. */
function Side({
  label,
  pocket,
  pockets,
  onPocketChange,
  children,
  action,
}: {
  label: string;
  pocket?: ApiAccount;
  pockets: ApiAccount[];
  onPocketChange: (id: string) => void;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  const { balance } = useMoney();
  const Icon = pocket ? POCKET_TYPES[pocket.type].icon : null;
  return (
    <section
      aria-label={`${label} ${pocket?.name ?? ""}`}
      className="rounded-[1.35rem] border border-border bg-muted/45 p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <span className="shrink-0 text-sm font-semibold text-muted-foreground">{label}</span>
        <Select
          aria-label={`${label} pocket: ${pocket?.name ?? "belum dipilih"}`}
          className="min-w-0"
          buttonClassName="h-11 max-w-full gap-1.5 rounded-full border-border bg-card px-3 font-bold sm:h-10 [&>svg]:hidden"
          menuMinWidth={250}
          value={pocket?.id ?? ""}
          onValueChange={onPocketChange}
          placeholder="Pilih pocket"
          options={pockets.map((item) => ({
            value: item.id,
            label: (
              <span className="block min-w-0">
                <span className="block truncate font-semibold">{item.name}</span>
                <span className="block text-xs font-normal tabular-nums text-muted-foreground">
                  {item.type === "credit_card" ? "Tagihan " : ""}
                  {balance(item)}
                </span>
              </span>
            ),
          }))}
          triggerContent={
            <span className="flex min-w-0 items-center gap-2">
              {Icon ? <Icon className="h-4 w-4 shrink-0" aria-hidden /> : null}
              <span className="min-w-0 truncate">{pocket?.name ?? "Pilih pocket"}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </span>
          }
        />
      </div>
      <div className="mt-2 flex items-baseline gap-1.5 text-3xl font-black leading-tight tracking-[-0.03em]">
        <span aria-hidden>{symbolOf(pocket?.currency)}</span>
        {children}
      </div>
      <div className="mt-1 flex min-h-6 flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        {pocket ? (
          <span className="tabular-nums">
            {pocket.type === "credit_card" ? "Tagihan" : "Saldo"} {balance(pocket)}
          </span>
        ) : null}
        {action}
      </div>
    </section>
  );
}

const AMOUNT_INPUT =
  "h-auto min-w-0 flex-1 rounded-md border-0 bg-transparent p-0 text-3xl font-black leading-tight tracking-[-0.03em] shadow-none focus-visible:border-0 focus-visible:bg-transparent focus-visible:ring-0 sm:h-auto sm:text-3xl";

export function TransferForm({
  pockets,
  initialSourceId,
  initialDestinationId,
  onDone,
  onCancel,
}: TransferFormProps) {
  const { money } = useMoney();
  const [sourceId, setSourceId] = useState(
    initialSourceId && initialSourceId !== initialDestinationId
      ? initialSourceId
      : // Money rarely comes from a credit card, so prefer any other pocket.
        (pockets.find(
          (pocket) => pocket.id !== initialDestinationId && pocket.type !== "credit_card",
        )?.id ??
          pockets.find((pocket) => pocket.id !== initialDestinationId)?.id ??
          ""),
  );
  const [destinationId, setDestinationId] = useState(
    initialDestinationId ?? pockets.find((pocket) => pocket.id !== sourceId)?.id ?? "",
  );
  const [amount, setAmount] = useState("");
  const [received, setReceived] = useState("");
  const [date, setDate] = useState(todayISO());
  const [fee, setFee] = useState<string | null>(null);
  const [notes, setNotes] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // One key per opened form, so a retry after a timeout is not a second transfer.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const source = pockets.find((pocket) => pocket.id === sourceId);
  const destination = pockets.find((pocket) => pocket.id === destinationId);
  const crossCurrency = !!source && !!destination && source.currency !== destination.currency;
  const sent = parseCurrencyInput(amount);
  const arrived = crossCurrency ? parseCurrencyInput(received) : sent;
  const adminFee = parseCurrencyInput(fee);
  // Cross-currency transfers store all three figures; the rate follows from
  // the two amounts, which are what the bank statement shows.
  const rate = crossCurrency && sent > 0 ? round(arrived / sent, 8) : 1;
  const bill =
    destination?.type === "credit_card" && !crossCurrency && destination.balance < 0
      ? Math.abs(destination.balance)
      : 0;
  const short =
    !!source && source.type !== "credit_card" && sent > 0 && sent + adminFee > source.balance;

  const swap = () => {
    setSourceId(destinationId);
    setDestinationId(sourceId);
    setError(null);
  };
  /** Picking the pocket that is on the other side means: turn them around. */
  const choose = (side: "source" | "destination", id: string) => {
    setError(null);
    if (id === (side === "source" ? destinationId : sourceId)) return swap();
    if (side === "source") setSourceId(id);
    else setDestinationId(id);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!source || !destination) return setError("Pilih pocket asal dan tujuan.");
    if (sent <= 0) return setError("Isi nominal yang dikirim.");
    if (arrived <= 0) return setError(`Isi nominal yang masuk ke ${destination.name}.`);
    setSaving(true);
    try {
      await transfersApi.create({
        sourceAccountId: source.id,
        destinationAccountId: destination.id,
        sourceAmount: sent,
        destinationAmount: arrived,
        exchangeRate: rate,
        date,
        notes: notes?.trim() || null,
        ...(adminFee > 0 ? { adminFee } : {}),
        idempotencyKey,
      });
      await onDone();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Transfer gagal dicatat.");
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <Side
          label="Dari"
          pocket={source}
          pockets={pockets}
          onPocketChange={(id) => choose("source", id)}
        >
          <CurrencyInput
            aria-label={`Nominal dikirim (${source?.currency ?? "IDR"})`}
            value={amount}
            onChange={(value) => {
              setAmount(value);
              setError(null);
            }}
            className={AMOUNT_INPUT}
          />
        </Side>
        <div className="relative z-[1] -my-3.5 flex justify-center">
          <Button
            variant="outline"
            size="icon"
            aria-label="Tukar asal dan tujuan"
            title="Tukar asal dan tujuan"
            onClick={swap}
            className="h-11 w-11 rounded-full bg-card shadow-md sm:h-11 sm:w-11"
          >
            <ArrowDownUp className="h-4 w-4" />
          </Button>
        </div>
        <Side
          label="Ke"
          pocket={destination}
          pockets={pockets}
          onPocketChange={(id) => choose("destination", id)}
          action={
            bill > 0 ? (
              <button
                type="button"
                onClick={() => setAmount(String(bill))}
                className="focus-ring -my-1 min-h-8 rounded-full bg-brand-lime px-3 text-xs font-bold text-brand-navy"
              >
                Bayar penuh
              </button>
            ) : null
          }
        >
          {crossCurrency ? (
            <CurrencyInput
              aria-label={`Nominal diterima (${destination.currency})`}
              value={received}
              onChange={(value) => {
                setReceived(value);
                setError(null);
              }}
              className={AMOUNT_INPUT}
            />
          ) : (
            <span
              className={cn("min-w-0 truncate tabular-nums", sent === 0 && "text-muted-foreground")}
            >
              {formatCurrencyInput(amount) || "0"}
            </span>
          )}
        </Side>
      </div>

      {crossCurrency ? (
        <p className="text-sm text-muted-foreground">
          {sent > 0 && arrived > 0
            ? // Quote the stronger currency, or the rate would read "1 IDR = ¥0".
              rate < 1
              ? `Kurs 1 ${destination.currency} = ${pocketMoney(sent / arrived, source.currency)}`
              : `Kurs 1 ${source.currency} = ${pocketMoney(rate, destination.currency)}`
            : "Mata uangnya berbeda. Isi kedua nominal sesuai yang keluar dan yang masuk."}
        </p>
      ) : null}
      {short ? (
        <p
          role="status"
          className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-sm"
        >
          Lebih besar dari saldo {source.name} yang tercatat. Transfer tetap bisa disimpan.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center justify-center gap-2">
        <DatePicker
          aria-label={`Tanggal transfer: ${dateLabel(date)}`}
          value={date}
          onValueChange={setDate}
          max={todayISO()}
          required
          formatValue={dateLabel}
          buttonClassName="h-11 w-auto rounded-full bg-card px-4 font-semibold sm:h-10"
        />
        {fee === null ? (
          <button type="button" onClick={() => setFee("")} className={DASHED}>
            <Plus className="h-4 w-4" /> Biaya admin
          </button>
        ) : null}
        {notes === null ? (
          <button type="button" onClick={() => setNotes("")} className={DASHED}>
            <NotebookPen className="h-4 w-4" /> Catatan
          </button>
        ) : null}
      </div>

      {fee !== null ? (
        <Field
          label={`Biaya admin (${source?.currency ?? "IDR"})`}
          htmlFor="transfer-fee"
          hint={
            adminFee > 0
              ? `Dicatat sebagai pengeluaran. Total keluar ${money(sent + adminFee, source?.currency)}.`
              : "Ditambahkan di atas nominal transfer, dan dicatat sebagai pengeluaran."
          }
        >
          <div className="flex items-center gap-2">
            <CurrencyInput
              id="transfer-fee"
              value={fee}
              onChange={setFee}
              autoFocus
              className="min-w-0 flex-1"
            />
            {source?.currency === "IDR"
              ? USUAL_FEES.map((value) => (
                  <Chip
                    key={value}
                    active={adminFee === value}
                    onClick={() => setFee(String(value))}
                  >
                    {value.toLocaleString("id-ID")}
                  </Chip>
                ))
              : null}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Hapus biaya admin"
              onClick={() => setFee(null)}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </Field>
      ) : null}
      {notes !== null ? (
        <Field label="Catatan" htmlFor="transfer-notes">
          <Input
            id="transfer-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Mis. tabungan bulanan"
            autoFocus
          />
        </Field>
      ) : null}

      <p className="text-center text-xs text-muted-foreground">
        Transfer tidak dihitung sebagai pengeluaran.
      </p>
      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <FormActions onCancel={onCancel} submitting={saving} submitLabel="Catat transfer" />
    </form>
  );
}
