"use client";

import { useEffect, useState } from "react";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { Field } from "@/components/shared/Field";
import { Input } from "@/components/ui/input";
import { SwitchField } from "@/components/ui/switch";
import {
  waNotificationsApi,
  whatsappV2Api,
  type WaNotificationSettings,
  type WhatsappStatus,
} from "@/lib/api";
import { showToast } from "@/store/toastStore";

const TYPES = [
  {
    key: "notifyDailyInput",
    label: "Pengingat mencatat",
    hint: "Dikirim kalau hari itu belum ada catatan.",
  },
  {
    key: "notifyOverBudget",
    label: "Budget terlewati",
    hint: "Saat pengeluaran melewati batasnya.",
  },
  {
    key: "notifyDebtDue",
    label: "Utang jatuh tempo",
    hint: "Sehari sebelumnya dan pada harinya.",
  },
  {
    key: "notifyMonthlyRecap",
    label: "Rekap bulanan",
    hint: "Setiap tanggal 1 untuk bulan sebelumnya.",
  },
] as const;

/** Messages Manifly may start by itself: permission, then kinds, then numbers. */
export function WhatsappNotificationSettings({
  status,
  onChanged,
}: {
  status: WhatsappStatus;
  onChanged: () => void;
}) {
  const [settings, setSettings] = useState<WaNotificationSettings | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    waNotificationsApi
      .get()
      .then(setSettings)
      .catch(() => setFailed(true));
  }, []);

  const save = async (patch: Partial<WaNotificationSettings>) => {
    if (!settings) return;
    const before = settings;
    setSettings({ ...settings, ...patch });
    setSaving(true);
    try {
      setSettings(await waNotificationsApi.update(patch));
    } catch (error) {
      setSettings(before);
      showToast(error instanceof Error ? error.message : "Pengaturan gagal disimpan", {
        error: true,
      });
    } finally {
      setSaving(false);
    }
  };

  const setNumber = async (id: string, notificationsEnabled: boolean) => {
    setSaving(true);
    try {
      await whatsappV2Api.updateNumber(id, { notificationsEnabled });
      onChanged();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Nomor gagal diperbarui", {
        error: true,
      });
    } finally {
      setSaving(false);
    }
  };

  if (failed)
    return (
      <p className="text-sm text-muted-foreground">
        Pengaturan pesan WhatsApp belum bisa dimuat. Muat ulang halaman untuk mencoba lagi.
      </p>
    );
  if (!settings) return null;

  return (
    <SectionCard title="Pesan WhatsApp otomatis">
      <div className="space-y-4">
        <SwitchField
          label="Izinkan Manifly mengirim pesan"
          hint="Bisa dimatikan kapan saja, atau balas STOP di WhatsApp."
          checked={settings.waProactiveOptIn}
          disabled={saving}
          onChange={(waProactiveOptIn) => void save({ waProactiveOptIn })}
        />
        {settings.waProactiveOptIn ? (
          <>
            <div className="space-y-4 border-t border-border/70 pt-4">
              {TYPES.map((type) => (
                <div key={type.key} className="space-y-3">
                  <SwitchField
                    label={type.label}
                    hint={type.hint}
                    checked={settings[type.key]}
                    disabled={saving}
                    onChange={(checked) => void save({ [type.key]: checked })}
                  />
                  {type.key === "notifyDailyInput" && settings.notifyDailyInput ? (
                    <Field label="Jam" htmlFor="wa-reminder-time" className="max-w-40">
                      <Input
                        id="wa-reminder-time"
                        type="time"
                        value={settings.dailyInputTime}
                        onChange={(event) =>
                          setSettings({ ...settings, dailyInputTime: event.target.value })
                        }
                        onBlur={(event) =>
                          event.target.value
                            ? void save({ dailyInputTime: event.target.value })
                            : undefined
                        }
                      />
                    </Field>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="space-y-3 border-t border-border/70 pt-4">
              <p className="text-sm text-muted-foreground">
                Kirim ke nomor ini. Tiap nomor tambahan ikut memakai kuota pesan.
              </p>
              {status.numbers.map((number) => (
                <SwitchField
                  key={number.id}
                  label={number.label}
                  hint={number.phone}
                  checked={number.notificationsEnabled}
                  disabled={saving || number.state !== "active"}
                  onChange={(checked) => void setNumber(number.id, checked)}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>
    </SectionCard>
  );
}
