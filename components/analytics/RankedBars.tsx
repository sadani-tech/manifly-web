"use client";

export interface RankedItem {
  id: string;
  name: string;
  value: number;
  color?: string;
  onOpen?: () => void;
}

/** Biggest first, each bar measured against the total. Rows open the details. */
export function RankedBars({
  items,
  total,
  money,
}: {
  items: RankedItem[];
  total: number;
  money: (value: number) => string;
}) {
  return (
    <ul className="-mx-2 space-y-0.5">
      {items.map((item) => {
        const share = total > 0 ? (item.value / total) * 100 : 0;
        const content = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium">{item.name}</span>
              <span className="shrink-0 tabular-nums">
                <strong>{money(item.value)}</strong>{" "}
                <span className="inline-block w-9 text-right text-xs text-muted-foreground">
                  {share > 0 && share < 1 ? "<1" : Math.round(share)}%
                </span>
              </span>
            </span>
            <span
              aria-hidden
              className="mt-1.5 block h-2 w-full overflow-hidden rounded-full bg-muted"
            >
              <span
                className="block h-full rounded-full bg-foreground/70"
                style={{
                  width: `${Math.min(100, Math.max(share, 1))}%`,
                  ...(item.color ? { backgroundColor: item.color } : {}),
                }}
              />
            </span>
          </>
        );
        return (
          <li key={item.id}>
            {item.onOpen ? (
              <button
                type="button"
                onClick={item.onOpen}
                aria-label={`Lihat transaksi ${item.name}, ${money(item.value)}`}
                className="focus-ring block w-full rounded-xl px-2 py-2 text-left transition-colors hover:bg-muted/50"
              >
                {content}
              </button>
            ) : (
              <div className="px-2 py-2">{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
