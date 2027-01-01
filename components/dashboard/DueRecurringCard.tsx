"use client";

import { Loader2, Repeat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDueRecurring } from "@/hooks/useDueRecurring";

/** Shown only when recurring items are due, so they are one tap away. */
export function DueRecurringCard() {
  const { count, items, recording, record } = useDueRecurring();
  if (count === 0) return null;
  const names = [...new Set(items.map((item) => item.notes || item.category?.name || "Tanpa nama"))];
  return (
    <section
      aria-label="Transaksi rutin yang menunggu"
      className="mf-card flex items-center gap-3 rounded-2xl border border-border bg-card p-3.5 sm:px-5"
    >
      <span
        aria-hidden
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"
      >
        <Repeat className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">{count} transaksi rutin menunggu dicatat</p>
        <p className="truncate text-muted-foreground">{names.join(", ")}</p>
      </div>
      <Button size="sm" onClick={() => void record()} disabled={recording}>
        {recording ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        Catat
      </Button>
    </section>
  );
}
