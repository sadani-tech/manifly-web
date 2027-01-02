"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AssistantCard } from "@/components/plan/AssistantCard";
import { ForecastCard } from "@/components/plan/ForecastCard";
import { GoalsSection } from "@/components/plan/GoalsSection";
import { SubscriptionsSection } from "@/components/plan/SubscriptionsSection";
import { PageHeader } from "@/components/shared/PageHeader";
import { Skeleton } from "@/components/ui/skeleton";
import { useCategories } from "@/hooks/useCategories";
import {
  goalsApi,
  membershipApi,
  trackedSubscriptionsApi,
  type ApiGoal,
  type ApiTrackedSubscription,
} from "@/lib/api";
import { useAccountStore } from "@/store/accountStore";

export default function PlanPage() {
  const accounts = useAccountStore((state) => state.accounts);
  const activePocketId = useAccountStore((state) => state.activeAccountId);
  const { categories } = useCategories();
  const [goals, setGoals] = useState<ApiGoal[] | null>(null);
  const [subscriptions, setSubscriptions] = useState<ApiTrackedSubscription[]>([]);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [assistantAvailable, setAssistantAvailable] = useState(false);

  const pockets = useMemo(() => accounts.filter((account) => !account.archivedAt), [accounts]);
  const usableCategories = useMemo(
    () => categories.filter((category) => !category.archivedAt && !category.readOnly),
    [categories],
  );

  const load = useCallback(async () => {
    try {
      const [nextGoals, nextSubscriptions] = await Promise.all([
        goalsApi.list(),
        trackedSubscriptionsApi.list(),
      ]);
      setGoals(nextGoals);
      setSubscriptions(nextSubscriptions);
      setError(null);
    } catch (reason) {
      setGoals((current) => current ?? []);
      setError(reason instanceof Error ? reason.message : "Rencana belum bisa dimuat.");
    }
  }, []);

  useEffect(() => {
    void load();
    void membershipApi
      .entitlements()
      .then(({ entitlements }) => {
        const assistant = entitlements["ai.assistant"];
        setAssistantAvailable((assistant?.limit ?? 0) > 0 || assistant?.unlimited === true);
      })
      .catch(() => undefined);
  }, [load]);

  const refresh = async () => {
    setRevision((current) => current + 1);
    await load();
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Lihat ke depan"
        title="Rencana"
        description="Perkiraan saldo, target tabungan, dan langganan dalam satu tempat."
      />
      {error ? (
        <p role="alert" className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <ForecastCard
            key={activePocketId}
            pockets={pockets}
            defaultPocketId={activePocketId}
            revision={revision}
          />
          {goals === null ? (
            <Skeleton className="h-40" />
          ) : (
            <GoalsSection
              goals={goals}
              pockets={pockets}
              activePocketId={activePocketId}
              onChanged={refresh}
            />
          )}
        </div>
        <div className="space-y-6">
          {goals === null ? (
            <Skeleton className="h-40" />
          ) : (
            <SubscriptionsSection
              subscriptions={subscriptions}
              pockets={pockets}
              categories={usableCategories}
              activePocketId={activePocketId}
              onChanged={refresh}
            />
          )}
          <AssistantCard available={assistantAvailable} />
        </div>
      </div>
    </div>
  );
}
