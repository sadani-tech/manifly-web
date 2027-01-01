"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { experienceApi } from "@/lib/api";

// Bump when the menu moves again, so people see the new note once.
const NAVIGATION_VERSION = 2;

/** One-time pointer after the menu moved. Small enough not to hide content. */
export function NavigationChangeNotice() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    experienceApi
      .uiState("nav_financial_tooltip")
      .then((state) =>
        setVisible(Number(state.value?.version ?? 1) < NAVIGATION_VERSION),
      )
      .catch(() => undefined);
  }, []);
  const close = () => {
    setVisible(false);
    void experienceApi
      .setUiState("nav_financial_tooltip", { seen: true, version: NAVIGATION_VERSION })
      .catch(() => undefined);
  };
  if (!visible) return null;
  return (
    <aside
      role="status"
      className="page-enter mb-4 flex items-center gap-3 rounded-2xl border border-brand-lime/60 bg-brand-lime/15 py-2 pl-4 pr-2 text-sm"
    >
      <p className="min-w-0 flex-1">
        <strong>Menu lebih ringkas.</strong>{" "}
        <span className="md:hidden">
          Tombol + untuk mencatat, menu lain ada di Lainnya.
        </span>
        <span className="hidden md:inline">
          Mencatat lewat tombol Catat cepat. Analitik sampai Aturan otomatis kini
          langsung terlihat di bawah Keuangan.
        </span>
      </p>
      <button
        type="button"
        onClick={close}
        aria-label="Tutup info menu"
        className="focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-foreground/10"
      >
        <X className="h-4 w-4" />
      </button>
    </aside>
  );
}
