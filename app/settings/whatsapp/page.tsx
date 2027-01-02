"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Copy,
  ExternalLink,
  MessageSquare,
  Pencil,
  Plus,
  Star,
  Unlink,
} from "lucide-react";
import { SectionCard } from "@/components/dashboard/SectionCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { SearchField } from "@/components/shared/ListControls";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { UsageMeter } from "@/components/membership/UsageMeter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { ConnectWhatsappModal } from "@/components/whatsapp/ConnectWhatsappModal";
import { WhatsappNotificationSettings } from "@/components/whatsapp/WhatsappNotificationSettings";
import {
  membershipApi,
  whatsappV2Api,
  type MembershipUsage,
  type WhatsappNumber,
  type WhatsappStatus,
} from "@/lib/api";
import { formatDay, matchesQuery } from "@/lib/listing";
import { showToast } from "@/store/toastStore";

type Tab = "numbers" | "messages" | "commands";

const TABS = [
  { value: "numbers", label: "Nomor" },
  { value: "messages", label: "Pesan otomatis" },
  { value: "commands", label: "Perintah" },
] as const;

const QUOTAS = ["whatsapp.chat_actions", "whatsapp.voice_seconds", "whatsapp.proactive_deliveries"];

const actionButton =
  "focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground";

