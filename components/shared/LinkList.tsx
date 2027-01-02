import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { NAV_ICONS } from "@/components/layout/navIcons";

export interface LinkListItem {
  href: string;
  label: string;
  icon: string;
  description: string;
  /** Current state, such as "Terhubung" or "Skor 72". */
  status?: React.ReactNode;
}

/** Destinations as rows: what it is, what it does, where it stands now. */
export function LinkList({ label, items }: { label: string; items: LinkListItem[] }) {
  return (
    <ul
      aria-label={label}
      className="mf-card divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card"
    >
      {items.map(({ href, label: name, icon, description, status }) => {
        const Icon = NAV_ICONS[icon];
        return (
          <li key={href}>
            <Link
              href={href}
              className="focus-ring flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
            >
              <span
                aria-hidden
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"
              >
                <Icon className="h-[1.1rem] w-[1.1rem]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{name}</span>
                <span className="block text-sm text-muted-foreground">{description}</span>
              </span>
              {status ? (
                <span className="max-w-[45%] shrink-0 text-right text-sm font-bold tabular-nums">
                  {status}
                </span>
              ) : null}
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
