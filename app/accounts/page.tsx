"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowRight,
  ArrowRightLeft,
  LogOut,
  MailOpen,
  Pencil,
  Plus,
  Repeat,
  Scale,
  Trash2,
  Users,
} from "lucide-react";
import { BalanceForm } from "@/components/pockets/BalanceForm";
import { PocketCard } from "@/components/pockets/PocketCard";
import { PocketForm, type PocketFormValues } from "@/components/pockets/PocketForm";
import { SharePanel } from "@/components/pockets/SharePanel";
import { TransferForm } from "@/components/pockets/TransferForm";
import { WealthCard } from "@/components/pockets/WealthCard";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { SearchField, SortSelect } from "@/components/shared/ListControls";
import { ListCard, ListRow } from "@/components/shared/ListRow";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { Menu, type MenuItem } from "@/components/ui/menu";
import { Segmented } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import {
  accountsApi,
  membershipApi,
  netWorthApi,
  transfersApi,
  type ApiAccount,
  type ApiNetWorth,
  type ApiTransfer,
  type EffectiveEntitlement,
} from "@/lib/api";
import { useMoney } from "@/hooks/useMoney";
import { assignColors, NAVY_CARD } from "@/lib/cardColors";
import { formatDay, matchesQuery } from "@/lib/listing";
import { POCKET_TYPES } from "@/lib/pockets";
import { cn } from "@/lib/utils";
import { useAccountStore } from "@/store/accountStore";
import { showToast } from "@/store/toastStore";
import { useTransactionStore } from "@/store/transactionStore";
import { useUIStore } from "@/store/uiStore";

type Sort = "default" | "balance" | "activity" | "name";
type Dialog =
  | { kind: "create"; pocket?: undefined }
  /** `into` fills in the receiving side, to pay a credit card. */
  | { kind: "transfer"; pocket?: ApiAccount; into?: boolean }
  | { kind: "undo-transfer"; transfer: ApiTransfer; pocket?: undefined }
  | { kind: "edit" | "balance" | "share" | "archive" | "leave"; pocket: ApiAccount };

const SORTS: ReadonlyArray<{ value: Sort; label: string }> = [
  { value: "default", label: "Pocket utama dulu" },
  { value: "balance", label: "Saldo terbesar" },
  { value: "activity", label: "Terakhir dipakai" },
  { value: "name", label: "Nama A–Z" },
];

const COMPARE: Record<Sort, (a: ApiAccount, b: ApiAccount) => number> = {
  default: (a, b) =>
    Number(b.isDefault) - Number(a.isDefault) || a.name.localeCompare(b.name, "id"),
  balance: (a, b) => b.balance - a.balance,
  activity: (a, b) => (b.lastActivityAt ?? "").localeCompare(a.lastActivityAt ?? ""),
  name: (a, b) => a.name.localeCompare(b.name, "id"),
};

// With fewer pockets than this, all of them are in view already.
const CONTROLS_FROM = 4;
const TRANSFERS_SHOWN = 5;

const VIEWS = [
  { value: "stack", label: "Tumpuk" },
  { value: "full", label: "Penuh" },
] as const;

/** What can be edited later; the balance has its own form. */
const detailsOf = (values: PocketFormValues) => ({
  name: values.name,
  type: values.type,
  currency: values.currency,
  color: values.color,
  lastFour: values.lastFour,
  creditLimit: values.creditLimit,
  dueDay: values.dueDay,
});

