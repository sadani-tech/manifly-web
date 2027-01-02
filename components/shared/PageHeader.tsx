import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: string;
  kicker?: string;
  description?: React.ReactNode;
  /** Buttons for the page's main tasks; always level with the title. */
  actions?: React.ReactNode;
  className?: string;
}

/**
 * One header for every page. Phones get the title and the action on a single
 * line so content starts right away; the kicker and description come back on
 * wider screens.
 */
export function PageHeader({
  title,
  kicker,
  description,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div className={cn("flex items-center justify-between gap-3", className)}>
      <div className="min-w-0">
        {kicker ? (
          <p className="mb-1 hidden items-center gap-1.5 text-xs font-bold uppercase tracking-[0.15em] text-kicker sm:flex">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> {kicker}
          </p>
        ) : null}
        <h2 className="text-2xl font-bold leading-tight tracking-[-0.025em] sm:text-3xl">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
