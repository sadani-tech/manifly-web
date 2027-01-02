interface ChartTooltipProps {
  title: string;
  rows: Array<{ label: string; value: string; color?: string }>;
  notes?: string[];
}

/** One tooltip look for every chart: the value leads, its name follows. */
export function ChartTooltip({ title, rows, notes = [] }: ChartTooltipProps) {
  return (
    <div className="max-w-60 rounded-xl border border-border bg-card px-3 py-2.5 text-xs shadow-[0_12px_32px_rgba(0,0,0,.18)]">
      <p className="mb-1.5 text-muted-foreground">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2 leading-relaxed">
          {row.color ? (
            <span
              aria-hidden
              className="h-0.5 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: row.color }}
            />
          ) : null}
          <strong className="text-sm tabular-nums text-foreground">{row.value}</strong>
          <span className="text-muted-foreground">{row.label}</span>
        </p>
      ))}
      {notes.length > 0 ? (
        <p className="mt-1.5 border-t border-border pt-1.5 text-muted-foreground">
          {notes.slice(0, 3).join(", ")}
          {notes.length > 3 ? `, dan ${notes.length - 3} lagi` : ""}
        </p>
      ) : null}
    </div>
  );
}
