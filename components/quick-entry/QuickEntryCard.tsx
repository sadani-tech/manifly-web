"use client";

import { useRef, useState } from "react";
import { ArrowUp, Camera, Mic } from "lucide-react";
import { useAccountStore } from "@/store/accountStore";
import { useQuickEntryStore } from "@/store/quickEntryStore";

/**
 * Dashboard entry point for Catat Cepat (PRD v2.1a QE-01): type right here
 * and press Enter, or go straight to speaking or picking a receipt photo.
 */
export function QuickEntryCard() {
  const [text, setText] = useState("");
  const photoInput = useRef<HTMLInputElement>(null);
  const openQuickEntry = useQuickEntryStore((state) => state.openQuickEntry);
  const writable = useAccountStore((state) =>
    state.accounts.some(
      (account) => !account.archivedAt && !account.readOnly && account.role !== "viewer",
    ),
  );

  if (!writable) return null;

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        openQuickEntry({ text: text.trim(), origin: "dashboard" });
        setText("");
      }}
      className="mf-card flex items-center gap-1 rounded-2xl border-2 border-brand-navy/80 bg-card p-1.5 pl-4 transition-shadow focus-within:ring-4 focus-within:ring-brand-lime/50 dark:border-brand-lime/60"
    >
      <label htmlFor="quick-entry-card" className="sr-only">
        Catat cepat
      </label>
      <input
        id="quick-entry-card"
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={1000}
        placeholder="Catat: kopi 15rb, parkir 3k"
        autoComplete="off"
        enterKeyHint="send"
        className="h-11 min-w-0 flex-1 bg-transparent text-base font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground"
      />
      <button
        type="button"
        onClick={() => openQuickEntry({ origin: "dashboard", voice: true })}
        aria-label="Catat dengan suara"
        title="Catat dengan suara"
        className="focus-ring flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <Mic className="h-5 w-5" />
      </button>
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        aria-label="Foto struk"
        className="hidden"
        onChange={(event) => {
          const receipt = event.target.files?.[0];
          event.target.value = "";
          if (receipt) openQuickEntry({ origin: "dashboard", receipt });
        }}
      />
      <button
        type="button"
        onClick={() => photoInput.current?.click()}
        aria-label="Catat dari foto struk"
        title="Catat dari foto struk"
        className="focus-ring flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground"
      >
        <Camera className="h-5 w-5" />
      </button>
      <button
        type="submit"
        aria-label="Catat"
        className="focus-ring flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-lime text-brand-navy transition-transform active:scale-95"
      >
        <ArrowUp className="h-5 w-5" strokeWidth={2.5} />
      </button>
    </form>
  );
}
