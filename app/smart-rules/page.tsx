"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, History, Pencil, Plus, Trash2, WandSparkles } from "lucide-react";
import { CategoryIcon } from "@/components/categories/CategoryIcon";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { Chip, ChipRow, SearchField } from "@/components/shared/ListControls";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { RuleForm } from "@/components/smart-rules/RuleForm";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useCategories } from "@/hooks/useCategories";
import { smartRulesApi, type ApiSmartRule } from "@/lib/api";
import { matchesQuery } from "@/lib/listing";
import { showToast } from "@/store/toastStore";
import { useTransactionStore } from "@/store/transactionStore";

type Suggestion = Awaited<ReturnType<typeof smartRulesApi.suggestions>>[number];
type Filter = "all" | "on" | "off";

const CONTROLS_FROM = 5;

const fail = (error: unknown, fallback: string) =>
  showToast(error instanceof Error ? error.message : fallback, { error: true });

export default function SmartRulesPage() {
  const { categories, getCategory } = useCategories();
  const fetchTransactions = useTransactionStore((state) => state.fetchTransactions);
  const [rules, setRules] = useState<ApiSmartRule[] | null>(null);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [form, setForm] = useState<{ initial?: ApiSmartRule } | null>(null);
  const [deleting, setDeleting] = useState<ApiSmartRule | null>(null);
  // Counted before the question is asked, so the answer is an informed one.
  const [applying, setApplying] = useState<{ rule: ApiSmartRule; count: number } | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    try {
      const [nextRules, nextSuggestions] = await Promise.all([
        smartRulesApi.getAll(),
        smartRulesApi.suggestions(),
      ]);
      setRules(nextRules);
      setSuggestions(nextSuggestions);
    } catch (error) {
      setRules((current) => current ?? []);
      fail(error, "Aturan belum bisa dimuat");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const usable = useMemo(
    () => categories.filter((category) => !category.archivedAt && !category.readOnly),
    [categories],
  );
  const categoryOf = (rule: Pick<ApiSmartRule, "actions">) =>
    rule.actions.categoryId ? getCategory(rule.actions.categoryId) : undefined;

  const visible = (rules ?? [])
    .filter((rule) => filter === "all" || rule.active === (filter === "on"))
    .filter((rule) =>
      matchesQuery(query, [
        rule.name,
        rule.conditions.descriptionContains,
        categoryOf(rule)?.name,
      ]),
    );

  const toggle = async (rule: ApiSmartRule, active: boolean) => {
    const show = (value: boolean) =>
      setRules(
        (current) =>
          current?.map((row) => (row.id === rule.id ? { ...row, active: value } : row)) ?? null,
      );
    show(active);
    try {
      await smartRulesApi.update(rule.id, { active });
    } catch (error) {
      show(!active);
      fail(error, "Aturan gagal diubah");
    }
  };

  const prepareApply = async (rule: ApiSmartRule) => {
    try {
      const { count } = await smartRulesApi.preview(rule.id);
      if (count === 0) showToast("Tidak ada transaksi lama yang cocok");
      else setApplying({ rule, count });
    } catch (error) {
      fail(error, "Gagal memeriksa transaksi");
    }
  };

  const apply = async (rule: ApiSmartRule) => {
    try {
      const { affected, batchId } = await smartRulesApi.apply(rule.id);
      await fetchTransactions();
      showToast(`${affected} transaksi dirapikan`, {
        action: {
          label: "Urungkan",
          onClick: () =>
            void smartRulesApi
              .undo(batchId)
              .then(async ({ restored }) => {
                await fetchTransactions();
                showToast(`${restored} transaksi dikembalikan`);
              })
              .catch((error) => fail(error, "Gagal mengurungkan")),
        },
      });
    } catch (error) {
      fail(error, "Aturan gagal diterapkan");
    }
  };

  const accept = async (suggestion: Suggestion) => {
    try {
      await smartRulesApi.create({
        name: `${suggestion.merchant} → ${categoryOf(suggestion)?.name ?? "kategori"}`.slice(0, 100),
        conditions: suggestion.conditions,
        actions: suggestion.actions,
        priority: 100,
        active: true,
        stopOnMatch: true,
      });
      showToast("Aturan dibuat");
      await load();
    } catch (error) {
      fail(error, "Aturan gagal dibuat");
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Beres sendiri"
        title="Aturan otomatis"
        description="Transaksi baru langsung masuk kategori yang tepat, tanpa dipilih lagi."
        actions={
          <Button onClick={() => setForm({})}>
            <Plus className="h-4 w-4" /> Tambah
          </Button>
        }
      />

      {suggestions.length > 0 ? (
        <section aria-label="Saran aturan">
          <h3 className="mb-2 text-sm font-bold">Saran dari koreksi yang sering kamu lakukan</h3>
          <ListCard>
            {suggestions.map((suggestion) => (
              <ListRow
                key={`${suggestion.merchant}-${suggestion.actions.categoryId}`}
                icon={<CategoryIcon category={categoryOf(suggestion)} />}
                title={suggestion.merchant}
                details={`${suggestion.occurrences}× kamu pindahkan ke ${categoryOf(suggestion)?.name ?? "kategori lain"}`}
                actions={
                  <Button size="sm" variant="outline" onClick={() => void accept(suggestion)}>
                    Pakai
                  </Button>
                }
              />
            ))}
          </ListCard>
        </section>
      ) : null}

      {(rules?.length ?? 0) >= CONTROLS_FROM ? (
        <div className="space-y-3">
          <SearchField
            label="Cari aturan"
            placeholder="Cari kata atau kategori"
            value={query}
            onChange={setQuery}
          />
          <ChipRow label="Filter aturan">
            {(
              [
                ["all", "Semua"],
                ["on", "Aktif"],
                ["off", "Nonaktif"],
              ] as const
            ).map(([key, label]) => (
              <Chip key={key} active={filter === key} onClick={() => setFilter(key)}>
                {label}
              </Chip>
            ))}
          </ChipRow>
        </div>
      ) : null}

      {rules === null ? (
        <div role="status" aria-label="Memuat aturan" className="space-y-2">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-16" />
          ))}
        </div>
      ) : rules.length === 0 ? (
        <EmptyState
          icon={<WandSparkles className="h-5 w-5" />}
          title="Belum ada aturan"
          description="Contoh: kalau catatan mengandung “gojek”, masukkan ke Transportasi."
          action={
            <Button onClick={() => setForm({})}>
              <Plus className="h-4 w-4" /> Buat aturan pertama
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Tidak ada aturan yang cocok.
        </p>
      ) : (
        <ListCard label="Daftar aturan">
          {visible.map((rule) => {
            const category = categoryOf(rule);
            const keyword = rule.conditions.descriptionContains;
            return (
              <ListRow
                key={rule.id}
                onOpen={() => setForm({ initial: rule })}
                openLabel={`Ubah aturan ${rule.name}`}
                icon={<CategoryIcon category={category} />}
                muted={!rule.active}
                title={
                  keyword ? (
                    <>
                      “{keyword}”{" "}
                      <ArrowRight
                        className="-mt-0.5 inline h-3.5 w-3.5 text-muted-foreground"
                        aria-label="masuk ke"
                      />{" "}
                      {category?.name ?? "tanpa kategori"}
                    </>
                  ) : (
                    rule.name
                  )
                }
                details={rule.active ? "Aktif untuk transaksi baru" : "Nonaktif"}
                actions={
                  <>
                    <Switch
                      label={`Aktifkan aturan ${rule.name}`}
                      checked={rule.active}
                      onChange={(active) => void toggle(rule, active)}
                    />
                    <Menu
                      label={`Aksi untuk ${rule.name}`}
                      items={[
                        {
                          label: "Terapkan ke transaksi lama",
                          icon: <History className="h-4 w-4" />,
                          disabled: !rule.active,
                          onSelect: () => void prepareApply(rule),
                        },
                        {
                          label: "Ubah",
                          icon: <Pencil className="h-4 w-4" />,
                          onSelect: () => setForm({ initial: rule }),
                        },
                        {
                          label: "Hapus",
                          icon: <Trash2 className="h-4 w-4" />,
                          destructive: true,
                          onSelect: () => setDeleting(rule),
                        },
                      ]}
                    />
                  </>
                }
              />
            );
          })}
        </ListCard>
      )}

      <Modal
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.initial ? "Ubah aturan" : "Aturan baru"}
      >
        {form ? (
          <RuleForm
            initial={form.initial}
            categories={usable}
            onDone={async (message) => {
              setForm(null);
              showToast(message);
              await load();
            }}
            onCancel={() => setForm(null)}
          />
        ) : null}
      </Modal>
      <ConfirmDialog
        open={applying !== null}
        title={`Rapikan ${applying?.count ?? 0} transaksi lama?`}
        description={`Kategorinya diubah ke ${applying ? (categoryOf(applying.rule)?.name ?? "kategori aturan ini") : ""}. Masih bisa diurungkan setelahnya.`}
        confirmLabel="Terapkan"
        onConfirm={() => {
          if (applying) void apply(applying.rule);
        }}
        onClose={() => setApplying(null)}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Hapus aturan ini?"
        description="Transaksi yang sudah dirapikan tidak berubah."
        confirmLabel="Hapus"
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await smartRulesApi.delete(deleting.id);
            showToast("Aturan dihapus");
            await load();
          } catch (error) {
            fail(error, "Aturan gagal dihapus");
          }
        }}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
