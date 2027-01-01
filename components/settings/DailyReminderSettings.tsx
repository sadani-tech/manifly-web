"use client";

import { useEffect, useState } from "react";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { Field } from "@/components/shared/Field";
import { Chip } from "@/components/shared/ListControls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SwitchField } from "@/components/ui/switch";
import { pushApi } from "@/lib/api";
import { ALL_DAYS, useNotificationStore } from "@/store/notificationStore";
import { showToast } from "@/store/toastStore";

// Weekday numbers as JavaScript and the API count them: 0 is Sunday.
const DAYS = [
  { value: 1, label: "Sen" },
  { value: 2, label: "Sel" },
  { value: 3, label: "Rab" },
  { value: 4, label: "Kam" },
  { value: 5, label: "Jum" },
  { value: 6, label: "Sab" },
  { value: 0, label: "Min" },
];

const dayName = (day: number) => ALL_DAYS[(day + 6) % 7];
const dayNumber = (name: (typeof ALL_DAYS)[number]) => (ALL_DAYS.indexOf(name) + 1) % 7;

interface Reminder {
  enabled: boolean;
  time: string;
  days: number[];
}

const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window;

async function currentSubscription() {
  if (!pushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/**
 * One reminder for this device. The server sends it when it can, so it arrives
 * with the app closed; otherwise the app itself shows it while it is open.
 */
export function DailyReminderSettings({
  allowed,
}: {
  /** Asks for permission and reports on this page when it is refused. */
  allowed: () => Promise<boolean>;
}) {
  const local = useNotificationStore();
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [server, setServer] = useState<Reminder | null>(null);
  const [subscribedHere, setSubscribedHere] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [time, setTime] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    pushApi
      .getSettings()
      .then(async (settings) => {
        const subscription = await currentSubscription().catch(() => null);
        if (!current) return;
        if (settings.publicKey && pushSupported()) {
          setPublicKey(settings.publicKey);
          setServer({ enabled: settings.enabled, time: settings.time, days: settings.days });
          setSubscribedHere(subscription !== null);
        }
      })
      // Without the server the in-app reminder still works.
      .catch(() => undefined)
      .finally(() => {
        if (current) setLoaded(true);
      });
    return () => {
      current = false;
    };
  }, []);

  if (!loaded) return null;

  const reminder: Reminder =
    server?.enabled || (server && !local.reminderEnabled)
      ? server
      : {
          enabled: local.reminderEnabled,
          time: local.reminderTime,
          days: local.activeDays.map(dayNumber),
        };

  const save = async (patch: Partial<Reminder>) => {
    const next = { ...reminder, ...patch };
    setSaving(true);
    try {
      if (next.enabled && !(await allowed())) return;
      if (publicKey) {
        if (next.enabled) await subscribe(publicKey);
        else await unsubscribe();
        setServer(await pushApi.updateSettings(next));
        setSubscribedHere(next.enabled);
        // The server sends it now; leave only one of the two on.
        local.setReminderEnabled(false);
      } else {
        local.setReminderEnabled(next.enabled);
        local.setReminderTime(next.time);
        local.setActiveDays(next.days.map(dayName));
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Pengingat gagal disimpan", {
        error: true,
      });
    } finally {
      setTime(null);
      setSaving(false);
    }
  };

  return (
    <SectionCard title="Pengingat mencatat">
      <div className="space-y-4">
        <SwitchField
          label="Ingatkan saya setiap hari"
          hint={
            publicKey
              ? "Muncul di perangkat ini, juga saat Manifly tertutup."
              : "Muncul di perangkat ini selama Manifly terbuka."
          }
          checked={reminder.enabled}
          disabled={saving}
          onChange={(enabled) => void save({ enabled })}
        />
        {reminder.enabled ? (
          <>
            {publicKey && !subscribedHere ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted/60 p-3 text-sm">
                <span>Aktif di perangkat lain, belum di sini.</span>
                <Button size="sm" disabled={saving} onClick={() => void save({})}>
                  Aktifkan di sini
                </Button>
              </div>
            ) : null}
            <Field label="Jam" htmlFor="reminder-time" className="max-w-40">
              <Input
                id="reminder-time"
                type="time"
                value={time ?? reminder.time}
                onChange={(event) => setTime(event.target.value)}
                onBlur={() => {
                  if (time && time !== reminder.time) void save({ time });
                  else setTime(null);
                }}
              />
            </Field>
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">Hari</legend>
              <div className="flex flex-wrap gap-2">
                {DAYS.map((day) => {
                  const active = reminder.days.includes(day.value);
                  return (
                    <Chip
                      key={day.value}
                      active={active}
                      onClick={() => {
                        if (active && reminder.days.length === 1) {
                          showToast("Pilih minimal satu hari, atau matikan pengingatnya.", {
                            error: true,
                          });
                          return;
                        }
                        void save({
                          days: active
                            ? reminder.days.filter((value) => value !== day.value)
                            : [...reminder.days, day.value],
                        });
                      }}
                    >
                      {day.label}
                    </Chip>
                  );
                })}
              </div>
            </fieldset>
          </>
        ) : null}
      </div>
    </SectionCard>
  );
}

/** The service worker may still be installing; don't wait for it forever. */
async function readyRegistration() {
  const timeout = new Promise<never>((_, reject) =>
    window.setTimeout(
      () => reject(new Error("Pengingat belum siap. Muat ulang Manifly lalu coba lagi.")),
      8000,
    ),
  );
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

async function subscribe(publicKey: string) {
  const registration = await readyRegistration();
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(publicKey),
    }));
  await pushApi.subscribe(subscription.toJSON());
}

async function unsubscribe() {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await pushApi.unsubscribe(subscription.endpoint);
  await subscription.unsubscribe();
}

function keyBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = `${value}${"=".repeat((4 - (value.length % 4)) % 4)}`;
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((char) => char.charCodeAt(0)));
}
