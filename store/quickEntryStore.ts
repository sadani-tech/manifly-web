import { create } from "zustand";

export type QuickEntryOrigin = "dashboard" | "fab" | "share" | "push" | "link";

interface QuickEntryState {
  open: boolean;
  initialText: string;
  origin: QuickEntryOrigin;
  /** Bumped on every open so the panel re-reads `initialText`. */
  openCount: number;
  /** Start listening as soon as the panel opens. */
  startVoice: boolean;
  /** Receipt picked before the panel opened. */
  receipt: File | null;
  /** Receipt handed to the on-device reader at /import. */
  importFile: File | null;
  openQuickEntry: (options?: {
    text?: string;
    origin?: QuickEntryOrigin;
    voice?: boolean;
    receipt?: File;
  }) => void;
  closeQuickEntry: () => void;
  setImportFile: (file: File | null) => void;
}

export const useQuickEntryStore = create<QuickEntryState>()((set) => ({
  open: false,
  initialText: "",
  origin: "link",
  openCount: 0,
  startVoice: false,
  receipt: null,
  importFile: null,
  openQuickEntry: (options) =>
    set((state) => ({
      open: true,
      initialText: options?.text ?? "",
      origin: options?.origin ?? "link",
      startVoice: options?.voice ?? false,
      receipt: options?.receipt ?? null,
      openCount: state.openCount + 1,
    })),
  closeQuickEntry: () =>
    set({ open: false, initialText: "", startVoice: false, receipt: null }),
  setImportFile: (importFile) => set({ importFile }),
}));
