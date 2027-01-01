import { cn } from "@/lib/utils";

/** A labelled figure. With `onClick` it doubles as a filter for the list. */
export function StatTile({
  label,
  value,
  hint,
  active = false,
  onClick,
  tone,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  tone?: "income" | "expense" | "danger";
}) {
  const className = cn(
    "min-w-0 rounded-2xl border bg-card p-3.5 text-left sm:p-4",
    active ? "border-foreground ring-1 ring-foreground" : "border-border",
  );
  const content = (
    <>
      <span className="block text-xs font-semibold text-muted-foreground">{label}</span>
      <span
        className={cn(
          "mt-1 block break-words text-[clamp(1.05rem,4.6vw,1.4rem)] font-black leading-tight tabular-nums",
          tone === "income" && "text-income",
          tone === "danger" && "text-destructive",
        )}
      >
        {value}
      </span>
      {hint ? <span className="mt-1 block text-xs text-muted-foreground">{hint}</span> : null}
    </>
  );
  return onClick ? (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(className, "focus-ring transition-colors hover:bg-muted/40")}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}
