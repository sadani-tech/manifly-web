"use client";

import { useEffect } from "react";
import { Check, TriangleAlert, X } from "lucide-react";
import { useToastStore } from "@/store/toastStore";

const DURATION_MS = 5000;

export function Toaster() {
  const toast = useToastStore((state) => state.toast);
  const dismiss = useToastStore((state) => state.dismiss);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(dismiss, DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [toast, dismiss]);

  return (
    <div
      role={toast?.error ? "alert" : "status"}
      aria-live={toast?.error ? "assertive" : "polite"}
      className="pointer-events-none fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-[70] flex justify-center md:inset-x-auto md:bottom-6 md:right-6"
    >
      {toast ? (
        <div
          key={toast.id}
          className="page-enter pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl border border-white/10 bg-brand-navy py-2 pl-4 pr-2 text-sm text-white shadow-[0_18px_50px_rgba(0,0,0,.32)]"
        >
          {toast.error ? (
            <TriangleAlert className="h-4 w-4 shrink-0 text-amber-300" aria-hidden />
          ) : (
            <Check className="h-4 w-4 shrink-0 text-brand-lime" aria-hidden />
          )}
          <span className="min-w-0 flex-1 font-medium">{toast.message}</span>
          {toast.action ? (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                dismiss();
              }}
              className="focus-ring min-h-9 rounded-lg px-2.5 font-bold text-brand-lime hover:bg-white/10"
            >
              {toast.action.label}
            </button>
          ) : null}
          <button
            type="button"
            onClick={dismiss}
            aria-label="Tutup pesan"
            className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
