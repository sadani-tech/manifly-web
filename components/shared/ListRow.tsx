import { cn } from "@/lib/utils";

/** Card that holds `ListRow`s. */
export function ListCard({
  children,
  className,
  label,
}: {
  children: React.ReactNode;
  className?: string;
  label?: string;
}) {
  return (
    // No overflow clipping: row menus open past the edge of the card.
    <ul
      aria-label={label}
      className={cn(
        "mf-card divide-y divide-border/70 rounded-2xl border border-border bg-card",
        className,
      )}
    >
      {children}
    </ul>
  );
}

interface ListRowProps {
  icon?: React.ReactNode;
  title: React.ReactNode;
  details?: React.ReactNode;
  /** Right-aligned figure. */
  value?: React.ReactNode;
  /** Buttons after the figure. */
  actions?: React.ReactNode;
  /** Opens the row's main action when the text area is tapped. */
  onOpen?: () => void;
  openLabel?: string;
  muted?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/** One line in any list: icon, name and details, figure, then actions. */
export function ListRow({
  icon,
  title,
  details,
  value,
  actions,
  onOpen,
  openLabel,
  muted,
  className,
  children,
}: ListRowProps) {
  const body = (
    <>
      {icon}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold leading-snug">{title}</span>
        {details ? (
          <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
            {details}
          </span>
        ) : null}
      </span>
      {value ? (
        <span className="shrink-0 whitespace-nowrap text-right text-sm font-bold tabular-nums">
          {value}
        </span>
      ) : null}
    </>
  );
  const bodyClass = cn(
    "flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left",
    muted && "opacity-55",
  );
  return (
    <li className={cn("px-2 py-1 sm:px-3", className)}>
      <div className="flex items-center gap-1">
        {onOpen ? (
          <button
            type="button"
            onClick={onOpen}
            aria-label={openLabel}
            className={cn(bodyClass, "focus-ring transition-colors hover:bg-muted/50")}
          >
            {body}
          </button>
        ) : (
          <div className={bodyClass}>{body}</div>
        )}
        {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
      </div>
      {children}
    </li>
  );
}
