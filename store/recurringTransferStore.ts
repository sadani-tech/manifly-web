import { create } from "zustand";
import {
  recurringTransfersApi,
  type ApiRecurringTransfer,
  type CreateRecurringTransfersInput,
  type UpdateRecurringTransferInput,
} from "@/lib/api";

interface RecurringTransferState {
  transfers: ApiRecurringTransfer[];
  hasLoaded: boolean;
  fetchTransfers: () => Promise<void>;
  addTransfers: (input: CreateRecurringTransfersInput) => Promise<void>;
  updateTransfer: (id: string, patch: UpdateRecurringTransferInput) => Promise<void>;
  deleteTransfer: (id: string) => Promise<void>;
  clearAll: () => void;
}

/** Transfers between own pockets that repeat on a schedule. */
export const useRecurringTransferStore = create<RecurringTransferState>()((set) => ({
  transfers: [],
  hasLoaded: false,

  fetchTransfers: async () => {
    set({ transfers: await recurringTransfersApi.getAll(), hasLoaded: true });
  },
  addTransfers: async (input) => {
    const added = await recurringTransfersApi.create(input);
    set((state) => ({ transfers: [...state.transfers, ...added] }));
  },
  updateTransfer: async (id, patch) => {
    const updated = await recurringTransfersApi.update(id, patch);
    set((state) => ({
      transfers: state.transfers.map((item) => (item.id === id ? updated : item)),
    }));
  },
  deleteTransfer: async (id) => {
    await recurringTransfersApi.delete(id);
    set((state) => ({ transfers: state.transfers.filter((item) => item.id !== id) }));
  },
  clearAll: () => set({ transfers: [], hasLoaded: false }),
}));
