"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useUIStore } from "@/store/uiStore";
import type { Theme } from "@/lib/types";
import { v14EnhancementsEnabled } from "@/lib/featureFlags";
import { cn } from "@/lib/utils";

const OPTIONS: ReadonlyArray<{ value: Theme; label: string; icon: LucideIcon }> = [
  { value: "light", label: "Terang", icon: Sun },
  { value: "dark", label: "Gelap", icon: Moon },
  { value: "system", label: "Sistem", icon: Monitor },
];

/** All three choices at once, so nobody has to cycle to find the right one. */
export const ThemePicker: React.FC = () => {
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);

  const change = (next: Theme, event: React.MouseEvent<HTMLButtonElement>) => {
    const apply = () => setTheme(next);
    if (
      !v14EnhancementsEnabled ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("startViewTransition" in document)
    ) {
      apply();
      return;
    }
    document.documentElement.style.setProperty("--theme-x", `${event.clientX}px`);
    document.documentElement.style.setProperty("--theme-y", `${event.clientY}px`);
    (
      document as Document & { startViewTransition: (callback: () => void) => void }
    ).startViewTransition(apply);
  };

  return (
    <div role="group" aria-label="Tema tampilan" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={theme === value}
          onClick={(event) => change(value, event)}
          className={cn(
            "focus-ring flex min-h-10 flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-semibold transition-colors",
            theme === value
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Icon className="h-4 w-4" />
          {label}
        </button>
      ))}
    </div>
  );
};
