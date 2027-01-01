"use client";

import { useEffect, useState } from "react";
import { LinkList, type LinkListItem } from "@/components/shared/LinkList";
import { PageHeader } from "@/components/shared/PageHeader";
import { whatsappV2Api, type WhatsappStatus } from "@/lib/api";
import { cn } from "@/lib/utils";

const GROUPS: ReadonlyArray<{ title: string; items: LinkListItem[] }> = [
  {
    title: "Akun",
    items: [
      {
        href: "/settings/profile",
        label: "Profil & keamanan",
        icon: "UserCircle",
        description: "Nama, foto, kata sandi, hapus akun",
      },
      {
        href: "/settings/membership",
        label: "Membership",
        icon: "Crown",
        description: "Paket, pembayaran, dan pemakaian",
      },
    ],
  },
  {
    title: "Koneksi & pengingat",
    items: [
      {
        href: "/settings/whatsapp",
        label: "WhatsApp",
        icon: "MessageSquare",
        description: "Catat transaksi lewat chat",
      },
      {
        href: "/settings/notifications",
        label: "Notifikasi",
        icon: "Bell",
        description: "Pengingat harian dan pemberitahuan",
      },
    ],
  },
  {
    title: "Data",
    items: [
      {
        href: "/pockets",
        label: "Pocket",
        icon: "WalletCards",
        description: "Saldo, transfer, dan berbagi dengan orang lain",
      },
      {
        href: "/categories",
        label: "Kategori",
        icon: "Tags",
        description: "Nama, warna, dan ikon",
      },
      {
        href: "/settings/backup",
        label: "Cadangan data",
        icon: "DatabaseBackup",
        description: "Unduh atau pulihkan datamu",
      },
    ],
  },
];

const WHATSAPP_LABELS: Partial<Record<WhatsappStatus["state"], string>> = {
  connected: "Terhubung",
  restricted: "Dibatasi",
};

export default function SettingsPage() {
  const [whatsapp, setWhatsapp] = useState<WhatsappStatus | null>(null);
  useEffect(() => {
    whatsappV2Api
      .status()
      .then(setWhatsapp)
      .catch(() => setWhatsapp(null));
  }, []);

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader title="Pengaturan" description="Akun, koneksi, dan datamu." />
      {GROUPS.map((group) => (
        <section key={group.title} aria-label={group.title}>
          <h3 className="mb-2 text-sm font-bold text-muted-foreground">{group.title}</h3>
          <LinkList
            label={group.title}
            items={group.items.map((item) =>
              item.href === "/settings/whatsapp" && whatsapp
                ? {
                    ...item,
                    status: (
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-xs",
                          whatsapp.state === "connected"
                            ? "bg-brand-lime text-brand-navy"
                            : "bg-muted text-muted-foreground",
                        )}
                      >
                        {WHATSAPP_LABELS[whatsapp.state] ?? "Belum terhubung"}
                      </span>
                    ),
                  }
                : item,
            )}
          />
        </section>
      ))}
    </div>
  );
}
