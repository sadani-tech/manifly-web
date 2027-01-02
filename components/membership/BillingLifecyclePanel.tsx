'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Field } from '@/components/shared/Field';
import { FormActions } from '@/components/shared/FormActions';
import { Modal } from '@/components/shared/Modal';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { billingApi } from '@/lib/api';
import { showToast } from '@/store/toastStore';

type SubscriptionResult = Awaited<ReturnType<typeof billingApi.subscription>>;

const date = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString('id-ID', {
        dateStyle: 'long',
        timeZone: 'Asia/Jakarta',
      })
    : '—';

/** Renewal, cancellation and refunds; only for people who pay. */
export function BillingLifecyclePanel() {
  const [data, setData] = useState<SubscriptionResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [refundOpen, setRefundOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    billingApi
      .subscription()
      .then(setData)
      .catch(() => null);
  useEffect(() => {
    void load();
  }, []);
  if (!data?.subscription) return null;
  const subscription = data.subscription;
  const cancelled = subscription.status === 'cancelled';
  const latestPaidCycle = subscription.cycles.find((cycle) => cycle.status === 'SUCCEEDED');

  const run = async (action: 'cancel' | 'resume') => {
    setBusy(true);
    try {
      if (action === 'cancel') await billingApi.cancel();
      else await billingApi.resume();
      await load();
      showToast(
        action === 'cancel'
          ? 'Perpanjangan otomatis dihentikan'
          : 'Perpanjangan otomatis aktif lagi',
      );
    } catch (reason) {
      showToast(reason instanceof Error ? reason.message : 'Perubahan gagal disimpan', {
        error: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const requestRefund = async (event: FormEvent) => {
    event.preventDefault();
    if (!latestPaidCycle || reason.trim().length < 10) {
      setError('Tulis alasannya minimal 10 karakter.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await billingApi.requestRefund({
        paymentReference: latestPaidCycle.reference,
        requestedAmount: latestPaidCycle.amount,
        reason: reason.trim(),
      });
      showToast(result.message);
      setRefundOpen(false);
      setReason('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Permintaan gagal dikirim.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <SectionCard title="Langganan">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {cancelled
            ? `Tidak diperpanjang. Akses berlaku sampai ${date(subscription.paidThrough)}.`
            : `Diperpanjang otomatis. Sudah dibayar sampai ${date(subscription.paidThrough)}.`}
        </p>
        <div className="flex flex-wrap gap-2">
          {latestPaidCycle ? (
            <Button variant="ghost" size="sm" onClick={() => setRefundOpen(true)}>
              Minta pengembalian dana
            </Button>
          ) : null}
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => (cancelled ? void run('resume') : setConfirmStop(true))}
          >
            {cancelled ? 'Perpanjang lagi' : 'Hentikan perpanjangan'}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmStop}
        title="Hentikan perpanjangan?"
        description={`Paketmu tetap aktif sampai ${date(subscription.paidThrough)}, lalu kembali ke Free.`}
        confirmLabel="Hentikan"
        destructive
        onConfirm={() => void run('cancel')}
        onClose={() => setConfirmStop(false)}
      />
      <Modal
        open={refundOpen && latestPaidCycle !== undefined}
        onClose={() => setRefundOpen(false)}
        title="Minta pengembalian dana"
        description={
          latestPaidCycle
            ? `Permintaan ${new Intl.NumberFormat('id-ID', {
                style: 'currency',
                currency: latestPaidCycle.currency,
                maximumFractionDigits: 0,
              }).format(latestPaidCycle.amount)} akan ditinjau tim Manifly.`
            : undefined
        }
      >
        <form onSubmit={requestRefund} className="space-y-4">
          <Field label="Alasan" htmlFor="refund-reason" error={error}>
            <Textarea
              id="refund-reason"
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
          <FormActions
            onCancel={() => setRefundOpen(false)}
            submitting={busy}
            submitLabel="Kirim permintaan"
          />
        </form>
      </Modal>
    </SectionCard>
  );
}
