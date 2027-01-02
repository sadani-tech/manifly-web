"use client";

import { useState } from "react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { useMoney } from "@/hooks/useMoney";
import { goalsApi, type ApiAccount, type ApiGoal } from "@/lib/api";
import { parseCurrencyInput, todayISO } from "@/lib/utils";

interface SavingFormProps {
  goal: ApiGoal;
  /** Pockets the money can come from, used when the goal lives in a pocket. */
  sources: ApiAccount[];
  initialSourceId?: string;
  onDone: (message: string) => Promise<void>;
  onCancel: () => void;
}

/** Add money to a goal, or take it back out. */
export function SavingForm({
  goal,
  sources,
  initialSourceId,
  onDone,
  onCancel,
}: SavingFormProps) {
  const { money, balance } = useMoney();
  const [kind, setKind] = useState<"add" | "subtract">("add");
  const [amount, setAmount] = useState("");
  const [sourceId, setSourceId] = useState(
    sources.find((pocket) => pocket.id === initialSourceId)?.id ?? sources[0]?.id ?? "",
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // One key per opened form, so retrying after a timeout does not save twice.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const inPocket = goal.accountId !== null;
  const value = parseCurrencyInput(amount);
  const suggestion = goal.neededMonthly ? Math.min(goal.neededMonthly, goal.remaining) : 0;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (value <= 0) return setError("Isi nominal lebih dari 0.");
    if (kind === "subtract" && value > goal.progress)
      return setError(`Yang terkumpul baru ${money(goal.progress, goal.currency)}.`);
    setSaving(true);
    try {
      await goalsApi.contribute(goal.id, {
        amount: value,
        kind,
        date: todayISO(),
        idempotencyKey,
        ...(inPocket ? { sourceAccountId: sourceId } : {}),
      });
      const shown = money(value, goal.currency);
      await onDone(
        kind === "add"
          ? `${shown} ditambahkan ke ${goal.name}`
          : `${shown} diambil dari ${goal.name}`,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Gagal menyimpan.");
      setSaving(false);
    }
  };

  if (inPocket && sources.length === 0)
    return (
      <p className="text-sm text-muted-foreground">
        Target ini tersimpan di pocket. Untuk menabung ke sana kamu perlu pocket lain dengan mata
        uang {goal.currency} sebagai sumbernya.
      </p>
    );

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {inPocket ? (
        <Field
          label="Ambil dari"
          htmlFor="saving-source"
          hint="Dicatat sebagai transfer antar-pocket."
        >
          <Select
            id="saving-source"
            value={sourceId}
            onValueChange={setSourceId}
            options={sources.map((pocket) => ({
              value: pocket.id,
              label: `${pocket.name} · ${balance(pocket)}`,
            }))}
          />
        </Field>
      ) : (
        <Segmented
          label="Jenis perubahan"
          value={kind}
          onChange={(next) => {
            setKind(next);
            setError(null);
          }}
          options={[
            { value: "add", label: "Menabung", tone: "lime" },
            { value: "subtract", label: "Ambil kembali" },
          ]}
        />
      )}
      <Field
        label={`Nominal (${goal.currency})`}
        htmlFor="saving-amount"
        error={error}
        hint={`Terkumpul ${money(goal.progress, goal.currency)}, kurang ${money(goal.remaining, goal.currency)}.`}
      >
        <CurrencyInput
          id="saving-amount"
          value={amount}
          onChange={(next) => {
            setAmount(next);
            setError(null);
          }}
          aria-invalid={!!error}
          className="h-14 text-2xl font-black sm:h-14 sm:text-2xl"
        />
      </Field>
      {kind === "add" && suggestion > 0 ? (
        <button
          type="button"
          onClick={() => setAmount(String(Math.ceil(suggestion)))}
          className="focus-ring min-h-10 rounded-full border border-border px-3.5 text-sm font-semibold hover:bg-accent"
        >
          Sesuai rencana: {money(Math.ceil(suggestion), goal.currency)}
        </button>
      ) : null}
      <FormActions onCancel={onCancel} submitting={saving} />
    </form>
  );
}
