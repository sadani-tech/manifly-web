"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { QuickEntrySheet } from "@/components/quick-entry/QuickEntrySheet";
import { useQuickEntryStore, type QuickEntryOrigin } from "@/store/quickEntryStore";

const ORIGINS: QuickEntryOrigin[] = ["dashboard", "fab", "share", "push", "link"];

/**
 * Mounts the Catat Cepat panel once for the whole app and opens it from a
 * `?catat=1[&text=…][&from=…]` URL (share target, Web Push, shortcuts). The
 * query is removed afterwards so a refresh does not reopen the panel.
 */
export function QuickEntryHost() {
  const pathname = usePathname();
  const openQuickEntry = useQuickEntryStore((state) => state.openQuickEntry);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("catat") !== "1") return;
    const from = url.searchParams.get("from") as QuickEntryOrigin | null;
    openQuickEntry({
      text: url.searchParams.get("text") ?? "",
      origin: from && ORIGINS.includes(from) ? from : "link",
    });
    for (const key of ["catat", "text", "from"]) url.searchParams.delete(key);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, [pathname, openQuickEntry]);

  return <QuickEntrySheet />;
}
