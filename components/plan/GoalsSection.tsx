"use client";

import { useMemo, useState } from "react";
import { Ban, Check, Pause, Pencil, PiggyBank, Play, Plus, Target } from "lucide-react";
import { GoalForm } from "@/components/plan/GoalForm";
import { SavingForm } from "@/components/plan/SavingForm";
import { EmptyState } from "@/components/shared/EmptyState";
import { Chip, ChipRow, SortSelect } from "@/components/shared/ListControls";
import { Modal } from "@/components/shared/Modal";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Button } from "@/components/ui/button";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { useMoney } from "@/hooks/useMoney";
import { goalsApi, type ApiAccount, type ApiGoal } from "@/lib/api";
import { formatDay, relativeDay } from "@/lib/listing";
import { cn } from "@/lib/utils";
import { showToast } from "@/store/toastStore";

type Filter = "open" | "completed" | "cancelled";
type Sort = "priority" | "deadline" | "progress" | "amount";
type Dialog = { kind: "create" } | { kind: "edit" | "save"; goal: ApiGoal };

const FILTERS: Record<Filter, { label: string; test: (goal: ApiGoal) => boolean }> = {
  open: { label: "Berjalan", test: (goal) => goal.status === "active" || goal.status === "paused" },
  completed: { label: "Tercapai", test: (goal) => goal.status === "completed" },
  cancelled: { label: "Dibatalkan", test: (goal) => goal.status === "cancelled" },
};

const SORTS: ReadonlyArray<{ value: Sort; label: string }> = [
  { value: "priority", label: "Prioritas" },
  { value: "deadline", label: "Tenggat terdekat" },
  { value: "progress", label: "Hampir tercapai" },
  { value: "amount", label: "Target terbesar" },
];

const COMPARE: Record<Sort, (a: ApiGoal, b: ApiGoal) => number> = {
  priority: (a, b) => b.priority - a.priority || COMPARE.deadline(a, b),
  deadline: (a, b) => (a.targetDate ?? "9999").localeCompare(b.targetDate ?? "9999"),
  progress: (a, b) => b.percentage - a.percentage,
  amount: (a, b) => b.targetAmount - a.targetAmount,
};

interface GoalsSectionProps {
  goals: ApiGoal[];
  pockets: ApiAccount[];
  activePocketId: string | null;
  onChanged: () => Promise<void>;
}

