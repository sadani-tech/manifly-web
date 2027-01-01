import { cn } from "@/lib/utils";

export type ButtonVariant = "default" | "outline" | "ghost" | "destructive" | "secondary";
export type ButtonSize = "sm" | "md" | "lg" | "icon";

const variantClasses: Record<ButtonVariant, string> = {
  default:
    "neo-sticker bg-brand-lime text-brand-navy shadow-[4px_4px_0_color-mix(in_srgb,var(--brand-navy)_16%,transparent)] hover:-translate-y-1 hover:-rotate-1 hover:bg-brand-lime/90 hover:shadow-[6px_7px_0_color-mix(in_srgb,var(--brand-navy)_18%,transparent)] focus-visible:ring-ring active:translate-x-0.5 active:translate-y-0.5 active:rotate-0 active:scale-[0.97] active:shadow-[1px_1px_0_color-mix(in_srgb,var(--brand-navy)_18%,transparent)]",
  secondary:
    "border border-border/70 bg-muted/80 text-foreground hover:-translate-y-0.5 hover:bg-muted focus-visible:ring-ring active:translate-y-0 active:scale-[0.98]",
  outline:
    "border border-border bg-card/65 text-foreground shadow-sm hover:-translate-y-0.5 hover:border-primary/25 hover:bg-accent focus-visible:ring-ring active:translate-y-0 active:scale-[0.98]",
  ghost:
    "bg-transparent text-foreground hover:bg-accent focus-visible:ring-ring active:scale-[0.97]",
  destructive:
    "bg-destructive text-destructive-foreground hover:bg-destructive/90 focus-visible:ring-ring",
};

// Mobile-first heights hit the ~44px touch guideline; `sm:` trims them back to
// the tighter desktop sizes where a cursor is precise.
const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-xs gap-1.5 sm:h-8",
  md: "h-11 px-4 text-sm gap-2 sm:h-10",
  lg: "h-11 px-6 text-base gap-2",
  icon: "h-10 w-10 p-0 sm:h-9 sm:w-9",
};

/** Button look for links: `<a className={buttonVariants({ size: "lg" })}>`. */
export const buttonVariants = ({
  variant = "default",
  size = "md",
}: { variant?: ButtonVariant; size?: ButtonSize } = {}) =>
  cn(
    "wiggle-on-hover inline-flex items-center justify-center whitespace-nowrap rounded-[1rem] font-bold",
    "transition-[transform,background-color,border-color,box-shadow,color] duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-50",
    variantClasses[variant],
    sizeClasses[size],
  );
