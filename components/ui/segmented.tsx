"use client";

import { cn } from "@/lib/utils";

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<{
    value: T;
    label: string;
    hint?: string;
    /** Selected look; the default is the dark brand color. */
    tone?: "dark" | "lime";
  }>;
}

/** Two or three exclusive choices, all visible at once. */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl bg-muted p-1"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "focus-ring flex min-h-10 flex-col items-center justify-center rounded-lg px-2 py-1 text-sm font-bold leading-tight transition-colors",
              active
                ? option.tone === "lime"
                  ? "bg-brand-lime text-brand-navy shadow-sm"
                  : "bg-brand-navy text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
            {option.hint ? (
              <span className="text-[11px] font-normal opacity-75">{option.hint}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export const TYPE_OPTIONS = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan", tone: "lime" },
] as const;
