import { create } from "zustand";

export type QuickEntryOrigin = "dashboard" | "fab" | "share" | "push" | "link";

interface QuickEntryState {
  open: boolean;
  initialText: string;
  origin: QuickEntryOrigin;
  /** Bumped on every open so the panel re-reads `initialText`. */
  openCount: number;
  openQuickEntry: (options?: { text?: string; origin?: QuickEntryOrigin }) => void;
  closeQuickEntry: () => void;
}

export const useQuickEntryStore = create<QuickEntryState>()((set) => ({
  open: false,
  initialText: "",
  origin: "link",
  openCount: 0,
  openQuickEntry: (options) =>
    set((state) => ({
      open: true,
      initialText: options?.text ?? "",
      origin: options?.origin ?? "link",
      openCount: state.openCount + 1,
    })),
  closeQuickEntry: () => set({ open: false, initialText: "" }),
}));