export default function WhatsAppSettingsPage() {
  const [status, setStatus] = useState<WhatsappStatus | null>(null);
  const [failed, setFailed] = useState(false);
  const [usage, setUsage] = useState<MembershipUsage[]>([]);
  const [tab, setTab] = useState<Tab>("numbers");
  const [connecting, setConnecting] = useState(false);
  const [renaming, setRenaming] = useState<WhatsappNumber | null>(null);
  const [removing, setRemoving] = useState<WhatsappNumber | null>(null);

  const load = useCallback(() => {
    whatsappV2Api
      .status()
      .then((next) => {
        setStatus(next);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);
  useEffect(() => {
    load();
    // The page works without quota figures.
    membershipApi
      .usage()
      .then(setUsage)
      .catch(() => setUsage([]));
  }, [load]);

  const setPrimary = async (number: WhatsappNumber) => {
    try {
      await whatsappV2Api.setPrimary(number.id);
      showToast(`${number.label} jadi nomor utama`);
      load();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Nomor utama gagal diubah", {
        error: true,
      });
    }
  };

  const numbers = status?.numbers ?? [];
  const unavailable = status?.state === "channel_unavailable";
  const full = status !== null && numbers.length >= status.limit;
  const upgradeHref = `/settings/membership?source=whatsapp-number-limit&required=${numbers.length + 1}`;

  const menuFor = (number: WhatsappNumber): MenuItem[] => [
    ...(number.isPrimary
      ? []
      : [
          {
            label: "Jadikan utama",
            icon: <Star className="h-4 w-4" />,
            onSelect: () => void setPrimary(number),
          },
        ]),
    {
      label: "Ubah nama",
      icon: <Pencil className="h-4 w-4" />,
      onSelect: () => setRenaming(number),
    },
    {
      label: "Lepaskan",
      icon: <Unlink className="h-4 w-4" />,
      destructive: true,
      onSelect: () => {
        if (number.isPrimary && numbers.length > 1)
          showToast("Jadikan nomor lain sebagai utama dulu.", { error: true });
        else setRemoving(number);
      },
    },
  ];

  return (
    <div className="max-w-3xl space-y-4 sm:space-y-5">
      <PageHeader
        title="WhatsApp"
        description="Catat transaksi cukup dengan mengirim chat."
        actions={
          numbers.length > 0 && !full && !unavailable ? (
            <Button onClick={() => setConnecting(true)}>
              <Plus className="h-4 w-4" /> Tambah nomor
            </Button>
          ) : undefined
        }
      />

      {!status ? (
        failed ? (
          <EmptyState
            title="Belum bisa dimuat"
            description="Periksa koneksimu, lalu coba lagi."
            action={<Button onClick={load}>Coba lagi</Button>}
          />
        ) : (
          <div role="status" aria-label="Memuat WhatsApp" className="space-y-3">
            <Skeleton className="h-12" />
            <Skeleton className="h-40" />
          </div>
        )
      ) : (
        <>
          {unavailable ? (
            <p role="status" className="rounded-2xl border border-border bg-card p-4 text-sm">
              <strong>WhatsApp sedang tidak tersedia.</strong>{" "}
              Sementara itu, catat lewat tombol +
              dengan kalimat yang sama, misalnya &ldquo;kopi 15rb&rdquo;.
            </p>
          ) : null}

          {numbers.length > 0 ? (
            <div className="sm:max-w-md">
              <Segmented label="Bagian" value={tab} onChange={setTab} options={TABS} />
            </div>
          ) : null}

          {numbers.length === 0 || tab === "numbers" ? (
            <>
              {numbers.length > 0 ? (
                <ListCard label="Nomor terhubung">
                  {numbers.map((number) => (
                    <ListRow
                      key={number.id}
                      icon={
                        <span
                          aria-hidden
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"
                        >
                          <MessageSquare className="h-[1.1rem] w-[1.1rem]" />
                        </span>
                      }
                      title={number.label}
                      details={[
                        number.phone,
                        number.isPrimary ? "Utama" : null,
                        number.state === "restricted"
                          ? "Dibatasi paket"
                          : `Sejak ${formatDay(number.linkedAt)}`,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                      actions={<Menu label={`Aksi ${number.label}`} items={menuFor(number)} />}
                    />
                  ))}
                </ListCard>
              ) : unavailable ? null : (
                <EmptyState
                  icon={<MessageSquare className="h-5 w-5" />}
                  title="Belum ada nomor terhubung"
                  description="Setelah terhubung, kirim “kopi 15rb” dan transaksinya langsung tercatat."
                  action={<Button onClick={() => setConnecting(true)}>Hubungkan WhatsApp</Button>}
                />
              )}
              {numbers.length > 0 ? (
                <p className="text-sm text-muted-foreground">
                  Semua nomor di sini bisa membuka data keuanganmu. Lepaskan nomor yang hilang atau
                  tidak dipakai lagi.
                  {full ? (
                    <>
                      {" "}
                      <Link
                        href={upgradeHref}
                        className="focus-ring font-semibold text-foreground underline"
                      >
                        Perlu nomor tambahan?
                      </Link>
                    </>
                  ) : null}
                </p>
              ) : null}
              {usage.length > 0 && numbers.length > 0 ? (
                <SectionCard
                  title="Kuota bulan ini"
                  href="/settings/membership"
                  linkLabel="Membership"
                >
                  <div className="grid gap-4 sm:grid-cols-3">
                    {QUOTAS.map((key) => {
                      const item = usage.find((entry) => entry.key === key);
                      return item ? (
                        <UsageMeter
                          key={key}
                          capability={key}
                          used={item.used}
                          limit={item.limit}
                        />
                      ) : null;
                    })}
                  </div>
                </SectionCard>
              ) : null}
            </>
          ) : null}

          {numbers.length > 0 && tab === "messages" ? (
            <WhatsappNotificationSettings status={status} onChanged={load} />
          ) : null}

          {numbers.length > 0 && tab === "commands" ? (
            <Commands businessPhone={unavailable ? null : status.businessPhone} />
          ) : null}
        </>
      )}

      {status ? (
        <ConnectWhatsappModal
          open={connecting}
          current={numbers.length}
          onClose={() => setConnecting(false)}
          onConnected={setStatus}
        />
      ) : null}
      <Modal open={renaming !== null} onClose={() => setRenaming(null)} title="Ubah nama nomor" size="sm">
        {renaming ? (
          <RenameForm number={renaming} onClose={() => setRenaming(null)} onSaved={load} />
        ) : null}
      </Modal>
      <Modal
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={`Lepaskan ${removing?.label ?? "nomor"}?`}
        description={`${removing?.phone ?? "Nomor ini"} langsung tidak bisa membuka data Manifly.`}
        size="sm"
      >
        {removing ? (
          <UnlinkForm number={removing} onClose={() => setRemoving(null)} onRemoved={load} />
        ) : null}
      </Modal>
    </div>
  );
}

function RenameForm({
  number,
  onClose,
  onSaved,
}: {
  number: WhatsappNumber;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [label, setLabel] = useState(number.label);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await whatsappV2Api.updateNumber(number.id, { label: label.trim() });
      onSaved();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Nama gagal disimpan");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Nama" htmlFor="wa-rename" error={error}>
        <Input
          id="wa-rename"
          value={label}
          maxLength={30}
          onChange={(event) => setLabel(event.target.value)}
        />
      </Field>
      <FormActions onCancel={onClose} submitting={busy} disabled={!label.trim()} />
    </form>
  );
}

function UnlinkForm({
  number,
  onClose,
  onRemoved,
}: {
  number: WhatsappNumber;
  onClose: () => void;
  onRemoved: () => void;
}) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await whatsappV2Api.unlink(number.id, password);
      showToast(`${number.label} dilepaskan`);
      onRemoved();
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Nomor gagal dilepaskan");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Kata sandi akun" htmlFor="wa-unlink-password" error={error}>
        <PasswordInput
          id="wa-unlink-password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </Field>
      <FormActions
        onCancel={onClose}
        submitting={busy}
        submitLabel="Lepaskan"
        disabled={!password}
      />
    </form>
  );
}

/** Everything the bot understands, searchable, ready to copy or send. */
function Commands({ businessPhone }: { businessPhone?: string | null }) {
  const [commands, setCommands] = useState<
    Awaited<ReturnType<typeof whatsappV2Api.commands>>
  >([]);
  const [query, setQuery] = useState("");
  useEffect(() => {
    whatsappV2Api
      .commands()
      .then(setCommands)
      .catch(() => setCommands([]));
  }, []);

  const shown = commands.filter((command) =>
    matchesQuery(query, [
      command.title,
      command.help,
      command.group,
      ...command.examples,
      ...(command.keywords ?? []),
    ]),
  );
  const groups = [...new Set(shown.map((command) => command.group))];

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`“${text}” disalin`);
    } catch {
      showToast("Gagal menyalin. Ketik langsung di WhatsApp.", { error: true });
    }
  };

  return (
    <div className="space-y-4">
      <SearchField
        label="Cari perintah"
        value={query}
        onChange={setQuery}
        placeholder="Cari perintah"
      />
      {groups.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          {query ? "Tidak ada perintah yang cocok." : "Daftar perintah belum bisa dimuat."}
        </p>
      ) : (
        groups.map((group) => (
          <section key={group} aria-label={group}>
            <h3 className="mb-2 text-sm font-bold text-muted-foreground">{group}</h3>
            <ListCard label={group}>
              {shown
                .filter((command) => command.group === group)
                .map((command) => {
                  const example = command.examples[0];
                  return (
                    <ListRow
                      key={command.name}
                      title={command.title}
                      details={
                        command.examples.length > 0 ? `“${command.examples.join("” atau “")}”` : command.help
                      }
                      actions={
                        example ? (
                          <>
                            <button
                              type="button"
                              aria-label={`Salin ${example}`}
                              onClick={() => void copy(example)}
                              className={actionButton}
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                            {businessPhone ? (
                              <a
                                href={`https://wa.me/${businessPhone}?text=${encodeURIComponent(example)}`}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`Kirim ${example} di WhatsApp`}
                                className={actionButton}
                              >
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            ) : null}
                          </>
                        ) : undefined
                      }
                    />
                  );
                })}
            </ListCard>
          </section>
        ))
      )}
    </div>
  );
}
