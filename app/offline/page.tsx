import Link from "next/link";
import type { Metadata } from "next";
import { CloudOff } from "lucide-react";
import { buttonVariants } from "@/components/ui/button-variants";

export const metadata: Metadata = {
  title: "Offline",
  description: "Kamu sedang offline. Halaman yang pernah dibuka tetap bisa dilihat.",
};

export default function OfflinePage() {
  return (
    <div className="flex min-h-[80vh] flex-col items-center justify-center gap-6 px-6 text-center">
      <span
        aria-hidden
        className="flex h-16 w-16 items-center justify-center rounded-2xl bg-muted"
      >
        <CloudOff className="h-7 w-7" />
      </span>
      <div className="max-w-md space-y-2">
        <h1 className="text-2xl font-bold tracking-[-0.025em]">Kamu sedang offline</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Halaman yang pernah kamu buka tetap bisa dilihat. Transaksi yang kamu catat tersimpan di
          perangkat ini dan dikirim saat kamu online lagi.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Link href="/transactions" className={buttonVariants()}>
          Buka transaksi
        </Link>
        <Link href="/dashboard" className={buttonVariants({ variant: "outline" })}>
          Ke Beranda
        </Link>
      </div>
    </div>
  );
}