export function GoalsSection({ goals, pockets, activePocketId, onChanged }: GoalsSectionProps) {
  const { money } = useMoney();
  const [filter, setFilter] = useState<Filter>("open");
  const [sort, setSort] = useState<Sort>("priority");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);

  const visible = useMemo(
    () => goals.filter(FILTERS[filter].test).sort(COMPARE[sort]),
    [goals, filter, sort],
  );
  // Goals can only use pockets the person owns and may write to.
  const ownPockets = pockets.filter(
    (pocket) => pocket.ownership === "owned" && !pocket.readOnly,
  );

  const finish = async (message: string) => {
    close();
    showToast(message);
    await onChanged();
  };

  const setStatus = async (goal: ApiGoal, status: ApiGoal["status"], message: string) => {
    try {
      await goalsApi.update(goal.id, { status });
      const previous = goal.status;
      showToast(message, {
        action: {
          label: "Urungkan",
          onClick: () =>
            void goalsApi
              .update(goal.id, { status: previous })
              .then(onChanged)
              .catch(() => showToast("Gagal mengurungkan", { error: true })),
        },
      });
      await onChanged();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal mengubah target", {
        error: true,
      });
    }
  };

  const menuFor = (goal: ApiGoal): MenuItem[] => [
    {
      label: "Ubah",
      icon: <Pencil className="h-4 w-4" />,
      onSelect: () => setDialog({ kind: "edit", goal }),
    },
    goal.status === "active"
      ? {
          label: "Jeda",
          icon: <Pause className="h-4 w-4" />,
          onSelect: () => void setStatus(goal, "paused", `${goal.name} dijeda`),
        }
      : {
          label: "Jalankan lagi",
          icon: <Play className="h-4 w-4" />,
          onSelect: () => void setStatus(goal, "active", `${goal.name} berjalan lagi`),
        },
    ...(goal.status === "completed"
      ? []
      : [
          {
            label: "Tandai tercapai",
            icon: <Check className="h-4 w-4" />,
            onSelect: () => void setStatus(goal, "completed", `${goal.name} tercapai`),
          },
        ]),
    ...(goal.status === "cancelled"
      ? []
      : [
          {
            label: "Batalkan",
            icon: <Ban className="h-4 w-4" />,
            destructive: true,
            onSelect: () => void setStatus(goal, "cancelled", `${goal.name} dibatalkan`),
          },
        ]),
  ];

  return (
    <section aria-label="Target tabungan">
      <div className="mb-3 flex min-h-10 items-center justify-between gap-3">
        <h3 className="text-lg font-bold tracking-[-0.015em]">Target tabungan</h3>
        <Button size="sm" onClick={() => setDialog({ kind: "create" })}>
          <Plus className="h-4 w-4" /> Target
        </Button>
      </div>

      {goals.length > 1 ? (
        <div className="mb-3 flex items-center gap-2">
          <ChipRow label="Filter target" className="mx-0 min-w-0 flex-1 px-0">
            {(Object.keys(FILTERS) as Filter[]).map((key) => (
              <Chip
                key={key}
                active={filter === key}
                count={goals.filter(FILTERS[key].test).length}
                onClick={() => setFilter(key)}
              >
                {FILTERS[key].label}
              </Chip>
            ))}
          </ChipRow>
          <SortSelect value={sort} onChange={setSort} options={SORTS} />
        </div>
      ) : null}

      {goals.length === 0 ? (
        <EmptyState
          className="py-8"
          icon={<Target className="h-5 w-5" />}
          title="Mau menabung untuk apa?"
          description="Buat satu target, lalu lihat berapa yang perlu disisihkan tiap bulan."
          action={
            <Button variant="outline" onClick={() => setDialog({ kind: "create" })}>
              <Plus className="h-4 w-4" /> Buat target pertama
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Tidak ada target di sini.
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map((goal) => (
            <li
              key={goal.id}
              className={cn(
                "rounded-2xl border border-border bg-card p-4",
                goal.status === "paused" && "opacity-70",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-bold">{goal.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[
                      goal.status === "paused" ? "Dijeda" : null,
                      goal.targetDate
                        ? `${formatDay(goal.targetDate)} (${relativeDay(goal.targetDate).toLowerCase()})`
                        : "Tanpa tenggat",
                      goal.accountId
                        ? `di ${pockets.find((pocket) => pocket.id === goal.accountId)?.name ?? "pocket"}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="-mr-1.5 -mt-1.5 flex shrink-0 items-center gap-1">
                  {goal.status === "cancelled" ? null : (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setDialog({ kind: "save", goal })}
                    >
                      <PiggyBank className="h-4 w-4" /> Tabung
                    </Button>
                  )}
                  <Menu label={`Aksi untuk ${goal.name}`} items={menuFor(goal)} />
                </div>
              </div>
              <ProgressBar
                ratio={goal.percentage / 100}
                label={`${goal.name} terkumpul`}
                className="mt-3"
              />
              <p className="mt-2 flex items-baseline justify-between gap-3 text-sm tabular-nums">
                <span>
                  <strong>{money(goal.progress, goal.currency)}</strong>{" "}
                  <span className="text-xs text-muted-foreground">
                    dari {money(goal.targetAmount, goal.currency)}
                  </span>
                </span>
                <strong>{Math.round(goal.percentage)}%</strong>
              </p>
              {goal.status === "active" && goal.neededMonthly && goal.remaining > 0 ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  Sisihkan{" "}
                  <strong className="text-foreground">
                    {money(Math.ceil(Math.min(goal.neededMonthly, goal.remaining)), goal.currency)}
                  </strong>{" "}
                  per bulan supaya tercapai tepat waktu.
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <Modal open={dialog?.kind === "create"} onClose={close} title="Target baru">
        <GoalForm pockets={ownPockets} onDone={finish} onCancel={close} />
      </Modal>
      <Modal open={dialog?.kind === "edit"} onClose={close} title="Ubah target">
        {dialog?.kind === "edit" ? (
          <GoalForm
            initial={dialog.goal}
            pockets={ownPockets}
            onDone={finish}
            onCancel={close}
          />
        ) : null}
      </Modal>
      <Modal
        open={dialog?.kind === "save"}
        onClose={close}
        title="Menabung"
        description={dialog?.kind === "save" ? dialog.goal.name : undefined}
      >
        {dialog?.kind === "save" ? (
          <SavingForm
            goal={dialog.goal}
            sources={ownPockets.filter(
              (pocket) =>
                pocket.id !== dialog.goal.accountId && pocket.currency === dialog.goal.currency,
            )}
            initialSourceId={activePocketId ?? undefined}
            onDone={finish}
            onCancel={close}
          />
        ) : null}
      </Modal>
    </section>
  );
}
