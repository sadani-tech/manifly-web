"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, CircleHelp, Eye, EyeOff, LogOut, MessageCircle, MessageCircleMore, Settings, UserCircle } from "lucide-react";
import { ThemePicker } from "@/components/layout/ThemeToggle";
import { isActivePath } from "@/components/layout/navIcons";
import { BrandMark } from "@/components/shared/Logo";
import { ActivePocketSwitcher } from "@/components/layout/ActivePocketSwitcher";
import { ALL_NAV_ITEMS } from "@/lib/constants";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { clearSessionData } from "@/store/clearSessionData";
import { apiAssetUrl, whatsappV2Api, type WhatsappStatus } from "@/lib/api";
import { ContextualHelpDrawer } from "@/components/help/ContextualHelpDrawer";
import { v2Flags } from "@/lib/featureFlags";

/** Name of the current page; the most specific route wins. */
function titleForPath(pathname: string): string {
  return (
    ALL_NAV_ITEMS.filter((item) => isActivePath(pathname, item.href)).sort(
      (a, b) => b.href.length - a.href.length,
    )[0]?.label ?? "Manifly"
  );
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

export const Header: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const title = titleForPath(pathname);
  const { user, logout } = useAuthStore();
  const hideAmounts = useUIStore((state) => state.hideAmounts);
  const toggleHideAmounts = useUIStore((state) => state.toggleHideAmounts);
  const [profileOpen, setProfileOpen] = useState(false);
  const [whatsapp, setWhatsapp] = useState<WhatsappStatus | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => { whatsappV2Api.status().then(setWhatsapp).catch(() => setWhatsapp(null)); }, [pathname]);

  useEffect(() => {
    if (!profileOpen) return;
    // Closing on click lets the active pointer finish before the menu is
    // unmounted, avoiding Chromium's releasePointerCapture race.
    const closeOnClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        !profileButtonRef.current?.contains(target) &&
        !profileMenuRef.current?.contains(target)
      ) {
        setProfileOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileOpen(false);
        profileButtonRef.current?.focus();
      }
    };
    document.addEventListener("click", closeOnClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("click", closeOnClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [profileOpen]);

  const handleLogout = () => {
    setProfileOpen(false);
    clearSessionData();
    logout();
    router.replace("/login");
  };

  return (
    <>
    <header className="glass-surface sticky top-0 z-20 flex h-[calc(4rem+env(safe-area-inset-top))] items-center justify-between gap-2 border-b border-border/70 px-4 pt-[env(safe-area-inset-top)] sm:gap-4 sm:px-6 md:h-[4.75rem] md:px-8 md:pt-0 xl:px-10">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <Link href="/dashboard" aria-label="Beranda Manifly" className="focus-ring shrink-0 rounded-xl md:hidden">
          <BrandMark size={34} decorative />
        </Link>
        <ActivePocketSwitcher />
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {v2Flags.whatsappBanner && whatsapp && whatsapp.state !== "channel_unavailable" && <Link href="/settings/whatsapp" aria-label={whatsapp.state === "connected" ? "WhatsApp terhubung" : "WhatsApp belum terhubung"} title={whatsapp.state === "connected" ? "WhatsApp terhubung" : "Hubungkan WhatsApp"} className="focus-ring relative hidden h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground sm:flex"><MessageCircle className="h-5 w-5" /><span className={`absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-card ${whatsapp.state === "connected" ? "bg-emerald-500" : "bg-amber-500"}`} /></Link>}
        <button type="button" onClick={toggleHideAmounts} aria-pressed={hideAmounts} aria-label="Sembunyikan nominal" title={hideAmounts ? "Tampilkan nominal" : "Sembunyikan nominal"} className="focus-ring flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground">{hideAmounts ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
        {v2Flags.help && <button type="button" onClick={() => setHelpOpen(true)} aria-label={`Buka panduan untuk ${title}`} title="Panduan halaman ini" className="focus-ring flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground"><CircleHelp className="h-5 w-5" /></button>}
        {user && (
          <div className="relative ml-1">
            <button
              ref={profileButtonRef}
              type="button"
              aria-label={`Menu profil ${user.name}`}
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((current) => !current)}
              className="focus-ring group flex items-center gap-2 rounded-xl p-0.5 pr-1 transition-colors hover:bg-muted"
            >
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={apiAssetUrl(user.avatarUrl) ?? ""} alt="" className="h-9 w-9 shrink-0 rounded-xl object-cover" />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-lime text-xs font-black text-brand-navy">
                  {getInitials(user.name)}
                </div>
              )}
              <span className="hidden sm:block text-sm font-medium max-w-[120px] truncate">
                {user.name}
              </span>
              <ChevronDown
                className={`hidden h-3.5 w-3.5 text-muted-foreground transition-transform sm:block ${profileOpen ? "rotate-180" : ""}`}
              />
            </button>

            {profileOpen && (
              <div
                ref={profileMenuRef}
                role="menu"
                aria-label="Menu profil"
                className="glass-surface absolute right-0 top-[calc(100%+0.6rem)] z-[100] w-60 rounded-2xl border bg-card p-1.5 shadow-[0_18px_50px_rgba(0,0,0,.2)]"
              >
                <div className="border-b px-3 py-2.5">
                  <p className="truncate text-sm font-bold">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </p>
                </div>
                <Link
                  role="menuitem"
                  href="/settings/profile"
                  onClick={() => setProfileOpen(false)}
                  className="focus-ring mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm hover:bg-muted"
                >
                  <UserCircle className="h-4 w-4" /> Profil
                </Link>
                <Link
                  role="menuitem"
                  href="/settings"
                  onClick={() => setProfileOpen(false)}
                  className="focus-ring flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm hover:bg-muted"
                >
                  <Settings className="h-4 w-4" /> Pengaturan
                </Link>
                {v2Flags.feedback && <Link role="menuitem" href="/feedback" onClick={() => setProfileOpen(false)} className="focus-ring flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm hover:bg-muted"><MessageCircleMore className="h-4 w-4" /> Kritik & saran</Link>}
                <div className="my-1.5 border-y border-border/70 px-1 py-2">
                  <ThemePicker />
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  className="focus-ring flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-destructive hover:bg-destructive/10"
                >
                  <LogOut className="h-4 w-4" /> Keluar
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
    {v2Flags.help && <ContextualHelpDrawer open={helpOpen} onClose={() => setHelpOpen(false)} pathname={pathname} title={title} />}
    </>
  );
};
