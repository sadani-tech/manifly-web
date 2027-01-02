import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Theme, CurrencyCode } from "@/lib/types";
import { STORAGE_KEYS, DEFAULT_CURRENCY } from "@/lib/constants";

type CardView = "stack" | "full";

interface UIState {
  theme: Theme;
  currency: CurrencyCode;
  sidebarCollapsed: boolean;
  /** Show dots instead of money, for when someone is looking along. */
  hideAmounts: boolean;
  pocketView: CardView;
  billView: "stack" | "calendar";
  setTheme: (theme: Theme) => void;
  setCurrency: (currency: CurrencyCode) => void;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleHideAmounts: () => void;
  setPocketView: (view: CardView) => void;
  setBillView: (view: "stack" | "calendar") => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      theme: "system",
      currency: DEFAULT_CURRENCY,
      sidebarCollapsed: false,
      hideAmounts: false,
      pocketView: "stack",
      billView: "stack",
      setTheme: (theme) => set({ theme }),
      setCurrency: (currency) => set({ currency }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setPocketView: (pocketView) => set({ pocketView }),
      setBillView: (billView) => set({ billView }),
      toggleHideAmounts: () => set((s) => ({ hideAmounts: !s.hideAmounts })),
    }),
    {
      name: STORAGE_KEYS.ui,
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