export default function PocketsPage() {
  const refreshActiveContext = useAccountStore((state) => state.fetchAccounts);
  const activeAccountId = useAccountStore((state) => state.activeAccountId);
  const setActiveAccount = useAccountStore((state) => state.setActiveAccount);
  const fetchTransactions = useTransactionStore((state) => state.fetchTransactions);

  const view = useUIStore((state) => state.pocketView);
  const setView = useUIStore((state) => state.setPocketView);
  const { money } = useMoney();

  const [pockets, setPockets] = useState<ApiAccount[] | null>(null);
  const [transfers, setTransfers] = useState<ApiTransfer[]>([]);
  const [netWorth, setNetWorth] = useState<ApiNetWorth | null>(null);
  // Which card of the stack is pulled out; the one in use to begin with.
  const [pulled, setPulled] = useState<string | null>();
  const [showAllTransfers, setShowAllTransfers] = useState(false);
  const [limit, setLimit] = useState<EffectiveEntitlement | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("default");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const close = () => setDialog(null);

  const load = useCallback(async () => {
    try {
      const [accountRows, transferRows] = await Promise.all([
        accountsApi.getAll(),
        transfersApi.getAll(),
      ]);
      setPockets(accountRows);
      setTransfers(transferRows);
      await refreshActiveContext();
      // The page is complete without it, so a failure here stays quiet.
      await netWorthApi.get().then(setNetWorth, () => undefined);
    } catch (error) {
      setPockets((current) => current ?? []);
      showToast(error instanceof Error ? error.message : "Pocket belum bisa dimuat", {
        error: true,
      });
    }
  }, [refreshActiveContext]);

  useEffect(() => {
    void load();
    void membershipApi
      .entitlements()
      .then((snapshot) => setLimit(snapshot.entitlements["accounts.owned_active"] ?? null))
      .catch(() => undefined);
  }, [load]);

  const owned = useMemo(
    () =>
      (pockets ?? []).filter(
        (pocket) => pocket.ownership === "owned" && !pocket.archivedAt,
      ),
    [pockets],
  );
  const shared = useMemo(
    () => (pockets ?? []).filter((pocket) => pocket.ownership === "shared"),
    [pockets],
  );
  const arrange = (rows: ApiAccount[]) =>
    rows
      .filter((pocket) =>
        matchesQuery(query, [
          pocket.name,
          POCKET_TYPES[pocket.type].label,
          pocket.currency,
          pocket.owner?.name,
        ]),
      )
      .sort(COMPARE[sort]);

  const colors = useMemo(
    () =>
      assignColors(
        (pockets ?? [])
          .filter((pocket) => !pocket.archivedAt)
          .sort((a, b) => (a.createdAt ?? "").localeCompare(b.createdAt ?? "")),
      ),
    [pockets],
  );

  const activate = async (pocket: ApiAccount) => {
    if (pocket.id === activeAccountId) return;
    try {
      await setActiveAccount(pocket.id);
      showToast(`Pocket aktif: ${pocket.name}`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal mengganti pocket", {
        error: true,
      });
    }
  };

  /** Close the dialog, then refresh everything the change touched. */
  const finish = async (message: string, affectsTransactions = false) => {
    close();
    showToast(message);
    await Promise.all([load(), affectsTransactions ? fetchTransactions() : undefined]);
  };

  const attempt = async (
    task: () => Promise<unknown>,
    message: string,
    affectsTransactions = false,
  ) => {
    try {
      await task();
      await finish(message, affectsTransactions);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Perubahan gagal", { error: true });
    }
  };

  const menuFor = (pocket: ApiAccount): MenuItem[] => {
    if (pocket.ownership === "shared")
      return pocket.shareId
        ? [
            {
              label: "Tinggalkan pocket",
              icon: <LogOut className="h-4 w-4" />,
              destructive: true,
              onSelect: () => setDialog({ kind: "leave", pocket }),
            },
          ]
        : [];
    return [
      {
        label: "Koreksi saldo",
        icon: <Scale className="h-4 w-4" />,
        onSelect: () => setDialog({ kind: "balance", pocket }),
      },
      {
        label: "Bagikan",
        icon: <Users className="h-4 w-4" />,
        onSelect: () => setDialog({ kind: "share", pocket }),
      },
      {
        label: "Ubah detail",
        icon: <Pencil className="h-4 w-4" />,
        onSelect: () => setDialog({ kind: "edit", pocket }),
      },
      ...(pocket.isDefault
        ? []
        : [
            {
              label: "Arsipkan",
              icon: <Archive className="h-4 w-4" />,
              destructive: true,
              onSelect: () => setDialog({ kind: "archive" as const, pocket }),
            },
          ]),
    ];
  };

  const opened = pulled === undefined ? activeAccountId : pulled;
  const renderCards = (rows: ApiAccount[], label: string) => (
    <ul
      aria-label={label}
      className={cn(
        "grid grid-cols-[minmax(0,1fr)]",
        view === "full" && "gap-3 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2",
      )}
    >
      {rows.map((pocket) => (
        <PocketCard
          key={pocket.id}
          pocket={pocket}
          color={colors.get(pocket.id) ?? NAVY_CARD}
          active={pocket.id === activeAccountId}
          open={view === "full" || opened === pocket.id}
          stacked={view === "stack"}
          onToggle={
            view === "stack"
              ? () => setPulled(opened === pocket.id ? null : pocket.id)
              : undefined
          }
          onActivate={() => void activate(pocket)}
          onTransfer={
            pocket.ownership === "owned" && owned.length > 1
              ? () =>
                  setDialog({
                    kind: "transfer",
                    pocket,
                    into: pocket.type === "credit_card",
                  })
              : undefined
          }
          menu={menuFor(pocket)}
        />
      ))}
    </ul>
  );

  const limitReached = limit?.upgradeRequired ?? false;
  const shownOwned = arrange(owned);
  const shownShared = arrange(shared);

  return (
    <div className="space-y-4 sm:space-y-5">
      <PageHeader
        kicker="Tempat uangmu"
        title="Pocket"
        description="Pisahkan saldo, pindahkan uang, dan kelola bersama orang tepercaya."
        actions={
          <>
            <Button
              variant="outline"
              disabled={owned.length < 2}
              title={owned.length < 2 ? "Perlu minimal dua pocket" : undefined}
              onClick={() => setDialog({ kind: "transfer" })}
            >
              <ArrowRightLeft className="h-4 w-4" />
              Transfer
            </Button>
            <Button disabled={limitReached} onClick={() => setDialog({ kind: "create" })}>
              <Plus className="h-4 w-4" /> Tambah
            </Button>
          </>
        }
      />

      {limitReached ? (
        <p className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-sm">
          Batas pocket tercapai ({limit?.usage}/{limit?.limit}). Pocket yang ada tetap bisa
          dibaca dan ditransfer.{" "}
          <Link className="font-semibold underline underline-offset-4" href="/settings/membership">
            Lihat membership
          </Link>
        </p>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start">
        <div className="lg:sticky lg:top-24">
          {pockets === null ? (
            <Skeleton className="h-52" />
          ) : (
            <WealthCard pockets={owned} netWorth={netWorth} />
          )}
        </div>
        <div className="min-w-0 space-y-5">
      {owned.length + shared.length >= CONTROLS_FROM ? (
        <div className="flex items-center gap-2">
          <SearchField
            label="Cari pocket"
            placeholder="Cari nama atau jenis"
            value={query}
            onChange={setQuery}
          />
          <SortSelect value={sort} onChange={setSort} options={SORTS} />
        </div>
      ) : null}

      {pockets === null ? (
        <div role="status" aria-label="Memuat pocket" className="space-y-2">
          {[0, 1].map((key) => (
            <Skeleton key={key} className="h-16" />
          ))}
        </div>
      ) : (
        <>
          <section aria-label="Pocket milikmu">
            <div className="mb-2 flex min-h-11 items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                Milikmu
                <span className="rounded-full bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">
                  {owned.length}
                </span>
              </h2>
              <div className="w-44">
                <Segmented
                  label="Tampilan kartu"
                  value={view}
                  onChange={setView}
                  options={VIEWS}
                />
              </div>
            </div>
            {shownOwned.length > 0 ? (
              renderCards(shownOwned, "Pocket milikmu")
            ) : (
              <p className="text-sm text-muted-foreground">
                {query ? `Tidak ada pocket “${query}”.` : "Belum ada pocket."}
              </p>
            )}
          </section>

          <section aria-label="Pocket bersama">
            <div className="mb-2 flex min-h-9 items-center justify-between gap-3">
              <h2 className="text-lg font-bold">Dibagikan ke kamu</h2>
              <Link
                href="/accounts/invitations"
                className="focus-ring -mr-2 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:text-foreground"
              >
                <MailOpen className="h-4 w-4" /> Undangan
              </Link>
            </div>
            {shownShared.length > 0 ? (
              renderCards(shownShared, "Pocket yang dibagikan ke kamu")
            ) : (
              <p className="text-sm text-muted-foreground">
                {query
                  ? `Tidak ada pocket “${query}”.`
                  : "Belum ada. Pocket yang dibagikan orang lain akan muncul di sini."}
              </p>
            )}
          </section>
        </>
      )}

      {owned.length > 1 ? (
        <Link
          href="/recurring"
          className="focus-ring mf-card flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3"
        >
          <Repeat className="h-5 w-5 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 text-sm">
            <span className="block font-semibold">Bagi gaji tiap bulan</span>
            <span className="block text-muted-foreground">Atur transfer rutin antar-pocket.</span>
          </span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </Link>
      ) : null}

      {transfers.length > 0 ? (
        <section aria-label="Riwayat transfer">
          <h2 className="mb-2 text-lg font-bold">Transfer terakhir</h2>
          <ListCard>
            {transfers
              .slice(0, showAllTransfers ? undefined : TRANSFERS_SHOWN)
              .map((transfer) => (
                <ListRow
                  key={transfer.id}
                  title={
                    <>
                      {transfer.sourceAccount?.name}{" "}
                      <ArrowRight className="-mt-0.5 inline h-3.5 w-3.5 text-muted-foreground" aria-label="ke" />{" "}
                      {transfer.destinationAccount?.name}
                    </>
                  }
                  details={[formatDay(transfer.date), transfer.notes].filter(Boolean).join(" · ")}
                  value={money(transfer.sourceAmount, transfer.sourceAccount?.currency)}
                  actions={
                    <Menu
                      label={`Aksi untuk transfer ${formatDay(transfer.date)}`}
                      items={[
                        {
                          label: "Hapus transfer",
                          icon: <Trash2 className="h-4 w-4" />,
                          destructive: true,
                          onSelect: () => setDialog({ kind: "undo-transfer", transfer }),
                        },
                      ]}
                    />
                  }
                />
              ))}
          </ListCard>
          {transfers.length > TRANSFERS_SHOWN ? (
            <Button
              variant="ghost"
              className="mt-2 w-full"
              onClick={() => setShowAllTransfers((current) => !current)}
            >
              {showAllTransfers ? "Tampilkan lebih sedikit" : `Lihat semua ${transfers.length} transfer`}
            </Button>
          ) : null}
        </section>
      ) : null}
        </div>
      </div>

      <Modal open={dialog?.kind === "create"} onClose={close} title="Pocket baru">
        <PocketForm
          onSubmit={async (values) => {
            await accountsApi.create(values);
            await finish(`Pocket ${values.name} dibuat`);
          }}
          onCancel={close}
        />
      </Modal>
      <Modal open={dialog?.kind === "edit"} onClose={close} title="Ubah detail pocket">
        {dialog?.kind === "edit" ? (
          <PocketForm
            initial={dialog.pocket}
            onSubmit={async (values) => {
              await accountsApi.update(dialog.pocket.id, detailsOf(values));
              await finish("Perubahan tersimpan");
            }}
            onCancel={close}
          />
        ) : null}
      </Modal>
      <Modal
        open={dialog?.kind === "balance"}
        onClose={close}
        title="Koreksi saldo"
        description={dialog?.pocket?.name}
      >
        {dialog?.kind === "balance" ? (
          <BalanceForm
            pocket={dialog.pocket}
            onSubmit={async (difference, reason) => {
              await accountsApi.adjust(dialog.pocket.id, difference, reason);
              await finish("Saldo dikoreksi", true);
            }}
            onCancel={close}
          />
        ) : null}
      </Modal>
      <Modal open={dialog?.kind === "transfer"} onClose={close} title="Transfer antar-pocket">
        {dialog?.kind === "transfer" ? (
          <TransferForm
            pockets={owned}
            initialSourceId={
              (dialog.into ? undefined : dialog.pocket?.id) ??
              owned.find(
                (pocket) => pocket.id === activeAccountId && pocket.type !== "credit_card",
              )?.id
            }
            initialDestinationId={dialog.into ? dialog.pocket?.id : undefined}
            onDone={() => finish("Transfer tercatat", true)}
            onCancel={close}
          />
        ) : null}
      </Modal>
      <Modal
        open={dialog?.kind === "share"}
        onClose={close}
        title="Bagikan pocket"
        description={dialog?.pocket?.name}
      >
        {dialog?.kind === "share" ? <SharePanel pocket={dialog.pocket} /> : null}
      </Modal>
      <ConfirmDialog
        open={dialog?.kind === "undo-transfer"}
        title="Hapus transfer ini?"
        description="Saldo kedua pocket kembali seperti sebelum transfer. Biaya adminnya ikut dihapus."
        confirmLabel="Hapus"
        destructive
        onConfirm={() => {
          if (dialog?.kind !== "undo-transfer") return;
          const { id } = dialog.transfer;
          void attempt(() => transfersApi.delete(id), "Transfer dihapus", true);
        }}
        onClose={close}
      />
      <ConfirmDialog
        open={dialog?.kind === "archive"}
        title={`Arsipkan ${dialog?.pocket?.name ?? "pocket"}?`}
        description="Pocket disembunyikan dan tidak bisa dipakai mencatat lagi. Transaksinya tetap tersimpan."
        confirmLabel="Arsipkan"
        destructive
        onConfirm={() => {
          if (dialog?.kind === "archive")
            void attempt(() => accountsApi.archive(dialog.pocket.id), "Pocket diarsipkan");
        }}
        onClose={close}
      />
      <ConfirmDialog
        open={dialog?.kind === "leave"}
        title={`Tinggalkan ${dialog?.pocket?.name ?? "pocket"}?`}
        description="Kamu tidak bisa melihatnya lagi kecuali diundang kembali."
        confirmLabel="Tinggalkan"
        destructive
        onConfirm={() => {
          if (dialog?.kind === "leave" && dialog.pocket.shareId) {
            const shareId = dialog.pocket.shareId;
            void attempt(() => accountsApi.leave(shareId), "Kamu keluar dari pocket");
          }
        }}
        onClose={close}
      />
    </div>
  );
}
