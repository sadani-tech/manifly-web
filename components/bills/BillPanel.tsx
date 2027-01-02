"use client";

import { useState } from "react";
import Link from "next/link";
import { Ban, Check, Loader2, Pencil, SkipForward, Undo2 } from "lucide-react";
import { Field } from "@/components/shared/Field";
import { FormFooter } from "@/components/shared/FormActions";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DatePicker } from "@/components/ui/date-picker";
import { Select } from "@/components/ui/select";
import { SwitchField } from "@/components/ui/switch";
import { billsApi, type ApiAccount, type ApiBill, type BillRef } from "@/lib/api";
import { formatDay } from "@/lib/listing";
import type { Category } from "@/lib/types";
import { parseCurrencyInput, todayISO } from "@/lib/utils";
import { useMoney } from "@/hooks/useMoney";

interface BillPanelProps {
  bill: ApiBill;
  pockets: ApiAccount[];
  categories: Category[];
  /** Runs after a change was stored; `undoable` offers a way back. */
  onDone: (message: string, undoable?: BillRef) => Promise<void>;
  onEdit: () => void;
  onStop: () => void;
}

/** Everything about one bill: pay it, skip it, put it back, or change it. */
export function BillPanel({ bill, pockets, categories, onDone, onEdit, onStop }: BillPanelProps) {
  const { money } = useMoney();
  const payable = pockets.filter((pocket) => pocket.currency === bill.currency);
  const [amount, setAmount] = useState(String(bill.amount));
  const [paidOn, setPaidOn] = useState(todayISO());
  const [pocketId, setPocketId] = useState(
    payable.find((pocket) => pocket.id === bill.accountId)?.id ?? payable[0]?.id ?? "",
  );
  const [categoryId, setCategoryId] = useState(bill.categoryId ?? "");
  const [record, setRecord] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const ref: BillRef = {
    source: bill.source,
    sourceId: bill.sourceId,
    dueDate: bill.dueDate,
  };

  const run = async (task: () => Promise<unknown>, message: string, undoable?: BillRef) => {
    setSaving(true);
    setError(null);
    try {
      await task();
      await onDone(message, undoable);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Perubahan gagal disimpan.");
      setSaving(false);
    }
  };

  const pay = (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseCurrencyInput(amount);
    if (value <= 0) return setError("Isi nominal lebih dari 0.");
    if (record && !pocketId)
      return setError(`Belum ada pocket ${bill.currency} yang bisa dipakai membayar.`);
    void run(
      () =>
        billsApi.pay({
          ...ref,
          amount: value,
          paidOn,
          record,
          ...(record ? { accountId: pocketId } : {}),
          ...(record && categoryId ? { categoryId } : {}),
        }),
      `${bill.name} lunas`,
      ref,
    );
  };

  const problem = error ? (
    <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {error}
    </p>
  ) : null;

  const manage = (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="sm" disabled={saving} onClick={onEdit}>
        <Pencil className="h-4 w-4" /> Ubah tagihan
      </Button>
      <Button
        variant="ghost"
        size="sm"
        className="text-destructive hover:bg-destructive/10"
        disabled={saving}
        onClick={onStop}
      >
        <Ban className="h-4 w-4" /> Hentikan
      </Button>
    </div>
  );

  if (bill.status !== "unpaid")
    return (
      <div className="space-y-5">
        <dl className="divide-y divide-border/70 rounded-2xl border border-border text-sm">
          {(
            [
              ["Status", bill.status === "paid" ? "Lunas" : "Dilewati"],
              ["Nominal", money(bill.amount, bill.currency)],
              ["Jatuh tempo", formatDay(bill.dueDate)],
              bill.paidOn ? ["Dibayar", formatDay(bill.paidOn)] : null,
            ] as const
          )
            .filter((row) => row !== null)
            .map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 px-4 py-3">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
        </dl>
        {bill.status === "paid" ? (
          <p className="text-sm text-muted-foreground">
            {bill.transactionId ? (
              <>
                Pembayarannya sudah masuk{" "}
                <Link href="/transactions" className="font-semibold text-foreground underline underline-offset-4">
                  Transaksi
                </Link>
                . Membatalkan juga menghapus catatan itu.
              </>
            ) : (
              "Ditandai lunas tanpa catatan pengeluaran."
            )}
          </p>
        ) : null}
        {problem}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {manage}
          <Button
            variant="outline"
            disabled={saving}
            onClick={() => void run(() => billsApi.undo(ref), `${bill.name} belum lunas lagi`)}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Undo2 className="h-4 w-4" />}
            Jadikan belum lunas
          </Button>
        </div>
      </div>
    );

  return (
    <form onSubmit={pay} className="space-y-5" noValidate>
      <Field label={`Nominal (${bill.currency})`} htmlFor="bill-amount">
        <CurrencyInput
          id="bill-amount"
          value={amount}
          onChange={setAmount}
          className="h-14 text-2xl font-black sm:h-14 sm:text-2xl"
        />
      </Field>
      <SwitchField
        label="Catat sebagai pengeluaran"
        hint={record ? "Saldo pocket ikut berkurang." : "Hanya ditandai lunas, saldo tidak berubah."}
        checked={record}
        onChange={setRecord}
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Dibayar tanggal" htmlFor="bill-date" className={record ? undefined : "col-span-2"}>
          <DatePicker
            id="bill-date"
            value={paidOn}
            onValueChange={setPaidOn}
            max={todayISO()}
            required
          />
        </Field>
        {record ? (
          <>
            <Field label="Dari pocket" htmlFor="bill-pocket">
              <Select
                id="bill-pocket"
                value={pocketId}
                onValueChange={setPocketId}
                placeholder="Pilih pocket"
                options={payable.map((pocket) => ({ value: pocket.id, label: pocket.name }))}
              />
            </Field>
            <Field label="Kategori" htmlFor="bill-category" className="col-span-2">
              <Select
                id="bill-category"
                value={categoryId}
                onValueChange={setCategoryId}
                options={[
                  { value: "", label: "Otomatis (Tagihan)" },
                  ...categories.map((category) => ({ value: category.id, label: category.name })),
                ]}
              />
            </Field>
          </>
        ) : null}
      </div>
      {manage}
      {problem}
      <FormFooter>
        <Button
          variant="outline"
          disabled={saving}
          title="Tidak dibayar kali ini, dan tidak dihitung"
          onClick={() => void run(() => billsApi.skip(ref), `${bill.name} dilewati kali ini`, ref)}
        >
          <SkipForward className="h-4 w-4" /> Lewati
        </Button>
        <Button type="submit" className="flex-1" disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          Tandai lunas
        </Button>
      </FormFooter>
    </form>
  );
}
