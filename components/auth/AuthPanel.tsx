import { BrandMark } from "@/components/shared/Logo";

/** Title, form and one way out; the same frame for every sign-in page. */
export function AuthPanel({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="w-full min-w-0 max-w-sm">
      <div className="mb-7 flex flex-col items-center gap-2 text-center lg:items-start lg:text-left">
        <BrandMark size={52} decorative className="lg:hidden" />
        <h1 className="text-2xl font-bold tracking-[-0.025em] sm:text-3xl">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
      {footer ? (
        <p className="mt-6 text-center text-sm text-muted-foreground">{footer}</p>
      ) : null}
    </div>
  );
}

export const authLinkClass = "focus-ring rounded font-semibold text-foreground hover:underline";

export function AuthError({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
    >
      {children}
    </p>
  );
}

/** Where to go after signing in; only paths on this site are followed. */
export function returnPath(): string {
  const path = new URLSearchParams(window.location.search).get("returnTo");
  return path?.startsWith("/") && !path.startsWith("//") ? path : "/dashboard";
}
