"use client";

import { useCallback, useEffect, useState } from "react";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { DailyReminderSettings } from "@/components/settings/DailyReminderSettings";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { SwitchField } from "@/components/ui/switch";
import { WhatsappNotificationSettings } from "@/components/whatsapp/WhatsappNotificationSettings";
import { whatsappV2Api, type WhatsappStatus } from "@/lib/api";
import { requestNotificationPermission, showDailyReminderNotification } from "@/lib/notifications";
import { useNotificationStore } from "@/store/notificationStore";
import { showToast } from "@/store/toastStore";

const BLOCKED = "Notifikasi diblokir. Izinkan dulu di pengaturan browser.";

export default function NotificationSettingsPage() {
  const overBudgetEnabled = useNotificationStore((state) => state.overBudgetEnabled);
  const setOverBudgetEnabled = useNotificationStore((state) => state.setOverBudgetEnabled);
  const [blocked, setBlocked] = useState(false);
  const [whatsapp, setWhatsapp] = useState<WhatsappStatus | null>(null);

  const loadWhatsapp = useCallback(() => {
    whatsappV2Api
      .status()
      .then(setWhatsapp)
      .catch(() => setWhatsapp(null));
  }, []);
  useEffect(() => {
    setBlocked("Notification" in window && Notification.permission === "denied");
    loadWhatsapp();
  }, [loadWhatsapp]);

  const allowed = async () => {
    const granted = (await requestNotificationPermission()) === "granted";
    const denied = !granted && "Notification" in window && Notification.permission === "denied";
    setBlocked(denied);
    // When blocked, the notice on this page already says so.
    if (!granted && !denied) showToast("Izinkan notifikasi dulu.", { error: true });
    return granted;
  };

  return (
    <div className="max-w-2xl space-y-4 sm:space-y-5">
      <PageHeader
        title="Notifikasi"
        description="Pilih kabar yang ingin kamu terima."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              if (await allowed()) await showDailyReminderNotification();
            }}
          >
            Kirim contoh
          </Button>
        }
      />
      {blocked ? (
        <p
          role="alert"
          className="rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {BLOCKED}
        </p>
      ) : null}
      <DailyReminderSettings allowed={allowed} />
      <SectionCard title="Budget">
        <SwitchField
          label="Budget terlewati"
          hint="Muncul di perangkat ini selama Manifly terbuka."
          checked={overBudgetEnabled}
          onChange={async (checked) => {
            if (!checked || (await allowed())) setOverBudgetEnabled(checked);
          }}
        />
      </SectionCard>
      {whatsapp?.linked ? (
        <WhatsappNotificationSettings status={whatsapp} onChanged={loadWhatsapp} />
      ) : null}
    </div>
  );
}
