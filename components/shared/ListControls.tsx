"use client";

import { useEffect, useRef } from "react";
import { ArrowUpDown, Search, X } from "lucide-react";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";

/**
 * Search, filter chips and sorting shared by every list page, so the controls
 * look the same and sit in the same place everywhere.
 */

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  className,
}: SearchFieldProps) {
  const ref = useRef<HTMLInputElement>(null);

  // "/" jumps to the search box, as on most list-heavy sites.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable=true], [role=dialog]"))
        return;
      event.preventDefault();
      ref.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={cn("relative min-w-0 flex-1", className)}>
      <Search
        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <input
        ref={ref}
        type="search"
        inputMode="search"
        enterKeyHint="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value) {
            event.stopPropagation();
            onChange("");
          }
          if (event.key === "Enter") event.currentTarget.blur();
        }}
        className="h-11 w-full rounded-xl border border-input bg-card/80 pl-10 pr-10 text-base shadow-sm transition-[border-color,box-shadow,background-color] placeholder:text-muted-foreground focus-visible:border-primary/60 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10 sm:h-10 sm:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label="Hapus pencarian"
          onClick={() => {
            onChange("");
            ref.current?.focus();
          }}
          className="focus-ring absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

interface SortSelectProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<{ value: T; label: string }>;
  /** Keep the small button on wide screens too, for narrow columns. */
  iconOnly?: boolean;
}

/** Icon-only on phones, icon plus the current order from `sm` up. */
export function SortSelect<T extends string>({
  value,
  onChange,
  options,
  iconOnly = false,
}: SortSelectProps<T>) {
  const current = options.find((option) => option.value === value)?.label;
  return (
    <Select
      aria-label={`Urutkan: ${current ?? ""}`}
      title={`Urutkan: ${current ?? ""}`}
      value={value}
      onValueChange={(next) => onChange(next as T)}
      options={options}
      menuMinWidth={210}
      className="shrink-0"
      buttonClassName={cn(
        "w-11 justify-center px-0 [&>svg]:hidden",
        !iconOnly && "sm:w-auto sm:px-3.5 sm:[&>svg]:block",
      )}
      triggerContent={
        <span className="flex items-center justify-center gap-2">
          <ArrowUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          {iconOnly ? null : (
            <span className="hidden whitespace-nowrap font-medium sm:inline">{current}</span>
          )}
        </span>
      }
    />
  );
}

export function Chip({
  active,
  onClick,
  children,
  count,
  className,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  count?: number;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "focus-ring inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold transition-colors",
        active
          ? "border-brand-navy bg-brand-navy text-white dark:border-brand-lime dark:bg-brand-lime dark:text-brand-navy"
          : "border-border bg-card/70 text-muted-foreground hover:bg-accent hover:text-foreground",
        className,
      )}
    >
      {children}
      {count !== undefined ? (
        <span
          className={cn(
            "text-xs tabular-nums",
            active ? "opacity-70" : "text-muted-foreground/80",
          )}
        >
          {count}
        </span>
      ) : null}
    </button>
  );
}

/** Chips scroll sideways on phones instead of pushing the list down. */
export function ChipRow({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0",
        className,
      )}
    >
      {children}
    </div>
  );
}
