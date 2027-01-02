import { useAccountStore } from "@/store/accountStore";
import { useBudgetStore } from "@/store/budgetStore";
import { useCategoryStore } from "@/store/categoryStore";
import { useRecurringStore } from "@/store/recurringStore";
import { useRecurringTransferStore } from "@/store/recurringTransferStore";
import { useTransactionStore } from "@/store/transactionStore";

/** Drop everything that belongs to the signed-in person. Call before logout. */
export function clearSessionData() {
  useTransactionStore.getState().clearAll();
  useCategoryStore.getState().clearAll();
  useAccountStore.getState().clearAll();
  useBudgetStore.getState().clearAll();
  useRecurringStore.getState().clearAll();
  useRecurringTransferStore.getState().clearAll();
}
