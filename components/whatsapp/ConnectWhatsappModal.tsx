"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ExternalLink, Loader2 } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Field } from "@/components/shared/Field";
import { FormActions } from "@/components/shared/FormActions";
import { Modal } from "@/components/shared/Modal";
import { buttonVariants } from "@/components/ui/button-variants";
import { Input } from "@/components/ui/input";
import { whatsappV2Api, type WhatsappLinkInvite, type WhatsappStatus } from "@/lib/api";
import { cn } from "@/lib/utils";
import { showToast } from "@/store/toastStore";

const connectedCount = (status: WhatsappStatus) =>
  status.numbers.filter((number) => number.state !== "revoked").length;

/** Name the number, agree, then send one message from it. Closes by itself. */
export function ConnectWhatsappModal({
  open,
  current,
  onClose,
  onConnected,
}: {
  open: boolean;
  /** Numbers connected before this one. */
  current: number;
  onClose: () => void;
  onConnected: (status: WhatsappStatus) => void;
}) {
  const [label, setLabel] = useState(current === 0 ? "Pribadi" : "Kerja");
  const [accepted, setAccepted] = useState(false);
  const [invite, setInvite] = useState<WhatsappLinkInvite | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const finish = useRef({ onClose, onConnected });
  useEffect(() => {
    finish.current = { onClose, onConnected };
  });

  useEffect(() => {
    if (!open || !invite) return;
    const timer = window.setInterval(() => {
      whatsappV2Api
        .status()
        .then((status) => {
          if (connectedCount(status) <= current) return;
          window.clearInterval(timer);
          showToast("WhatsApp terhubung. Coba kirim: kopi 15rb");
          finish.current.onConnected(status);
          finish.current.onClose();
          setInvite(null);
          setAccepted(false);
        })
        // A failed check is tried again on the next round.
        .catch(() => undefined);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [open, invite, current]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!accepted) {
      setError("Centang persetujuan di atas dulu.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      setInvite(await whatsappV2Api.invite(label.trim() || undefined));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Tautan belum bisa dibuat. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setInvite(null);
    setError(null);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Hubungkan WhatsApp"
      description={
        invite
          ? "Kirim pesan yang sudah terisi dari nomor yang mau dihubungkan. Jangan ubah isinya."
          : undefined
      }
    >
      {invite ? (
        <div className="space-y-4">
          <div className="mx-auto hidden w-fit rounded-2xl bg-white p-3 sm:block">
            <QRCodeSVG value={invite.linkUrl} size={180} />
          </div>
          <a
            href={invite.linkUrl}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ size: "lg" }), "w-full")}
          >
            <ExternalLink className="h-4 w-4" /> Buka WhatsApp
          </a>
          <p
            role="status"
            className="flex items-center justify-center gap-2 text-sm text-muted-foreground"
          >
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Menunggu pesanmu. Berlaku sampai{" "}
            {new Date(invite.expiresAt).toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
            })}
            .
          </p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Field label="Nama nomor" htmlFor="wa-label" hint="Supaya mudah dibedakan nanti.">
            <Input
              id="wa-label"
              value={label}
              maxLength={30}
              onChange={(event) => setLabel(event.target.value)}
            />
          </Field>
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-border p-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => {
                setAccepted(event.target.checked);
                setError(null);
              }}
              className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
            />
            <span>
              Saya meminta Manifly memproses pesan WhatsApp yang saya kirim untuk menyediakan
              fitur bot. Pesan suara atau gambar hanya dikirim ke penyedia AI saat saya memakai
              fitur itu. Ini bukan persetujuan untuk pesan otomatis. Baca{" "}
              <Link className="font-semibold underline" href="/legal/privacy" target="_blank">
                Kebijakan Privasi
              </Link>
              .
            </span>
          </label>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <FormActions onCancel={close} submitting={busy} submitLabel="Lanjut" />
        </form>
      )}
    </Modal>
  );
}
