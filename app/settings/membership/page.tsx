"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { BillingCheckoutDialog } from "@/components/membership/BillingCheckoutDialog";
import { BillingLifecyclePanel } from "@/components/membership/BillingLifecyclePanel";
import { UsageMeter } from "@/components/membership/UsageMeter";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import {
  billingApi,
  membershipApi,
  type BillingStatus,
  type EffectiveEntitlementsSnapshot,
  type MembershipAddonSummary,
  type MembershipPlanSummary,
  type MembershipSnapshot,
  type MembershipUsage,
} from "@/lib/api";
import { formatDay } from "@/lib/listing";
import { CAPABILITIES, capabilityValue } from "@/lib/membership";
import { cn } from "@/lib/utils";

interface Data {
  membership: MembershipSnapshot;
  plans: MembershipPlanSummary[];
  addons: MembershipAddonSummary[];
  usage: MembershipUsage[];
  effective: EffectiveEntitlementsSnapshot;
  billing: BillingStatus;
}

const TAGLINES: Record<string, string> = {
  free: "Untuk mulai mencatat.",
  lite: "Untuk catatan pribadi yang rutin.",
  plus: "Untuk beberapa pocket dan nomor.",
  pro: "Tanpa batas, dengan Asisten AI.",
};

function price(value: number, currency: string) {
  if (value === 0) return "Gratis";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export default function MembershipPage() {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [numbersNeeded, setNumbersNeeded] = useState<number | null>(null);
  const [shownPlan, setShownPlan] = useState("");
  const [checkout, setCheckout] = useState<{
    plan: MembershipPlanSummary;
    addonQuantity: number;
  } | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    const params = new URLSearchParams(window.location.search);
    const required =
      params.get("source") === "whatsapp-number-limit" ? Number(params.get("required")) : 0;
    const needed = Number.isFinite(required) && required > 0 ? required : null;
    setNumbersNeeded(needed);
    try {
      const [membership, plans, addons, usage, effective, billing] = await Promise.all([
        membershipApi.get(),
        membershipApi.plans(),
        membershipApi.addons(),
        membershipApi.usage(),
        membershipApi.entitlements(),
        billingApi.status().catch(() => ({
          checkoutEnabled: false,
          ready: false,
          reason: "Status pembayaran belum bisa diperiksa.",
          contractVersion: null,
        })),
      ]);
      setData({ membership, plans, addons, usage, effective, billing });
      const fitting = needed
        ? plans.find((plan) => (plan.entitlements["whatsapp.numbers"] ?? 0) >= needed)
        : undefined;
      setShownPlan(fitting?.code ?? membership.plan.code);
      const requested = plans.find(
        (plan) => plan.code === params.get("plan") && plan.priceMonthly > 0,
      );
      if (requested && billing.ready) setCheckout({ plan: requested, addonQuantity: 0 });
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  if (!data)
    return (
      <div className="space-y-4 sm:space-y-5">
        <PageHeader title="Membership" />
        {failed ? (
          <EmptyState
            title="Belum bisa dimuat"
            description="Periksa koneksimu, lalu coba lagi."
            action={<Button onClick={() => void load()}>Coba lagi</Button>}
          />
        ) : (
          <div role="status" aria-label="Memuat membership" className="space-y-3">
            <Skeleton className="h-52" />
            <Skeleton className="h-80" />
          </div>
        )}
      </div>
    );

  const { membership, plans, addons, usage, effective, billing } = data;
  const fittingPlan = numbersNeeded
    ? plans.find((plan) => (plan.entitlements["whatsapp.numbers"] ?? 0) >= numbersNeeded)
    : undefined;
  const currentPlan = plans.find((plan) => plan.code === membership.plan.code);

  const meters = CAPABILITIES.flatMap(({ key }) => {
    const own = effective.entitlements[key];
    if (own) return [{ key, used: own.usage, limit: own.unlimited ? -1 : (own.limit ?? 0) }];
    const shared = usage.find((item) => item.key === key);
    return shared ? [{ key, used: shared.used, limit: shared.limit }] : [];
  });

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader title="Membership" description="Paketmu, pemakaiannya, dan pilihan lain." />

      {numbersNeeded ? (
        <p className="rounded-2xl border border-border bg-card p-4 text-sm">
          <strong>Kamu butuh {numbersNeeded} nomor WhatsApp.</strong>{" "}
          Tambah nomor di paketmu
          sekarang{fittingPlan ? ` atau pilih ${fittingPlan.name}` : ""}. Nomor yang sudah terhubung
          tetap aman.{" "}
          <Link href="/settings/whatsapp" className="font-semibold underline">
            Kembali ke WhatsApp
          </Link>
        </p>
      ) : null}

      <SectionCard title={`Paket ${membership.plan.name}`}>
        <p className="-mt-2 mb-4 text-sm text-muted-foreground">
          {price(membership.plan.priceMonthly, membership.plan.currency)}
          {membership.plan.priceMonthly > 0 ? " per bulan" : ""} · kuota bulanan diperbarui{" "}
          {formatDay(membership.resetAt)}
        </p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-5 lg:grid-cols-4">
          {meters.map((meter) => (
            <UsageMeter
              key={meter.key}
              capability={meter.key}
              used={meter.used}
              limit={meter.limit}
            />
          ))}
        </div>
      </SectionCard>

      <section aria-label="Pilihan paket" id="plans" className="space-y-3">
        <div>
          <h3 className="text-lg font-bold tracking-[-0.015em]">Pilihan paket</h3>
          {billing.ready ? null : (
            <p className="text-sm text-muted-foreground">
              {billing.reason ?? "Pembayaran belum tersedia."} Paketmu sekarang tetap berjalan.
            </p>
          )}
        </div>
        {/* Phones compare by switching; wider screens show every plan at once. */}
        <div className="sm:hidden">
          <Segmented
            label="Paket"
            value={shownPlan}
            onChange={setShownPlan}
            options={plans.map((plan) => ({ value: plan.code, label: plan.name }))}
          />
        </div>
        <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {plans.map((plan) => {
            const active = membership.plan.code === plan.code;
            const fits = fittingPlan?.code === plan.code && !active;
            return (
              <article
                key={plan.code}
                aria-label={`Paket ${plan.name}`}
                className={cn(
                  "mf-card flex-col rounded-2xl border bg-card p-4 sm:flex sm:p-5",
                  shownPlan === plan.code ? "flex" : "hidden",
                  active || fits ? "border-foreground" : "border-border",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xl font-black">{plan.name}</h4>
                  {active || fits ? (
                    <span className="rounded-full bg-brand-lime px-2.5 py-1 text-xs font-bold text-brand-navy">
                      {active ? "Paketmu" : "Cocok untukmu"}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-lg font-bold tabular-nums">
                  {price(plan.priceMonthly, plan.currency)}
                  {plan.priceMonthly > 0 ? (
                    <span className="text-sm font-normal text-muted-foreground"> / bulan</span>
                  ) : null}
                </p>
                <p className="text-sm text-muted-foreground">{TAGLINES[plan.code]}</p>
                <dl className="mt-4 flex-1 space-y-2 border-t border-border/70 pt-4 text-sm">
                  {CAPABILITIES.map(({ key, label }) => {
                    const value = plan.entitlements[key] ?? 0;
                    return (
                      <div
                        key={key}
                        className={cn(
                          "flex items-baseline justify-between gap-3",
                          value === 0 && "opacity-60",
                        )}
                      >
                        <dt className="text-muted-foreground">{label}</dt>
                        <dd className="shrink-0 text-right font-semibold tabular-nums">
                          {value === 0 ? "Tidak ada" : capabilityValue(key, value)}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
                {active ? (
                  <p className="mt-5 flex h-11 items-center justify-center gap-2 text-sm font-semibold">
                    <Check className="h-4 w-4" aria-hidden /> Sedang dipakai
                  </p>
                ) : plan.priceMonthly === 0 ? (
                  <p className="mt-5 flex min-h-11 items-center justify-center text-center text-sm text-muted-foreground">
                    Berlaku otomatis saat paket berbayar berakhir
                  </p>
                ) : billing.ready ? (
                  <Button
                    className="mt-5 w-full"
                    onClick={() => setCheckout({ plan, addonQuantity: 0 })}
                  >
                    Pilih {plan.name}
                  </Button>
                ) : null}
              </article>
            );
          })}
        </div>
      </section>

      {addons.length > 0 ? (
        <SectionCard title="Tambahan untuk paketmu">
          <ul className="divide-y divide-border/70">
            {addons.map((addon) => {
              const active = membership.addons?.find((item) => item.code === addon.code);
              const base = currentPlan?.entitlements[addon.entitlementKey] ?? 0;
              const maximum = addon.platformLimit
                ? Math.max(
                    0,
                    Math.floor((addon.platformLimit - base) / addon.entitlementIncrement),
                  )
                : null;
              const available =
                maximum === null ? null : Math.max(0, maximum - (active?.quantity ?? 0));
              const buyable =
                billing.ready &&
                available !== 0 &&
                currentPlan !== undefined &&
                membership.plan.priceMonthly > 0;
              return (
                <li
                  key={addon.code}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-semibold">{addon.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {price(addon.priceMonthly, addon.currency)} per nomor tiap bulan
                      {active ? ` · ${active.quantity} aktif` : ""}
                      {available === 0
                        ? ` · sudah maksimal ${addon.platformLimit} nomor`
                        : membership.plan.priceMonthly === 0
                          ? " · untuk paket berbayar"
                          : ""}
                    </p>
                  </div>
                  {buyable ? (
                    <Button
                      size="sm"
                      onClick={() =>
                        setCheckout({
                          plan: currentPlan,
                          addonQuantity: Math.min(maximum ?? 0, (active?.quantity ?? 0) + 1),
                        })
                      }
                    >
                      Tambah
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </SectionCard>
      ) : null}

      <BillingLifecyclePanel />
      <p className="text-xs text-muted-foreground">{membership.pricingNotice}</p>

      {checkout ? (
        <BillingCheckoutDialog
          plan={checkout.plan}
          initialAddonQuantity={checkout.addonQuantity}
          onClose={() => setCheckout(null)}
        />
      ) : null}
    </div>
  );
}
