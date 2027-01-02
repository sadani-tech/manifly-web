"use client";

import { Check, Pipette, Sparkles } from "lucide-react";
import { CARD_COLORS, cardColor, cardSurface } from "@/lib/cardColors";
import { cn } from "@/lib/utils";

interface CardColorFieldProps {
  /** A "#rrggbb" color, or null to let the app pick one. */
  value: string | null;
  onChange: (value: string | null) => void;
}

const swatch = "focus-ring flex h-11 w-11 items-center justify-center rounded-xl border";
const outline = "border-black/20 dark:border-white/25";

/** Automatic, one of the Manifly colors, or any color at all. */
export function CardColorField({ value, onChange }: CardColorFieldProps) {
  const chosen = cardColor(value);
  const custom = chosen && !CARD_COLORS.includes(chosen) ? chosen : null;
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Warna kartu</legend>
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          aria-pressed={!chosen}
          onClick={() => onChange(null)}
          className={cn(
            "focus-ring flex h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold",
            chosen ? outline : "border-transparent bg-foreground text-background",
          )}
        >
          <Sparkles className="h-4 w-4" aria-hidden />
          Otomatis
        </button>
        {CARD_COLORS.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-label={item.label}
            title={item.label}
            aria-pressed={chosen === item}
            onClick={() => onChange(item.value)}
            style={{ backgroundColor: item.value, color: item.ink }}
            className={cn(swatch, outline)}
          >
            {chosen === item ? <Check className="h-5 w-5" aria-hidden /> : null}
          </button>
        ))}
        <label
          title="Pilih warna sendiri"
          style={
            custom
              ? cardSurface(custom)
              : {
                  color: "#151515",
                  backgroundImage:
                    "radial-gradient(circle, #fff 36%, transparent 38%), conic-gradient(#f55, #fd4, #5d5, #4cf, #66f, #e5f, #f55)",
                }
          }
          className={cn(
            swatch,
            outline,
            "relative cursor-pointer has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
          )}
        >
          {custom ? (
            <Check className="h-5 w-5" aria-hidden />
          ) : (
            <Pipette className="h-4 w-4" aria-hidden />
          )}
          <input
            type="color"
            aria-label="Pilih warna sendiri"
            value={chosen?.value ?? CARD_COLORS[0].value}
            onChange={(event) => onChange(event.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>
    </fieldset>
  );
}
