import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** Dashboard section: a title, one way to see more, then the content. */
export function SectionCard({
  title,
  href,
  linkLabel,
  children,
  className,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "mf-card min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5",
        className,
      )}
    >
      <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <h2 className="text-lg font-bold tracking-[-0.015em]">{title}</h2>
        {href ? (
          <Link
            href={href}
            className="focus-ring -mr-2 inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            {linkLabel ?? "Lihat semua"} <ChevronRight className="h-4 w-4" />
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}
