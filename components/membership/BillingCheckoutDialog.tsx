'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Field } from '@/components/shared/Field';
import { FormActions } from '@/components/shared/FormActions';
import { Modal } from '@/components/shared/Modal';
import { Select } from '@/components/ui/select';
import {
  billingApi,
  type BillingSummary,
  type MembershipPlanSummary,
} from '@/lib/api';
import { publicConfig } from '@/lib/public-config';

const money = (value: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);

export function BillingCheckoutDialog({
  plan,
  initialAddonQuantity = 0,
  onClose,
}: {
  plan: MembershipPlanSummary;
  initialAddonQuantity?: number;
  onClose: () => void;
}) {
  const [addonQuantity, setAddonQuantity] = useState(initialAddonQuantity);
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [consents, setConsents] = useState([false, false, false]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKey = useRef<string | null>(null);

  useEffect(() => {
    setSummary(null);
    setError(null);
    billingApi
      .summary(plan.code, addonQuantity)
      .then(setSummary)
      .catch((reason: unknown) =>
        setError(
          reason instanceof Error ? reason.message : 'Harga belum tersedia.',
        ),
      );
  }, [plan.code, addonQuantity]);

  const checkout = async () => {
    if (!consents.every(Boolean) || !summary || loading) return;
    setLoading(true);
    setError(null);
    try {
      idempotencyKey.current ??= crypto.randomUUID();
      const result = await billingApi.checkout({
        plan: plan.code as 'lite' | 'plus' | 'pro',
        addonQuantity,
        acceptTerms: true,
        acceptPrivacy: true,
        acceptRefundPolicy: true,
        policyVersion: publicConfig.policyVersion,
        idempotencyKey: idempotencyKey.current,
      });
      if (!result.checkoutUrl) {
        if (!result.vaNumber && !result.qrString) {
          throw new Error('Instruksi pembayaran belum tersedia.');
        }
        window.location.assign(
          `/checkout/success?reference=${encodeURIComponent(result.referenceId)}`,
        );
        return;
      }
      const url = new URL(result.checkoutUrl);
      const configuredHosts = (
        process.env.NEXT_PUBLIC_CHECKOUT_ALLOWED_HOSTS || ''
      )
        .split(',')
        .map((host) => host.trim().toLowerCase())
        .filter(Boolean);
      if (
        url.protocol !== 'https:' ||
        (configuredHosts.length > 0 &&
          !configuredHosts.includes(url.hostname.toLowerCase()))
      )
        throw new Error('Alamat pembayaran tidak dikenal.');
      window.location.assign(url.toString());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Pembayaran belum bisa dibuka.');
      setLoading(false);
    }
  };

  const maximumAddon = Math.max(
    0,
    3 - (summary?.configuration.plan.whatsappNumbers ?? 3),
  );
  const consentLabels = [
    <span key="terms">
      Saya menyetujui{' '}
      <Link className="font-semibold underline" href="/legal/terms" target="_blank">
        Syarat dan Ketentuan
      </Link>
      .
    </span>,
    <span key="privacy">
      Saya menyetujui{' '}
      <Link className="font-semibold underline" href="/legal/privacy" target="_blank">
        Kebijakan Privasi
      </Link>
      .
    </span>,
    <span key="refund">
      Saya memahami{' '}
      <Link className="font-semibold underline" href="/legal/refund" target="_blank">
        Kebijakan Pembatalan dan Pengembalian Dana
      </Link>
      .
    </span>,
  ];

  return (
    <Modal open onClose={onClose} title={`Paket ${plan.name}`} size="lg">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          void checkout();
        }}
      >
        {maximumAddon > 0 ? (
          <Field label="Nomor WhatsApp tambahan" htmlFor="checkout-addon">
            <Select
              id="checkout-addon"
              value={addonQuantity}
              onValueChange={(value) => setAddonQuantity(Number(value))}
              options={Array.from({ length: maximumAddon + 1 }, (_, quantity) => ({
                value: String(quantity),
                label: quantity === 0 ? 'Tidak perlu' : `${quantity} nomor`,
              }))}
            />
          </Field>
        ) : null}
        <dl className="space-y-2 rounded-2xl bg-muted/60 p-4 text-sm">
          {summary ? (
            <>
              {summary.lineItems.map((item) => (
                <div key={item.type} className="flex justify-between gap-3">
                  <dt>
                    {item.name}
                    {item.quantity > 1 ? ` × ${item.quantity}` : ''}
                  </dt>
                  <dd className="font-semibold tabular-nums">{money(item.amount)}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-3 border-t border-border pt-3 text-base font-bold">
                <dt>Total per bulan</dt>
                <dd className="tabular-nums">{money(summary.total)}</dd>
              </div>
            </>
          ) : (
            <div className="text-muted-foreground">
              {error ? 'Harga belum bisa dimuat.' : 'Menghitung harga…'}
            </div>
          )}
        </dl>
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>Pembayaran pertama dilakukan sekarang, lalu diperpanjang otomatis setiap bulan.</p>
          {summary?.replacementDisclosure ? <p>{summary.replacementDisclosure}</p> : null}
          {summary?.providerCostNotice ? <p>{summary.providerCostNotice}</p> : null}
        </div>
        <div className="space-y-3">
          {consentLabels.map((label, index) => (
            <label key={index} className="flex cursor-pointer items-start gap-3 text-sm">
              <input
                type="checkbox"
                checked={consents[index]}
                onChange={(event) =>
                  setConsents((current) =>
                    current.map((value, item) =>
                      item === index ? event.target.checked : value,
                    ),
                  )
                }
                className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
              />
              {label}
            </label>
          ))}
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <FormActions
          onCancel={onClose}
          submitting={loading}
          disabled={!summary || !consents.every(Boolean)}
          submitLabel="Lanjut ke pembayaran"
        />
      </form>
    </Modal>
  );
}
