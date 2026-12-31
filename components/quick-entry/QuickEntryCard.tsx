"use client";

import { useState } from "react";
import { Camera, Mic, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAccountStore } from "@/store/accountStore";
import { useQuickEntryStore } from "@/store/quickEntryStore";

/**
 * Dashboard entry point for Catat Cepat (PRD v2.1a QE-01): type right here
 * and press Enter, or open the panel for voice and receipt photos.
 */
export function QuickEntryCard() {
  const [text, setText] = useState("");
  const openQuickEntry = useQuickEntryStore((state) => state.openQuickEntry);
  const accounts = useAccountStore((state) => state.accounts);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);
  const active = accounts.find((account) => account.id === activeAccountId);
  const writable = accounts.some(
    (account) => !account.archivedAt && !account.readOnly && account.role !== "viewer",
  );

  if (!writable) return null;

  const submit = () => {
    openQuickEntry({ text: text.trim(), origin: "dashboard" });
    setText("");
  };

  return (
    <Card className="neo-cutout overflow-hidden border-brand-navy/15">
      <CardContent className="p-4 sm:p-5">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <label htmlFor="quick-entry-card" className="flex shrink-0 items-center gap-2 text-sm font-black">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-lime text-brand-navy">
              <Zap className="h-4 w-4" />
            </span>
            Catat cepat
          </label>
          <input
            id="quick-entry-card"
            value={text}
            onChange={(event) => setText(event.target.value)}
            maxLength={1000}
            placeholder={`kopi 15rb, parkir 3k${active ? ` · ke ${active.name}` : ""}`}
            autoComplete="off"
            enterKeyHint="send"
            className="focus-ring h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-base placeholder:text-muted-foreground sm:h-10 sm:text-sm"
          />
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Catat dengan suara atau foto struk"
              title="Suara atau foto struk"
              onClick={() => openQuickEntry({ origin: "dashboard" })}
            >
              <span className="flex items-center -space-x-1">
                <Mic className="h-4 w-4" />
                <Camera className="h-4 w-4" />
              </span>
            </Button>
            <Button type="submit" className="flex-1 sm:flex-none">
              Catat
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
