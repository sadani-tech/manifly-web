"use client";

import { useEffect, useState } from "react";
import { MessageCircle, X } from "lucide-react";
import { ConnectWhatsappModal } from "@/components/whatsapp/ConnectWhatsappModal";
import { Button } from "@/components/ui/button";
import { whatsappV2Api, type WhatsappStatus } from "@/lib/api";
import { v2Flags } from "@/lib/featureFlags";

const DISMISSED_KEY = "manifly:whatsapp-banner-dismissed";

/** One-line offer on the dashboard. Once closed it stays closed. */
export function WhatsappConnectBanner() {
  const [status, setStatus] = useState<WhatsappStatus | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!v2Flags.whatsappBanner) return;
    const closed = localStorage.getItem(DISMISSED_KEY) === "1";
    setDismissed(closed);
    if (closed) return;
    whatsappV2Api
      .status()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  if (dismissed || status?.state !== "not_connected") return null;

  return (
    <>
      <section
        aria-label="Hubungkan WhatsApp"
        className="flex items-center gap-3 rounded-2xl border border-border bg-card py-2 pl-4 pr-2"
      >
        <MessageCircle className="h-5 w-5 shrink-0" aria-hidden />
        <p className="min-w-0 flex-1 text-sm">
          <strong>Catat lewat WhatsApp.</strong>{" "}
          <span className="text-muted-foreground">Cukup kirim &ldquo;kopi 15rb&rdquo;.</span>
        </p>
        <Button size="sm" onClick={() => setOpen(true)}>
          Hubungkan
        </Button>
        <button
          type="button"
          aria-label="Jangan tampilkan lagi"
          onClick={() => {
            localStorage.setItem(DISMISSED_KEY, "1");
            setDismissed(true);
          }}
          className="focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
        >
          <X className="h-4 w-4" />
        </button>
      </section>
      <ConnectWhatsappModal
        open={open}
        current={status.activeCount}
        onClose={() => setOpen(false)}
        onConnected={setStatus}
      />
    </>
  );
}
