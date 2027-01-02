"use client";

import { useEffect, useState } from "react";
import { FlaskConical, TriangleAlert } from "lucide-react";
import { ForecastChart } from "@/components/plan/ForecastChart";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/ui/button";
import { CurrencyInput } from "@/components/ui/currency-input";
import { Segmented } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useMoney } from "@/hooks/useMoney";
import { forecastApi, type ApiAccount, type ApiForecast } from "@/lib/api";
import { formatDay } from "@/lib/listing";
import { cn, parseCurrencyInput } from "@/lib/utils";

const HORIZONS = [
  { value: "30", label: "30 hari" },
  { value: "60", label: "60 hari" },
  { value: "90", label: "90 hari" },
] as const;

const QUALITY: Record<ApiForecast["dataQuality"]["level"], string> = {
  low: "Datanya masih sedikit, jadi angkanya kasar",
  medium: "Datanya cukup",
  high: "Datanya lengkap",
};

const EMPTY_SCENARIO = { purchase: "", income: "", expense: "", saving: "" };

// The API takes changes per day; people think per month.
const perDay = (monthly: number) => Math.round((monthly / 30) * 100) / 100;

interface ForecastCardProps {
  pockets: ApiAccount[];
  defaultPocketId: string | null;
  /** Changes when goals or subscriptions change, to fetch again. */
  revision: number;
}

export function ForecastCard({ pockets, defaultPocketId, revision }: ForecastCardProps) {
  const { money } = useMoney();
  const [horizon, setHorizon] = useState<(typeof HORIZONS)[number]["value"]>("30");
  const [pocketId, setPocketId] = useState(defaultPocketId ?? "");
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [scenario, setScenario] = useState(EMPTY_SCENARIO);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [forecast, setForecast] = useState<ApiForecast | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let current = true;
    setLoading(true);
    forecastApi
      .get(Number(horizon) as 30 | 60 | 90, pocketId || undefined, scenarioId ?? undefined)
      .then((next) => {
        if (!current) return;
        setForecast(next);
        setError(null);
      })
      .catch((reason) => {
        if (!current) return;
        setForecast(null);
        setError(reason instanceof Error ? reason.message : "Perkiraan belum bisa dimuat.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [horizon, pocketId, scenarioId, revision]);

  // A scenario belongs to one pocket and period, so changing either drops it.
  const dropScenario = () => {
    if (scenarioId) void forecastApi.deleteScenario(scenarioId).catch(() => undefined);
    setScenarioId(null);
  };

  const applyScenario = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = (key: keyof typeof scenario) => parseCurrencyInput(scenario[key]);
    const overrides = {
      startingBalanceDelta: -value("purchase"),
      dailyIncomeDelta: perDay(value("income")),
      dailyExpenseDelta: perDay(value("expense") - value("saving")),
    };
    if (Object.values(overrides).every((change) => change === 0))
      return setFormError("Isi minimal satu perubahan.");
    setSaving(true);
    setFormError(null);
    try {
      const created = await forecastApi.createScenario({
        horizon: Number(horizon) as 30 | 60 | 90,
        ...(pocketId ? { accountId: pocketId } : {}),
        overrides,
      });
      dropScenario();
      setScenarioId(created.id);
      setEditing(false);
    } catch (reason) {
      setFormError(reason instanceof Error ? reason.message : "Simulasi gagal dihitung.");
    } finally {
      setSaving(false);
    }
  };

  const lowest = forecast?.points.reduce((low, point) =>
    point.balance < low.balance ? point : low,
  );
  const lastDay = forecast?.points[forecast.points.length - 1]?.date;

  const scenarioField = (key: keyof typeof scenario, label: string) => (
    <Field label={label} htmlFor={`scenario-${key}`}>
      <CurrencyInput
        id={`scenario-${key}`}
        value={scenario[key]}
        onChange={(value) => setScenario((current) => ({ ...current, [key]: value }))}
      />
    </Field>
  );

  return (
    <section
      aria-label="Perkiraan saldo"
      className="mf-card min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold tracking-[-0.015em]">Perkiraan saldo</h3>
        <Select
          aria-label="Pocket yang dihitung"
          className="w-44 min-w-0"
          value={pocketId}
          onValueChange={(value) => {
            dropScenario();
            setPocketId(value);
          }}
          options={[
            { value: "", label: "Semua pocket" },
            ...pockets.map((pocket) => ({ value: pocket.id, label: pocket.name })),
          ]}
        />
      </div>
      <div className="mt-3">
        <Segmented
          label="Jangka waktu"
          value={horizon}
          onChange={(value) => {
            dropScenario();
            setHorizon(value);
          }}
          options={HORIZONS}
        />
      </div>

      {error ? (
        <p role="alert" className="mt-4 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      ) : !forecast || !lowest || !lastDay ? (
        <Skeleton className="mt-4 h-72" />
      ) : (
        <div className={cn("mt-4 space-y-4 transition-opacity", loading && "opacity-60")}>
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <p className="text-xs text-muted-foreground">
              Sekitar {formatDay(lastDay, { day: "numeric", month: "long" })}
              <strong className="block text-2xl font-black leading-tight tabular-nums text-foreground sm:text-3xl">
                {money(forecast.endingBalance, forecast.currency)}
              </strong>
            </p>
            <p className="text-xs text-muted-foreground sm:text-right">
              Terendah, {formatDay(lowest.date, { day: "numeric", month: "long" })}
              <strong
                className={cn(
                  "block text-base tabular-nums",
                  forecast.negativeRisk ? "text-destructive" : "text-foreground",
                )}
              >
                {money(lowest.balance, forecast.currency)}
              </strong>
            </p>
          </div>
          {forecast.negativeRisk ? (
            <p className="flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
              Saldo bisa minus. Coba tunda pengeluaran besar atau pindahkan uang sebelum tanggal
              itu.
            </p>
          ) : null}
          <ForecastChart forecast={forecast} />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <details className="min-w-0 text-xs text-muted-foreground">
              <summary className="min-h-8 cursor-pointer py-1.5 font-semibold hover:text-foreground">
                Cara menghitungnya
              </summary>
              <ul className="mt-1 max-w-prose list-disc space-y-1 pl-4">
                <li>
                  {QUALITY[forecast.dataQuality.level]} ({forecast.dataQuality.transactionCount}{" "}
                  transaksi).
                </li>
                {forecast.assumptions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </details>
            <div className="flex items-center gap-2">
              {scenarioId ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    dropScenario();
                    setScenario(EMPTY_SCENARIO);
                  }}
                >
                  Hapus simulasi
                </Button>
              ) : null}
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <FlaskConical className="h-4 w-4" />
                {scenarioId ? "Ubah simulasi" : "Coba simulasi"}
              </Button>
            </div>
          </div>
        </div>
      )}

      <Modal
        open={editing}
        onClose={() => setEditing(false)}
        title="Bagaimana kalau…"
        description="Lihat dampaknya ke saldo. Catatanmu tidak berubah."
      >
        <form onSubmit={applyScenario} className="space-y-5" noValidate>
          {scenarioField("purchase", "Beli sesuatu sekarang seharga")}
          {scenarioField("income", "Pemasukan bertambah per bulan")}
          {scenarioField("expense", "Cicilan atau biaya baru per bulan")}
          {scenarioField("saving", "Pengeluaran dihemat per bulan")}
          {formError ? (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          <FormActions
            onCancel={() => setEditing(false)}
            submitting={saving}
            submitLabel="Lihat dampaknya"
          />
        </form>
      </Modal>
    </section>
  );
}
