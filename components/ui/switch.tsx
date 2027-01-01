"use client";

import { cn } from "@/lib/utils";

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}

/** On/off control without text; give it a name through `label`. */
export function Switch({
  checked,
  onChange,
  disabled,
  className,
  label,
}: SwitchProps & { label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "focus-ring relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors disabled:opacity-50",
        checked ? "border-foreground bg-brand-lime" : "border-border bg-muted",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "h-5 w-5 rounded-full transition-transform",
          checked ? "translate-x-6 bg-brand-navy" : "translate-x-1 bg-muted-foreground/70",
        )}
      />
    </button>
  );
}

/** A setting: what it does on the left, the switch on the right. */
export function SwitchField({
  label,
  hint,
  ...props
}: SwitchProps & { label: string; hint?: string }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <button
        type="button"
        tabIndex={-1}
        disabled={props.disabled}
        onClick={() => props.onChange(!props.checked)}
        className="min-w-0 flex-1 text-left"
      >
        <span className="block text-sm font-semibold">{label}</span>
        {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
      </button>
      <Switch label={label} {...props} />
    </div>
  );
}
