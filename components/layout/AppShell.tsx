"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { MobileNav } from "@/components/layout/MobileNav";
import { QuickEntryHost } from "@/components/quick-entry/QuickEntryHost";
import { Header } from "@/components/layout/Header";
import { ThemeProvider } from "@/components/layout/ThemeProvider";
import { ServiceWorkerRegistrar } from "@/components/layout/ServiceWorkerRegistrar";
import { InstallPrompt } from "@/components/layout/InstallPrompt";
import { NotificationScheduler } from "@/components/layout/NotificationScheduler";
import { DataBootstrap } from "@/components/layout/DataBootstrap";
import { OnboardingTour } from "@/components/onboarding/OnboardingTour";
import { Toaster } from "@/components/shared/Toaster";
import { NotFoundView } from "@/components/shared/NotFoundView";
import { PageLoading } from "@/components/shared/PageLoading";
import { authApi } from "@/lib/api";
import { ALL_NAV_ITEMS, FINANCIAL_ITEMS } from "@/lib/constants";
import { useAuthStore } from "@/store/authStore";
import { useTransactionStore } from "@/store/transactionStore";
import { useCategoryStore } from "@/store/categoryStore";
import { useUIStore } from "@/store/uiStore";
import { useAccountStore } from "@/store/accountStore";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { NavigationChangeNotice } from "@/components/layout/NavigationChangeNotice";

// Routes that render without the authenticated app chrome or the auth gate.
const PUBLIC_EXACT_ROUTES = [
  "/",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/pricing",
  "/contact",
  "/data-deletion",
  "/offline",
];
const PUBLIC_ROUTE_PREFIXES = ["/legal/", "/checkout/"];
const PROTECTED_EXACT_ROUTES: string[] = [
  ...ALL_NAV_ITEMS.map((item) => item.href),
  "/accounts",
  "/accounts/invitations",
  "/settings/accounts",
];
const PROTECTED_ROUTE_PREFIXES = ["/help/"];

/** Pages reached through Keuangan or Pengaturan link back to it. */
function parentOf(pathname: string) {
  const financial = FINANCIAL_ITEMS.find((item) => pathname === item.href);
  if (financial) return { href: "/financial", label: "Keuangan", current: financial.label };
  if (!pathname.startsWith("/settings/")) return null;
  const setting = ALL_NAV_ITEMS.find((item) => item.href === pathname);
  return setting ? { href: "/settings", label: "Pengaturan", current: setting.label } : null;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const { token } = useAuthStore();
  const fetchTransactions = useTransactionStore((s) => s.fetchTransactions);
  const fetchCategories = useCategoryStore((s) => s.fetchCategories);
  const fetchAccounts = useAccountStore((s) => s.fetchAccounts);
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed);
  const parentPage = parentOf(pathname);

  const isPublicRoute =
    PUBLIC_EXACT_ROUTES.includes(pathname) ||
    PUBLIC_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isUnknownRoute =
    !isPublicRoute &&
    !PROTECTED_EXACT_ROUTES.includes(pathname) &&
    !PROTECTED_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  // The token lives in a zustand `persist` store backed by localStorage. On a
  // cold start (especially the installed PWA) that store rehydrates *after* the
  // first render, so `token` is momentarily null. We must NOT make any auth
  // decision until hydration finishes, or a logged-in user gets bounced to
  // /login on every app launch. Start false on both server and the client's
  // first render (so they match — no hydration-mismatch warning), then resolve
  // on mount: hasHydrated() covers a synchronous localStorage rehydrate,
  // onFinishHydration covers a slower async one.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) setHydrated(true);
    return useAuthStore.persist.onFinishHydration(() => setHydrated(true));
  }, []);

  // Optimistic session: once hydrated, a stored token is enough to render the
  // app immediately — no blocking round-trip. This keeps the user logged in
  // across app restarts and works even when the API is slow or offline on
  // reopen. The token is still validated in the background below; a genuine
  // 401 there evicts it (lib/api) and bounces to /login.
  const authed = hydrated && !!token;

  // Kick off validation + data load once per token (a ref, not state, so it
  // never re-triggers a render or the effect).
  const bootstrappedToken = useRef<string | null>(null);

  useEffect(() => {
    if (isPublicRoute || isUnknownRoute || !hydrated) return;

    if (!token) {
      router.replace("/login");
      return;
    }

    if (bootstrappedToken.current === token) return;
    bootstrappedToken.current = token;

    // Validate the token in the background. A 401 evicts + redirects (lib/api).
    // A network error (offline PWA) is intentionally ignored so the user stays
    // in with cached data.
    authApi.me().catch(() => {});
    fetchCategories();
    fetchAccounts();
    fetchTransactions();
  }, [
    token,
    hydrated,
    pathname,
    isPublicRoute,
    isUnknownRoute,
    fetchCategories,
    fetchAccounts,
    fetchTransactions,
    router,
  ]);

  // Login/register render on their own layout, without the sidebar/header shell.
  if (isPublicRoute) {
    return <ThemeProvider>{children}</ThemeProvider>;
  }

  // Until hydration settles (and a token is confirmed present) render an empty
  // themed shell — never the login page — so we don't flash login for a user
  // who is actually signed in.
  if (isUnknownRoute) {
    return (
      <ThemeProvider>
        <NotFoundView />
      </ThemeProvider>
    );
  }

  if (!authed) {
    return (
      <ThemeProvider>
        <PageLoading fullScreen label="Menyiapkan ruang Manifly..." />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <ServiceWorkerRegistrar />
      <div className="app-canvas min-h-screen bg-background">
        <Sidebar />
        <div
          className={
            sidebarCollapsed
              ? "transition-[padding] duration-300 md:pl-[4.5rem]"
              : "transition-[padding] duration-300 md:pl-[17rem]"
          }
        >
          <Header />
          <main className="mx-auto w-full max-w-[1440px] px-4 py-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-7 md:px-8 md:pb-12 xl:px-10">
            {parentPage ? (
              <nav aria-label="Lokasi halaman" className="mb-3 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Link href={parentPage.href} className="focus-ring rounded-md font-bold hover:text-foreground">
                  {parentPage.label}
                </Link>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                <span aria-current="page">{parentPage.current}</span>
              </nav>
            ) : null}
            <NavigationChangeNotice />
            <div key={pathname} className="page-enter">
              {children}
            </div>
          </main>
        </div>
        <MobileNav />
        <QuickEntryHost />
        <InstallPrompt />
        <NotificationScheduler />
        <DataBootstrap />
        <OnboardingTour />
        <Toaster />
      </div>
    </ThemeProvider>
  );
};
