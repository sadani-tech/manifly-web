"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { recurringApi, recurringTransfersApi, transactionsApi } from "@/lib/api";
import { missedRuns, nextRun, runId } from "@/lib/recurring";
import { todayISO } from "@/lib/utils";
import { useAccountStore } from "@/store/accountStore";
import { useRecurringStore } from "@/store/recurringStore";
import { useRecurringTransferStore } from "@/store/recurringTransferStore";
import { showToast } from "@/store/toastStore";
import { useTransactionStore } from "@/store/transactionStore";

/** One tab at a time; the others find nothing left to record. */
const alone = (task: () => Promise<void>) =>
  "locks" in navigator
    ? navigator.locks.request("manifly-recurring", { ifAvailable: true }, async (lock) => {
        if (lock) await task();
      })
    : task();

/** Recurring items whose day has come, and the action that records them. */
export function useDueRecurring() {
  const { recurrings, hasLoaded, fetchRecurrings } = useRecurringStore();
  const fetchTransactions = useTransactionStore((state) => state.fetchTransactions);
  const { transfers, hasLoaded: transfersLoaded, fetchTransfers } = useRecurringTransferStore();
  const accounts = useAccountStore((state) => state.accounts);
  const refreshAccounts = useAccountStore((state) => state.fetchAccounts);
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    if (!hasLoaded) fetchRecurrings().catch(() => undefined);
  }, [hasLoaded, fetchRecurrings]);

  useEffect(() => {
    if (!transfersLoaded) fetchTransfers().catch(() => undefined);
  }, [transfersLoaded, fetchTransfers]);

  const dueTransfers = useMemo(() => {
    const today = todayISO();
    return transfers
      .map((item) => ({ item, runs: missedRuns(item, today) }))
      .filter(({ runs }) => runs.length > 0);
  }, [transfers]);

  const due = useMemo(() => {
    const today = todayISO();
    return recurrings
      .filter((item) => item.categoryId)
      .map((item) => ({ item, runs: missedRuns(item, today) }))
      .filter(({ runs }) => runs.length > 0);
  }, [recurrings]);

  const record = useCallback(async () => {
    // Without a connection the schedule could not be moved on afterwards.
    if (!navigator.onLine) return;
    setRecording(true);
    let recorded = 0;
    let failed = 0;
    try {
      await alone(async () => {
        const today = todayISO();
        for (const item of await recurringApi.getAll()) {
          if (!item.categoryId) continue;
          let next: string | null = null;
          try {
            for (const run of missedRuns(item, today)) {
              await transactionsApi.create({
                amount: Number(item.amount),
                type: item.type,
                categoryId: item.categoryId,
                date: run,
                notes: item.notes ?? "",
                accountId: item.accountId,
                clientMutationId: await runId(item.id, run),
              });
              recorded += 1;
              next = nextRun(run, item);
            }
          } catch {
            failed += 1;
          }
          if (!next) continue;
          const ended = !!item.endDate && next > item.endDate.slice(0, 10);
          await recurringApi
            .update(item.id, { nextRunDate: next, ...(ended ? { isActive: false } : {}) })
            .catch(() => undefined);
        }
        // After the income above, so the salary is in before it is shared out.
        const moved = await recurringTransfersApi.run();
        recorded += moved.recorded;
        failed += moved.failed.length;
      });
    } catch {
      failed += 1;
    }
    await Promise.allSettled([
      fetchRecurrings(),
      fetchTransfers(),
      ...(recorded ? [fetchTransactions(), refreshAccounts()] : []),
    ]);
    setRecording(false);
    if (failed)
      showToast("Sebagian transaksi rutin belum bisa dicatat. Coba lagi nanti.", { error: true });
    else if (recorded) showToast(`${recorded} transaksi rutin dicatat`);
  }, [fetchRecurrings, fetchTransfers, fetchTransactions, refreshAccounts]);

  return {
    /** Entries waiting to be recorded, counting every missed run. */
    count: [...due, ...dueTransfers].reduce((sum, { runs }) => sum + runs.length, 0),
    names: [
      ...new Set([
        ...due.map(({ item }) => item.notes || item.category?.name || "Tanpa nama"),
        ...dueTransfers.map(
          ({ item }) =>
            `Transfer ke ${accounts.find((account) => account.id === item.destinationAccountId)?.name ?? "pocket lain"}`,
        ),
      ]),
    ],
    recording,
    record,
  };
}
