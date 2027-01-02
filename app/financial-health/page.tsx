"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, ChevronRight, EyeOff, HeartPulse, Minus } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { financialHealthApi, type ApiFinancialHealth } from "@/lib/api";
import { formatDay } from "@/lib/listing";
import { showToast } from "@/store/toastStore";

/** What each part means and where to do something about it. */
const PARTS: Record<string, { label: string; href: string; action: string }> = {
  savingsRate: { label: "Porsi tabungan", href: "/plan", action: "Atur target tabungan" },
  budgetAdherence: { label: "Patuh budget", href: "/budget", action: "Buka budget" },
  cashflowStability: {
    label: "Arus uang",
    href: "/analytics",
    action: "Lihat keluar dan masuk",
  },
  debtPressure: { label: "Beban utang", href: "/debts", action: "Buka utang" },
  dataCompleteness: {
    label: "Kelengkapan catatan",
    href: "/transactions",
    action: "Lengkapi kategori",
  },
};

const statusOf = (score: number) => (score >= 70 ? "safe" : score >= 40 ? "warning" : "over");
const WORDS = { safe: "Sehat", warning: "Perlu dijaga", over: "Perlu perhatian" } as const;

const monthName = (period: string) =>
  /^\d{4}-\d{2}$/.test(period)
    ? formatDay(`${period}-01`, { month: "long", year: "numeric" })
    : period;

export default function FinancialHealthPage() {
  const [health, setHealth] = useState<ApiFinancialHealth | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setHealth(await financialHealthApi.get());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const setEnabled = async (enabled: boolean) => {
    setSaving(true);
    try {
      await financialHealthApi.setEnabled(enabled);
      await load();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Pengaturan gagal disimpan", {
        error: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const header = (actions?: React.ReactNode) => (
    <PageHeader
      kicker="Jejak uangmu"
      title="Kesehatan keuangan"
      description={
        health?.enabled ? `Dihitung dari catatan ${monthName(health.period)}.` : undefined
      }
      actions={actions}
    />
  );

  if (!health)
    return (
      <div className="space-y-4 sm:space-y-5">
        {header()}
        {failed ? (
          <EmptyState
            title="Belum bisa dimuat"
            description="Periksa koneksimu, lalu coba lagi."
            action={<Button onClick={() => void load()}>Coba lagi</Button>}
          />
        ) : (
          <div role="status" aria-label="Memuat kesehatan keuangan" className="space-y-3">
            <Skeleton className="h-36" />
            <Skeleton className="h-64" />
          </div>
        )}
      </div>
    );

  if (!health.enabled)
    return (
      <div className="space-y-4 sm:space-y-5">
        {header()}
        <EmptyState
          icon={<HeartPulse className="h-5 w-5" />}
          title="Mau lihat kondisi keuanganmu?"
          description="Manifly menghitung skor dari tabungan, budget, arus uang, utang, dan kelengkapan catatanmu. Bisa disembunyikan lagi kapan saja."
          action={
            <Button disabled={saving} onClick={() => void setEnabled(true)}>
              Lihat kondisiku
            </Button>
          }
        />
      </div>
    );

  const score = health.score ?? null;
  const change = health.comparison?.change ?? null;
  const ChangeIcon = !change ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  // Weakest first: that is where a small change helps most.
  const parts = Object.entries(health.components ?? {}).sort(
    ([, a], [, b]) => (a.score ?? 101) - (b.score ?? 101),
  );

  return (
    <div className="space-y-4 sm:space-y-5">
      {header(
        <Menu
          label="Aksi kesehatan keuangan"
          disabled={saving}
          items={[
            {
              label: "Sembunyikan skor",
              icon: <EyeOff className="h-4 w-4" />,
              onSelect: () => void setEnabled(false),
            },
          ]}
        />,
      )}

      <section
        aria-label="Skor"
        className="rounded-2xl bg-brand-navy p-5 text-white dark:border dark:border-border"
      >
        {score === null ? (
          <>
            <p className="text-xl font-black">Belum cukup data</p>
            <p className="mt-1 text-sm text-white/70">{health.dataQuality?.reasons.join(" ")}</p>
          </>
        ) : (
          <div className="flex flex-wrap items-end justify-between gap-4">
            <p>
              <span className="text-6xl font-black leading-none tabular-nums text-brand-lime">
                {score}
              </span>
              <span className="text-lg text-white/70"> / 100</span>
              <span className="mt-2 block font-semibold">{WORDS[statusOf(score)]}</span>
            </p>
            {health.comparison && change !== null ? (
              <p className="flex items-center gap-1.5 text-sm text-white/80">
                <ChangeIcon className="h-4 w-4" aria-hidden />
                {change === 0
                  ? "Sama seperti"
                  : `${change > 0 ? "Naik" : "Turun"} ${Math.abs(change)} dari`}{" "}
                {monthName(health.comparison.period)}
              </p>
            ) : null}
          </div>
        )}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <ul
          aria-label="Rincian skor"
          className="mf-card h-fit divide-y divide-border/70 rounded-2xl border border-border bg-card px-4 sm:px-5"
        >
          {parts.map(([key, component]) => {
            const part = PARTS[key];
            return (
              <li key={key} className="py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-semibold">{part?.label ?? key}</h3>
                  <strong className="tabular-nums">
                    {component.score ?? (
                      <span className="text-sm font-normal text-muted-foreground">
                        Belum ada data
                      </span>
                    )}
                  </strong>
                </div>
                {component.score === null ? null : (
                  <ProgressBar
                    ratio={component.score / 100}
                    status={statusOf(component.score)}
                    label={part?.label ?? key}
                    className="mt-2"
                  />
                )}
                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <p className="text-sm text-muted-foreground">{component.reason}</p>
                  {part && (component.score === null || component.score < 70) ? (
                    <Link
                      href={part.href}
                      className="focus-ring inline-flex min-h-8 items-center gap-0.5 rounded-lg text-sm font-semibold hover:underline"
                    >
                      {part.action} <ChevronRight className="h-4 w-4" aria-hidden />
                    </Link>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>

        {health.recommendations?.length ? (
          <section
            aria-label="Langkah yang bisa dicoba"
            className="mf-card h-fit rounded-2xl border border-border bg-card p-4 sm:p-5"
          >
            <h3 className="text-lg font-bold tracking-[-0.015em]">Langkah yang bisa dicoba</h3>
            <ol className="mt-3 space-y-3">
              {health.recommendations.map((recommendation, index) => (
                <li key={recommendation} className="flex gap-3 text-sm leading-relaxed">
                  <span
                    aria-hidden
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-lime text-xs font-black text-brand-navy"
                  >
                    {index + 1}
                  </span>
                  {recommendation}
                </li>
              ))}
            </ol>
          </section>
        ) : null}
      </div>
    </div>
  );
}
