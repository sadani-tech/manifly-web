import { create } from "zustand";

interface Toast {
  id: number;
  message: string;
  error?: boolean;
  action?: { label: string; onClick: () => void };
}

interface ToastState {
  toast: Toast | null;
  show: (toast: Omit<Toast, "id">) => void;
  dismiss: () => void;
}

/** One short confirmation at a time; a new one replaces the last. */
export const useToastStore = create<ToastState>()((set) => ({
  toast: null,
  show: (toast) => set({ toast: { ...toast, id: Date.now() } }),
  dismiss: () => set({ toast: null }),
}));

export const showToast = (
  message: string,
  options?: Pick<Toast, "error" | "action">,
) => useToastStore.getState().show({ message, ...options });
