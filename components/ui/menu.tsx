"use client";

import * as React from "react";
import { MoreHorizontal } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface MenuItem {
  label: string;
  icon?: React.ReactNode;
  onSelect: () => void;
  disabled?: boolean;
  destructive?: boolean;
}

interface MenuProps {
  label: string;
  items: MenuItem[];
  /** Defaults to a "more" icon button. */
  trigger?: React.ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  disabled?: boolean;
  className?: string;
}

const ROW = 40;
const BOTTOM_BAR = 88;

/** Small action menu for secondary tasks, so rows keep one clear action. */
export function Menu({
  label,
  items,
  trigger,
  variant = "ghost",
  size = "icon",
  disabled,
  className,
}: MenuProps) {
  const [open, setOpen] = React.useState(false);
  const [above, setAbove] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const entries = () =>
      Array.from(
        rootRef.current?.querySelectorAll<HTMLButtonElement>(
          '[role="menuitem"]:not(:disabled)',
        ) ?? [],
      );
    entries()[0]?.focus();
    const onClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (event.key === "Tab") return setOpen(false);
      const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (!step) return;
      event.preventDefault();
      const list = entries();
      const index = list.indexOf(document.activeElement as HTMLButtonElement);
      list[(index + step + list.length) % list.length]?.focus();
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn("relative shrink-0", open && "z-20", className)}>
      <Button
        ref={triggerRef}
        variant={variant}
        size={size}
        disabled={disabled}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          // Keep clear of the bottom bar on phones.
          const bar = window.innerWidth < 768 ? BOTTOM_BAR : 0;
          const bottom = triggerRef.current?.getBoundingClientRect().bottom ?? 0;
          const height = items.length * ROW + 20;
          setAbove(bottom + height > window.innerHeight - bar && bottom > height + 120);
          setOpen((current) => !current);
        }}
      >
        {trigger ?? <MoreHorizontal className="h-4 w-4" />}
      </Button>
      {open ? (
        <div
          role="menu"
          aria-label={label}
          className={cn(
            "absolute right-0 min-w-44 rounded-xl border border-border bg-card p-1.5 text-foreground shadow-[0_18px_50px_rgba(0,0,0,.22)]",
            above ? "bottom-[calc(100%+0.4rem)]" : "top-[calc(100%+0.4rem)]",
          )}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={cn(
                "flex min-h-10 w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium outline-none transition-colors hover:bg-accent focus-visible:bg-accent disabled:opacity-45",
                item.destructive && "text-destructive hover:bg-destructive/10 focus-visible:bg-destructive/10",
              )}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
