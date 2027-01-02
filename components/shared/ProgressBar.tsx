import type { BudgetStatus } from "@/hooks/useBudgetProgress";
import { cn } from "@/lib/utils";

const TONES: Record<BudgetStatus, string> = {
  safe: "bg-[#7fa52f] dark:bg-brand-lime",
  warning: "bg-amber-500",
  over: "bg-destructive",
};

export function ProgressBar({
  ratio,
  status = "safe",
  label,
  className,
}: {
  ratio: number;
  status?: BudgetStatus;
  label: string;
  className?: string;
}) {
  const percent = Math.round(ratio * 100);
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.min(percent, 100)}
      aria-valuetext={`${percent}%`}
      className={cn("h-2 overflow-hidden rounded-full bg-muted", className)}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500", TONES[status])}
        style={{ width: `${Math.min(percent, 100)}%` }}
      />
    </div>
  );
}
