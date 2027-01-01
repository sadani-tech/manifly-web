"use client";

import * as React from "react";
import { cn, formatCurrencyInput } from "@/lib/utils";

/**
 * Turn what is in the field into a display string and a plain number string.
 * "." only ever groups thousands and "," marks decimals, so deleting a digit
 * from "15.000" gives "1.500" rather than being read as 15,00.
 */
export function readCurrencyField(field: string): { display: string; raw: string } {
  const [whole, ...rest] = field.replace(/[^\d,]/g, "").split(",");
  const digits = whole.replace(/^0+(?=\d)/, "");
  const decimals = rest.join("").slice(0, 2);
  if (!digits && !rest.length) return { display: "", raw: "" };
  return {
    display:
      formatCurrencyInput(digits || "0") + (rest.length ? `,${decimals}` : ""),
    raw: `${digits || "0"}${decimals ? `.${decimals}` : ""}`,
  };
}

/**
 * A controlled input that groups thousands while typing. It shows the
 * formatted value and hands the parent a plain number string ("" when empty).
 */
export function CurrencyInput({
  id,
  value,
  onChange,
  placeholder = "0",
  className,
  ...rest
}: {
  id?: string;
  /** Raw numeric string (e.g. "100000") */
  value: string | number;
  /** Receives the numeric string without formatting */
  onChange: (raw: string) => void;
  placeholder?: string;
  className?: string;
} & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange"
>) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const caretFromEnd = React.useRef<number | null>(null);
  const [display, setDisplay] = React.useState(() => formatCurrencyInput(value));

  // Follow the parent (reset, prefilled draft) without undoing "12,5" → "12,50".
  React.useEffect(() => {
    setDisplay((current) =>
      current && Number(readCurrencyField(current).raw) === Number(value || NaN)
        ? current
        : formatCurrencyInput(value),
    );
  }, [value]);

  // Keep the caret next to the same digit when separators move.
  React.useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input || caretFromEnd.current === null) return;
    const position = Math.max(0, input.value.length - caretFromEnd.current);
    input.setSelectionRange(position, position);
    caretFromEnd.current = null;
  });

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    // Some decimal keypads only offer ".": a new one at the end means decimals.
    const field =
      input.value.endsWith(".") && input.value.length > display.length
        ? `${input.value.slice(0, -1)},`
        : input.value;
    caretFromEnd.current =
      input.value.length - (input.selectionStart ?? input.value.length);
    const next = readCurrencyField(field);
    setDisplay(next.display);
    onChange(next.raw);
  };

  return (
    <input
      ref={inputRef}
      id={id}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={display}
      placeholder={placeholder}
      onChange={handleChange}
      className={cn(
        "flex h-11 w-full rounded-xl border border-input bg-card/80 px-3.5 py-2 text-base tabular-nums shadow-sm transition-[border-color,box-shadow,background-color] sm:h-10 sm:text-sm",
        "placeholder:text-muted-foreground",
        "focus-visible:border-primary/60 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10",
        className,
      )}
      {...rest}
    />
  );
}
